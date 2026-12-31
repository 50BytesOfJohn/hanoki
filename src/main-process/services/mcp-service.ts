import { auth } from "@ai-sdk/mcp";
import { app, shell } from "electron";
import type { McpServerInfo } from "@shared/ipc";
import type { MarketplaceSource } from "@shared/marketplace/catalog";
import { MCP_SERVER_NAME_MAX_LENGTH, parseMcpServerName } from "@shared/mcp/server-name";
import { isLoopbackUrl, parseMcpServerUrl } from "@shared/mcp/server-url";

import { createUuidV7 } from "../db/uuidv7";
import { AppError } from "../ipc/core/errors";
import {
  connectMcpServer,
  createMcpFetch,
  toMcpToolInfos,
  type McpConnection,
} from "../mcp/connection";
import { encryptMcpCredentials, type McpCredentials } from "../mcp/credentials";
import { getMcpErrorMessage } from "../mcp/errors";
import { openOAuthCallback } from "../mcp/oauth-callback";
import { createSignInProvider } from "../mcp/oauth-provider";
import {
  createMcpServer,
  deleteMcpServer,
  getMcpServerById,
  listMcpServers,
  toMcpServerInfo,
  updateMcpServer,
  type McpServerRow,
} from "../mcp/repository";
import { connectStoredMcpServer } from "../mcp/stored-connection";
import { createMcpToolPrefix } from "../mcp/tool-names";
import { isEncryptionAvailable } from "./safe-storage";

const SIGN_IN_TIMEOUT_MS = 10 * 60_000;

export interface McpService {
  listServers(): McpServerInfo[];
  /** `listing` is what the marketplace says about a server added from there. */
  addServer(
    url: string,
    listing?: { name: string; marketplace: MarketplaceSource },
  ): Promise<McpServerInfo>;
  signIn(id: string): Promise<McpServerInfo>;
  cancelSignIn(): void;
  refreshServer(id: string): Promise<McpServerInfo>;
  renameServer(id: string, name: string): McpServerInfo;
  deleteServer(id: string): void;
}

export function createMcpService(): McpService {
  /** The one sign-in waiting for the browser. */
  let activeSignIn: AbortController | null = null;

  async function signInTo(url: string) {
    if (!(await isEncryptionAvailable())) {
      throw AppError.internal("Encryption is not available. Cannot securely store the sign-in.");
    }
    activeSignIn?.abort(new Error("Another sign-in was started."));
    const controller = new AbortController();
    activeSignIn = controller;
    const timeout = setTimeout(
      () => controller.abort(new Error("The sign-in wasn't finished in time.")),
      SIGN_IN_TIMEOUT_MS,
    );
    try {
      return await runSignIn(url, controller.signal);
    } catch (error) {
      const cause = controller.signal.aborted ? controller.signal.reason : error;
      throw AppError.badRequest(getMcpErrorMessage(cause), { cause });
    } finally {
      clearTimeout(timeout);
      if (activeSignIn === controller) activeSignIn = null;
    }
  }

  return {
    listServers: () => listMcpServers().map(toMcpServerInfo),

    async addServer(input, listing) {
      const url = parseMcpServerUrl(input);
      if (!url.ok) throw AppError.badRequest(url.error);

      const { serverName, tools, credentials } = await signInTo(url.value);
      const id = createUuidV7();
      const displayName =
        (listing?.name ?? serverName)?.trim().slice(0, MCP_SERVER_NAME_MAX_LENGTH) ||
        new URL(url.value).host;
      return toMcpServerInfo(
        createMcpServer({
          id,
          displayName,
          url: url.value,
          toolPrefix: createMcpToolPrefix(displayName, id),
          config: await encryptMcpCredentials(credentials),
          tools,
          marketplacePluginId: listing?.marketplace.pluginId ?? null,
          marketplaceComponentId: listing?.marketplace.componentId ?? null,
        }),
      );
    },

    async signIn(id) {
      const { tools, credentials } = await signInTo(requireServer(id).url);
      const config = await encryptMcpCredentials(credentials);
      return toMcpServerInfo(
        requireRow(updateMcpServer(id, { config, tools, needsSignIn: false })),
      );
    },

    cancelSignIn() {
      activeSignIn?.abort(new Error("The sign-in was cancelled."));
    },

    async refreshServer(id) {
      try {
        const connection = await connectStoredMcpServer(requireServer(id));
        await connection.close();
      } catch (error) {
        // The page says so itself, with a button to sign in.
        if (!requireServer(id).needsSignIn) {
          throw AppError.badRequest(getMcpErrorMessage(error), { cause: error });
        }
      }
      return toMcpServerInfo(requireServer(id));
    },

    renameServer(id, input) {
      const name = parseMcpServerName(input);
      if (!name.ok) throw AppError.badRequest(name.error);
      return toMcpServerInfo(requireRow(updateMcpServer(id, { displayName: name.value })));
    },

    deleteServer(id) {
      requireServer(id);
      deleteMcpServer(id);
    },
  };
}

/** Signs in through the browser and connects once, so only a server that works is ever saved. */
async function runSignIn(url: string, signal: AbortSignal) {
  const callback = await openOAuthCallback();
  try {
    const authProvider = createSignInProvider(callback);
    let connection: McpConnection;
    try {
      connection = await connectMcpServer({ url, authProvider, signal });
    } catch (error) {
      if (!authProvider.authorizationUrl) throw error;
      await openSignInPage(authProvider.authorizationUrl);
      const { code, issuer } = await callback.waitForCode(signal);
      app.focus({ steal: true });

      const transport = createMcpFetch(url);
      try {
        await auth(authProvider, {
          serverUrl: url,
          authorizationCode: code,
          callbackState: callback.state,
          callbackIssuer: issuer,
          fetchFn: transport.fetch,
        });
      } finally {
        await transport.close();
      }
      connection = await connectMcpServer({ url, authProvider, signal });
    }
    await connection.close();
    return {
      serverName: connection.serverName,
      tools: toMcpToolInfos(connection.tools),
      credentials: authProvider.credentials satisfies McpCredentials,
    };
  } finally {
    callback.close();
  }
}

/** The server picked this address, and the system would open any kind of link. */
async function openSignInPage(url: URL): Promise<void> {
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopbackUrl(url))) {
    throw new Error("The server's sign-in page isn't at a secure address.");
  }
  await shell.openExternal(url.href);
}

function requireServer(id: string): McpServerRow {
  return requireRow(getMcpServerById(id));
}

function requireRow(row: McpServerRow | null): McpServerRow {
  if (!row) throw AppError.notFound("This MCP server no longer exists.");
  return row;
}
