import type { OAuthClientInformation, OAuthTokens } from "@ai-sdk/mcp";

import { decryptString, encryptString } from "../services/safe-storage";
import { getMcpServerById, updateMcpServer } from "./repository";

/** Everything a sign-in leaves behind. Stored encrypted, like a provider's API key. */
export interface McpCredentials {
  clientInformation?: OAuthClientInformation;
  tokens?: OAuthTokens;
}

export async function encryptMcpCredentials(
  credentials: McpCredentials,
): Promise<Record<string, unknown>> {
  return { oauth: { $secret: await encryptString(JSON.stringify(credentials)) } };
}

export async function readMcpCredentials(serverId: string): Promise<McpCredentials> {
  const secret = (getMcpServerById(serverId)?.config.oauth as { $secret?: unknown } | undefined)
    ?.$secret;
  if (typeof secret !== "string") return {};
  try {
    return JSON.parse(await decryptString(secret)) as McpCredentials;
  } catch {
    // The keychain entry was reset. Without credentials the server asks to sign in again.
    console.error("[mcp] Stored sign-in couldn't be decrypted.", { serverId });
    return {};
  }
}

const pendingUpdates = new Map<string, Promise<void>>();

/**
 * Changes stored credentials one update at a time: chats share them, and encrypting is
 * asynchronous, so overlapping updates could otherwise bring back tokens already replaced.
 */
export function updateMcpCredentials(
  serverId: string,
  change: (current: McpCredentials) => McpCredentials,
): Promise<void> {
  const update = (pendingUpdates.get(serverId) ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      const config = await encryptMcpCredentials(change(await readMcpCredentials(serverId)));
      updateMcpServer(serverId, { config });
    });
  pendingUpdates.set(serverId, update);
  return update.finally(() => {
    if (pendingUpdates.get(serverId) === update) pendingUpdates.delete(serverId);
  });
}
