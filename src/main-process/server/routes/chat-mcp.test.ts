import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  getToolOrDynamicToolName,
  isToolUIPart,
  parseJsonEventStream,
  readUIMessageStream,
  uiMessageChunkSchema,
  type UIMessageChunk,
} from "ai";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const openExternal = vi.hoisted(() => vi.fn<(url: string) => Promise<void>>());
vi.mock("electron", () => ({
  app: { getVersion: () => "0.0.0", focus: () => {} },
  shell: { openExternal },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (text: string) => Buffer.from(text),
    decryptStringAsync: async (data: Buffer) => ({ result: data.toString("utf8") }),
  },
}));

import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import type { ChatSettingsUpdateInput } from "@shared/ipc";
import { createUuidV7 } from "@shared/uuidv7";
import { createChat, updateChatSettings } from "../../chat-tree/repository";
import { closeAppDatabase, getAppDatabase, initializeAppDatabase } from "../../db/database";
import { models, providers } from "../../db/schema";
import { startFakeMcpServer, type FakeMcpServer } from "../../mcp/fake-mcp-server";
import { createMcpService } from "../../services/mcp-service";
import { createWorkspace } from "../../workspaces/repository";
import { createChatRoute } from "./chat";

interface ModelRequest {
  messages: { role: string; content: unknown }[];
  tools?: { function: { name: string } }[];
}

const dataDirectory = mkdtempSync(join(tmpdir(), "hanoki-chat-mcp-"));
const workspaceId = createUuidV7();
const mcp = createMcpService();
const onMcpServersChanged = vi.fn();
const route = createChatRoute({ onMcpServersChanged });
let modelServer: Server;
let modelRequests: ModelRequest[] = [];
/** The MCP tool the model calls first, by the end of its name. */
let wantedTool = "";
let fake: FakeMcpServer;
let serverId: string;

beforeAll(async () => {
  process.env["HANOKI_USER_DATA_DIR"] = dataDirectory;
  initializeAppDatabase();
  createWorkspace({ id: workspaceId, name: "Test" });

  // Speaks the chat completions protocol: calls the wanted tool once, then answers.
  modelServer = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk: Buffer) => (text += chunk.toString("utf8")));
    request.on("end", () => {
      const body = JSON.parse(text) as ModelRequest;
      modelRequests.push(body);
      const name = body.tools?.find((tool) => tool.function.name.endsWith(wantedTool))?.function
        .name;
      const isAnswer = body.messages.at(-1)?.role === "tool" || !wantedTool || !name;
      const delta = isAnswer
        ? { role: "assistant", content: "Done." }
        : {
            role: "assistant",
            tool_calls: [
              {
                index: 0,
                id: "call-1",
                type: "function",
                function: { name, arguments: JSON.stringify({ id: "note-1" }) },
              },
            ],
          };
      const chunk = (choice: object) =>
        `data: ${JSON.stringify({ id: "r", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, ...choice }] })}\n\n`;
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      response.write(chunk({ delta, finish_reason: null }));
      response.write(chunk({ delta: {}, finish_reason: isAnswer ? "stop" : "tool_calls" }));
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((resolve) => modelServer.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(modelServer.address() as AddressInfo).port}/v1`;
  getAppDatabase()
    .insert(providers)
    .values({
      id: "local",
      displayName: "Local",
      catalogId: "openai-compatible",
      config: { baseUrl },
    })
    .run();
  getAppDatabase()
    .insert(models)
    .values({ id: "local:m", providerId: "local", providerModelId: "m", canonicalModelId: "m" })
    .run();

  openExternal.mockImplementation(async (url) => {
    void fetch(url);
  });
});

afterAll(() => {
  modelServer.close();
  closeAppDatabase();
  delete process.env["HANOKI_USER_DATA_DIR"];
  rmSync(dataDirectory, { recursive: true, force: true });
});

beforeEach(async () => {
  modelRequests = [];
  onMcpServersChanged.mockClear();
  fake = await startFakeMcpServer();
  serverId = (await mcp.addServer(fake.url)).id;
  return () => fake.close();
});

function newChat(settings: ChatSettingsUpdateInput = {}) {
  const chat = createChat({ workspaceId, title: "Chat", folderId: null });
  updateChatSettings(chat.id, { modelId: "local:m", ...settings });
  return chat.id;
}

function userMessage(text: string): HanokiUiMessage {
  return {
    id: createUuidV7(),
    role: "user",
    parts: [{ type: "text", text }],
    metadata: { parentId: null },
  };
}

/** Sends like the renderer does, and returns the reply as it ends up on screen. */
async function send(chatId: string, messages: HanokiUiMessage[]): Promise<HanokiUiMessage> {
  const response = await route.request("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId, modelId: "local:m", messages }),
  });
  if (!response.ok || !response.body) throw new Error(await response.text());
  const last = messages.at(-1);
  let reply: HanokiUiMessage | undefined;
  for await (const message of readUIMessageStream<HanokiUiMessage>({
    message: last?.role === "assistant" ? structuredClone(last) : undefined,
    terminateOnError: true,
    stream: parseJsonEventStream({
      stream: response.body,
      schema: uiMessageChunkSchema,
    }).pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          if (!chunk.success) throw chunk.error;
          controller.enqueue(chunk.value as UIMessageChunk);
        },
      }),
    ) as never,
  })) {
    reply = message;
  }
  if (!reply) throw new Error("No reply.");
  return reply;
}

function toolPart(message: HanokiUiMessage) {
  const part = message.parts.find(isToolUIPart);
  if (!part) throw new Error("No tool call.");
  return part;
}

function approve(message: HanokiUiMessage): HanokiUiMessage {
  return {
    ...message,
    parts: message.parts.map((part) =>
      isToolUIPart(part) && part.state === "approval-requested"
        ? ({
            ...part,
            state: "approval-responded",
            approval: { ...part.approval, approved: true },
          } as HanokiUiMessage["parts"][number])
        : part,
    ),
  };
}

const mcpToolsIn = (request: ModelRequest | undefined) =>
  (request?.tools ?? [])
    .map((tool) => tool.function.name)
    .filter((name) => name.startsWith("mcp_"));

it("leaves a server out of chats that didn't turn it on", async () => {
  wantedTool = "list_notes";
  await send(newChat(), [userMessage("List my notes")]);
  expect(mcpToolsIn(modelRequests[0])).toEqual([]);
  expect(fake.calls).toEqual([]);
});

it("runs a read-only tool and gives the model its result", async () => {
  wantedTool = "list_notes";
  const reply = await send(newChat({ mcpServerIds: [serverId] }), [userMessage("List my notes")]);

  expect(mcpToolsIn(modelRequests[0])).toHaveLength(2);
  expect(JSON.stringify(modelRequests[0]?.messages)).toContain("List notes before deleting one.");
  expect(fake.calls.map((call) => call.name)).toEqual(["list_notes"]);
  expect(modelRequests[1]?.messages.at(-1)).toMatchObject({
    role: "tool",
    content: "list_notes ran",
  });
  expect(toolPart(reply)).toMatchObject({
    state: "output-available",
    toolMetadata: { serverName: "Field Notes", title: "List notes" },
  });
});

it("asks before any other tool, and runs it once allowed", async () => {
  wantedTool = "delete_note";
  const chatId = newChat({ mcpServerIds: [serverId] });
  const question = userMessage("Delete note 1");
  const asked = await send(chatId, [question]);
  expect(toolPart(asked).state).toBe("approval-requested");
  expect(fake.calls).toEqual([]);

  const done = await send(chatId, [question, approve(asked)]);
  expect(toolPart(done).state).toBe("output-available");
  expect(fake.calls).toEqual([{ name: "delete_note", arguments: { id: "note-1" } }]);
});

it("stops asking about a tool the chat allows", async () => {
  wantedTool = "delete_note";
  const chatId = newChat({ mcpServerIds: [serverId] });
  const asked = await send(chatId, [userMessage("Delete note 1")]);
  const toolName = getToolOrDynamicToolName(toolPart(asked)) as `mcp_${string}`;

  updateChatSettings(chatId, { allowedTools: [toolName] });
  const reply = await send(chatId, [userMessage("Delete it again")]);
  expect(toolPart(reply).state).toBe("output-available");
  expect(fake.calls).toHaveLength(1);
});

it("ends an allowed call in an error when its server is gone", async () => {
  wantedTool = "delete_note";
  const chatId = newChat({ mcpServerIds: [serverId] });
  const question = userMessage("Delete note 1");
  const asked = await send(chatId, [question]);
  await fake.close();

  const done = await send(chatId, [question, approve(asked)]);
  expect(toolPart(done)).toMatchObject({
    state: "output-error",
    errorText: expect.stringContaining("can't be reached"),
  });
  expect(done.parts.at(-1)).toMatchObject({ type: "text", text: "Done." });
});

it("still answers when the sign-in ended, and says what is wrong", async () => {
  wantedTool = "list_notes";
  fake.revokeEverything();
  const reply = await send(newChat({ mcpServerIds: [serverId] }), [userMessage("List my notes")]);

  expect(reply.parts.at(-1)).toMatchObject({ type: "text", text: "Done." });
  expect(JSON.stringify(modelRequests[0]?.messages)).toContain("has to sign in to it again");
  expect(onMcpServersChanged).toHaveBeenCalled();
  expect(mcp.listServers().find((server) => server.id === serverId)?.needsSignIn).toBe(true);
});
