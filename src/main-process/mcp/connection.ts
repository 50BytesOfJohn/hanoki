import { createMCPClient, type MCPClient, type OAuthClientProvider } from "@ai-sdk/mcp";
import { app } from "electron";
import { createGuardedFetch } from "guarded-fetch";
import type { McpToolInfo } from "@shared/ipc";
import { isLoopbackUrl } from "@shared/mcp/server-url";

const CONNECT_TIMEOUT_MS = 20_000;

export type McpServerTools = Awaited<ReturnType<MCPClient["tools"]>>;

export interface McpConnection {
  /** The server's own name for itself. */
  serverName: string | undefined;
  /** How the server says its tools are used. */
  instructions: string | undefined;
  tools: McpServerTools;
  close: () => Promise<void>;
}

export interface McpFetch {
  fetch: typeof globalThis.fetch;
  close: () => Promise<void>;
}

/**
 * The user chose the server's address, but the server chooses where sign-in happens. Those
 * addresses must be public, so a server can't point the app at this computer or its network. A
 * server on this computer may use a sign-in on this computer too.
 */
export function createMcpFetch(serverUrl: string): McpFetch {
  const server = new URL(serverUrl);
  const guarded = createGuardedFetch({ trustedOrigins: [server.origin] });
  const isLocal = isLoopbackUrl(server);
  return {
    fetch: (input, init) => {
      const target = new URL(input instanceof Request ? input.url : input);
      return isLocal && isLoopbackUrl(target)
        ? globalThis.fetch(input, init)
        : guarded(input, init);
    },
    close: () => guarded.close(),
  };
}

export async function connectMcpServer(options: {
  url: string;
  authProvider: OAuthClientProvider;
  signal?: AbortSignal;
}): Promise<McpConnection> {
  const timeout = AbortSignal.timeout(CONNECT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const transport = createMcpFetch(options.url);
  let client: MCPClient | null = null;
  const close = async () => {
    await client?.close().catch(() => {});
    await transport.close().catch(() => {});
  };

  try {
    client = await createMCPClient({
      transport: {
        type: "http",
        url: options.url,
        authProvider: options.authProvider,
        fetch: transport.fetch,
        redirect: "error",
      },
      clientName: "Hanoki",
      version: app.getVersion(),
      initializationOptions: { signal },
    });
    const tools = await rejectOnAbort(client.tools(), signal);
    return {
      serverName: client.serverInfo.title ?? client.serverInfo.name,
      instructions: client.instructions?.trim() || undefined,
      tools,
      close,
    };
  } catch (error) {
    // Not awaited: closing a server that doesn't answer would wait for it again.
    void close();
    throw timeout.aborted ? new Error("The server took too long to answer.") : error;
  }
}

function rejectOnAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export function toMcpToolInfos(tools: McpServerTools): McpToolInfo[] {
  return Object.entries(tools).map(([name, tool]) => ({
    name,
    title: tool.title ?? name,
    description: typeof tool.description === "string" ? tool.description : "",
    isReadOnly: isReadOnlyMcpTool(tool.metadata),
  }));
}

/** Only a server that says so outright; a tool it says nothing about asks first. */
export function isReadOnlyMcpTool(toolMetadata: unknown): boolean {
  const annotations = (toolMetadata as { annotations?: { readOnlyHint?: unknown } } | undefined)
    ?.annotations;
  return annotations?.readOnlyHint === true;
}
