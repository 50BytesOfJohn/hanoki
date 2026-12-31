import { createMCPTools } from "@ai-sdk/mcp";
import { dynamicTool, getToolOrDynamicToolName, isToolUIPart, jsonSchema, type ToolSet } from "ai";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { isMcpToolName } from "@shared/mcp/tool-name";

import type { McpConnection } from "../../mcp/connection";
import { getMcpErrorMessage } from "../../mcp/errors";
import { getMcpServerById, type McpServerRow } from "../../mcp/repository";
import { connectStoredMcpServer } from "../../mcp/stored-connection";
import { getMcpToolName } from "../../mcp/tool-names";

/** Server instructions join every request, so one server can't fill the context with them. */
const MAX_INSTRUCTIONS_LENGTH = 4_000;

export interface ChatMcpTools {
  tools: ToolSet;
  /** What the model should know about the servers, including any that couldn't be used. */
  instructions: string[];
  close: () => Promise<void>;
}

/**
 * Connects a chat's MCP servers for one reply. One that fails doesn't stop the reply: the model
 * is told, so it can say why something isn't possible.
 */
export async function openChatMcpTools(options: {
  serverIds: readonly string[];
  messages: readonly HanokiUiMessage[];
  canSeeImages: boolean;
  signal: AbortSignal;
  onServersChanged?: () => void;
}): Promise<ChatMcpTools> {
  const rows = options.serverIds.flatMap((id) => getMcpServerById(id) ?? []);
  const connections: McpConnection[] = [];
  const results = await Promise.all(
    rows.map(async (row) => {
      if (row.needsSignIn) return describeSignedOut(row);
      try {
        const connection = await connectStoredMcpServer(row, {
          signal: options.signal,
          onChanged: options.onServersChanged,
        });
        connections.push(connection);
        return { row, connection };
      } catch (error) {
        console.warn("[mcp] Server couldn't be used.", { serverId: row.id }, error);
        return getMcpServerById(row.id)?.needsSignIn
          ? describeSignedOut(row)
          : `The MCP server "${row.displayName}" is on in this chat but can't be used right now: ${getMcpErrorMessage(error)}`;
      }
    }),
  );

  const tools: ToolSet = {};
  const instructions: string[] = [];
  for (const result of results) {
    if (typeof result === "string") {
      instructions.push(result);
      continue;
    }
    const { row, connection } = result;
    for (const [name, tool] of Object.entries(connection.tools)) {
      tools[getMcpToolName(row.toolPrefix, name)] = withReadableOutput(
        { ...tool, metadata: { ...tool.metadata, serverName: row.displayName } } as ToolSet[string],
        options.canSeeImages,
      );
    }
    if (connection.instructions) {
      instructions.push(
        `How the MCP server "${row.displayName}" describes its tools (names start with ${row.toolPrefix}):\n${connection.instructions.slice(0, MAX_INSTRUCTIONS_LENGTH)}`,
      );
    }
  }

  // A call the user just allowed has to end in a result, also when its server is gone by now.
  for (const name of getApprovedToolNames(options.messages)) {
    tools[name] ??= dynamicTool({
      description: "Not available.",
      inputSchema: jsonSchema({ type: "object" }),
      execute: () => {
        throw new Error("This tool's MCP server is off in this chat or can't be reached.");
      },
    });
  }

  return {
    tools,
    instructions,
    close: async () => {
      await Promise.all(connections.map((connection) => connection.close()));
    },
  };
}

function describeSignedOut(row: McpServerRow): string {
  return `The MCP server "${row.displayName}" is on in this chat but the user has to sign in to it again, in Settings › Tools and MCP.`;
}

/** Turns stored results of MCP tools into what a model reads, also for servers no longer used. */
export function createMcpHistoryTools(
  messages: readonly HanokiUiMessage[],
  canSeeImages: boolean,
): ToolSet {
  const names = new Set(
    messages.flatMap((message) =>
      message.parts.filter(isToolUIPart).map(getToolOrDynamicToolName).filter(isMcpToolName),
    ),
  );
  const definitions = createMCPTools(
    [...names].map((name) => ({ name, inputSchema: { type: "object" } })),
  );
  return Object.fromEntries(
    Object.entries(definitions).map(([name, tool]) => [
      name,
      withReadableOutput(tool as ToolSet[string], canSeeImages),
    ]),
  );
}

/** A picture makes a text-only model refuse the whole chat, so it gets a note instead. */
function withReadableOutput(tool: ToolSet[string], canSeeImages: boolean): ToolSet[string] {
  const { toModelOutput } = tool;
  if (canSeeImages || !toModelOutput) return tool;
  return {
    ...tool,
    toModelOutput: async (result: Parameters<typeof toModelOutput>[0]) => {
      const output = await toModelOutput(result);
      if (output.type !== "content") return output;
      return {
        ...output,
        value: output.value.map((part) =>
          part.type === "file"
            ? { type: "text" as const, text: "[A picture this model can't see.]" }
            : part,
        ),
      };
    },
  } as ToolSet[string];
}

function getApprovedToolNames(messages: readonly HanokiUiMessage[]): string[] {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return [];
  return last.parts.flatMap((part) => {
    if (!isToolUIPart(part) || part.state !== "approval-responded") return [];
    const name = getToolOrDynamicToolName(part);
    return part.approval.approved && isMcpToolName(name) ? [name] : [];
  });
}
