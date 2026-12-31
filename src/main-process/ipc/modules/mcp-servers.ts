import { IPC_CHANNELS, type McpServerInfo } from "@shared/ipc";
import { parseUuidV7 } from "@shared/uuidv7";
import type { IpcHandlerContext } from "../core/context";
import { AppError } from "../core/errors";
import { registerInvokeHandler } from "../core/register-invoke-handler";

function expectArgCount(args: unknown[], count: number): void {
  if (args.length !== count) {
    throw AppError.badRequest(
      `Invalid IPC argument count. Expected ${count}, received ${args.length}.`,
    );
  }
}

function parseNoArgs(args: unknown[]): [] {
  expectArgCount(args, 0);
  return [];
}

function parseServerId(input: unknown): string {
  const parsed = parseUuidV7(input, "MCP server ID");
  if (!parsed.ok) throw AppError.badRequest(parsed.error);
  return parsed.value;
}

function parseServerIdArg(args: unknown[]): [string] {
  expectArgCount(args, 1);
  return [parseServerId(args[0])];
}

function parseString(input: unknown, label: string): string {
  if (typeof input !== "string") throw AppError.badRequest(`${label} must be a string.`);
  return input;
}

export function registerMcpServersIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[], McpServerInfo[]>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.list,
    parseArgs: parseNoArgs,
    handler: ({ services }) => services.mcp.listServers(),
  });

  registerInvokeHandler<[string], McpServerInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.add,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseString(args[0], "url")];
    },
    handler: ({ services }, _event, url) => services.mcp.addServer(url),
  });

  registerInvokeHandler<[string], McpServerInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.signIn,
    parseArgs: parseServerIdArg,
    handler: ({ services }, _event, id) => services.mcp.signIn(id),
  });

  registerInvokeHandler<[], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.cancelSignIn,
    parseArgs: parseNoArgs,
    handler: ({ services }) => services.mcp.cancelSignIn(),
  });

  registerInvokeHandler<[string], McpServerInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.refresh,
    parseArgs: parseServerIdArg,
    handler: ({ services }, _event, id) => services.mcp.refreshServer(id),
  });

  registerInvokeHandler<[string, string], McpServerInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.rename,
    parseArgs: (args) => {
      expectArgCount(args, 2);
      return [parseServerId(args[0]), parseString(args[1], "name")];
    },
    handler: ({ services }, _event, id, name) => services.mcp.renameServer(id, name),
  });

  registerInvokeHandler<[string], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.mcpServers.delete,
    parseArgs: parseServerIdArg,
    handler: ({ services }, _event, id) => services.mcp.deleteServer(id),
  });
}
