import { mkdtemp, readFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ToolLoopAgent, isStepCount, type ModelMessage, type ToolApprovalResponse } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";

import { decideToolApproval } from "@shared/chat/tool-approval";
import { createFileTools, FILE_TOOL_NAMES } from "./file-tools";
import { createTerminalTools, TERMINAL_TOOL_NAMES } from "./terminal-tools";

/*
 * Guards the safety boundary: with `toolApproval` set, a terminal tool call
 * must not touch the disk until an approval response comes back.
 */

const isWindows = process.platform === "win32";

// `doGenerate` accepts either a function or a list of canned results; we only
// use the function form.
type MockGenerate = Extract<
  NonNullable<NonNullable<ConstructorParameters<typeof MockLanguageModelV3>[0]>["doGenerate"]>,
  (...args: never[]) => unknown
>;

/**
 * Replies with one tool call on the first step, then plain text.
 * ponytail: the result literals are cast once rather than spelled out against
 * the provider's usage/finish-reason types — the agent validates them at run
 * time, and this test is about approvals, not about the mock's typing.
 */
function createToolCallingModel(toolName: string, input: unknown) {
  let callCount = 0;
  const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };

  const doGenerate = (async () => {
    callCount += 1;
    return callCount === 1
      ? {
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage,
          content: [
            { type: "tool-call", toolCallId: "call-1", toolName, input: JSON.stringify(input) },
          ],
          warnings: [],
        }
      : {
          finishReason: { unified: "stop", raw: "stop" },
          usage,
          content: [{ type: "text", text: "done" }],
          warnings: [],
        };
  }) as unknown as MockGenerate;

  return new MockLanguageModelV3({ doGenerate });
}

function createAgent(options: {
  chatId: string;
  configuredCwd: string;
  toolName: string;
  input: unknown;
  withApproval: boolean;
  allowedTools?: string[];
}) {
  return new ToolLoopAgent({
    model: createToolCallingModel(options.toolName, options.input),
    tools: {
      ...createTerminalTools({
        chatId: options.chatId,
        configuredCwd: options.configuredCwd,
        hasFileTools: true,
      }),
      ...createFileTools({ fileSupport: { images: true, pdf: true } }),
    },
    ...(options.withApproval
      ? {
          // Same policy the chat route applies.
          toolApproval: ({ toolCall }: { toolCall: { toolName: string } }) => {
            const decision = decideToolApproval(toolCall.toolName, {
              allowedTools: options.allowedTools,
              computerToolsAlwaysAllowed: false,
            });
            return decision.type === "not-applicable" ? undefined : decision;
          },
        }
      : {}),
    stopWhen: isStepCount(5),
  });
}

describe.skipIf(isWindows)("terminal tool approvals", () => {
  async function makeTempDir() {
    return realpath(await mkdtemp(path.join(tmpdir(), "hanoki-approval-")));
  }

  it("does not write the file until the approval is granted", async () => {
    const cwd = await makeTempDir();
    const target = path.join(cwd, "note.txt");
    const agent = createAgent({
      chatId: `chat-${crypto.randomUUID()}`,
      configuredCwd: cwd,
      toolName: "terminalWriteFile",
      input: { path: target, content: "written" },
      withApproval: true,
    });

    const messages: ModelMessage[] = [{ role: "user", content: "Write the note" }];
    const first = await agent.generate({ messages });

    const approvalRequests = first.content.filter((part) => part.type === "tool-approval-request");
    expect(approvalRequests).toHaveLength(1);
    await expect(readFile(target, "utf8")).rejects.toThrow();

    messages.push(...first.responseMessages);
    messages.push({
      role: "tool",
      content: approvalRequests.map((part): ToolApprovalResponse => ({
        type: "tool-approval-response",
        approvalId: (part as { approvalId: string }).approvalId,
        approved: true,
      })),
    });

    await agent.generate({ messages });
    await expect(readFile(target, "utf8")).resolves.toBe("written");
  });

  it("never runs the command when the approval is denied", async () => {
    const cwd = await makeTempDir();
    const target = path.join(cwd, "denied.txt");
    const agent = createAgent({
      chatId: `chat-${crypto.randomUUID()}`,
      configuredCwd: cwd,
      toolName: "terminalRun",
      input: { command: `echo nope > ${JSON.stringify(target)}` },
      withApproval: true,
    });

    const messages: ModelMessage[] = [{ role: "user", content: "Run it" }];
    const first = await agent.generate({ messages });
    const approvalRequest = first.content.find((part) => part.type === "tool-approval-request");
    expect(approvalRequest).toBeDefined();

    messages.push(...first.responseMessages);
    messages.push({
      role: "tool",
      content: [
        {
          type: "tool-approval-response",
          approvalId: (approvalRequest as { approvalId: string }).approvalId,
          approved: false,
        } satisfies ToolApprovalResponse,
      ],
    });

    await agent.generate({ messages });
    await expect(readFile(target, "utf8")).rejects.toThrow();
  });

  it("runs at once and records an automatic approval when the chat allows the tool", async () => {
    const cwd = await makeTempDir();
    const target = path.join(cwd, "allowed.txt");
    const agent = createAgent({
      chatId: `chat-${crypto.randomUUID()}`,
      configuredCwd: cwd,
      toolName: "terminalWriteFile",
      input: { path: target, content: "allowed" },
      withApproval: true,
      allowedTools: ["terminalWriteFile"],
    });

    const result = await agent.generate({ messages: [{ role: "user", content: "Write it" }] });

    const parts = result.steps.flatMap((step) => step.content);
    expect(parts.filter((part) => part.type === "tool-approval-request")).toEqual([
      expect.objectContaining({ isAutomatic: true }),
    ]);
    expect(parts.filter((part) => part.type === "tool-approval-response")).toEqual([
      expect.objectContaining({ approved: true, reason: "Allowed saving files in this chat." }),
    ]);
    await expect(readFile(target, "utf8")).resolves.toBe("allowed");
  });

  it("refuses a partial path before asking, so the prompt always shows the whole one", async () => {
    const cwd = await makeTempDir();
    const agent = createAgent({
      chatId: `chat-${crypto.randomUUID()}`,
      configuredCwd: cwd,
      toolName: "terminalReadFile",
      input: { path: "../secret.txt" },
      withApproval: true,
    });

    const result = await agent.generate({ messages: [{ role: "user", content: "Read it" }] });

    const parts = result.steps.flatMap((step) => step.content);
    expect(parts.some((part) => part.type === "tool-approval-request")).toBe(false);
    expect(JSON.stringify(result.responseMessages)).toContain("full path");
    expect(result.text).toBe("done");
  });

  it("covers every terminal and file tool in the shared approval policy", () => {
    for (const name of [...TERMINAL_TOOL_NAMES, ...FILE_TOOL_NAMES]) {
      expect(decideToolApproval(name, { computerToolsAlwaysAllowed: false })).toEqual({
        type: "user-approval",
      });
    }
  });

  it("runs immediately when no approval policy is configured", async () => {
    const cwd = await makeTempDir();
    const target = path.join(cwd, "auto.txt");
    const agent = createAgent({
      chatId: `chat-${crypto.randomUUID()}`,
      configuredCwd: cwd,
      toolName: "terminalWriteFile",
      input: { path: target, content: "auto" },
      withApproval: false,
    });

    const result = await agent.generate({ messages: [{ role: "user", content: "Write it" }] });

    expect(result.content.some((part) => part.type === "tool-approval-request")).toBe(false);
    await expect(readFile(target, "utf8")).resolves.toBe("auto");
  });
});
