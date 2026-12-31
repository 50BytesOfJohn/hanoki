import { isDeepStrictEqual } from "node:util";

import { connectMcpServer, toMcpToolInfos, type McpConnection } from "./connection";
import { readMcpCredentials } from "./credentials";
import { isRejectedSignIn } from "./errors";
import { createStoredProvider } from "./oauth-provider";
import { getMcpServerById, updateMcpServer, type McpServerRow } from "./repository";

/** Connects with the sign-in already stored, and records what that says about the server. */
export async function connectStoredMcpServer(
  row: McpServerRow,
  options: { signal?: AbortSignal; onChanged?: () => void } = {},
): Promise<McpConnection> {
  const record = (
    patch: Pick<McpServerRow, "needsSignIn"> & Partial<Pick<McpServerRow, "tools">>,
  ) => {
    const current = getMcpServerById(row.id);
    if (!current || isDeepStrictEqual({ ...current, ...patch }, current)) return;
    updateMcpServer(row.id, patch);
    options.onChanged?.();
  };

  const authProvider = createStoredProvider(row.id);
  try {
    const connection = await connectMcpServer({
      url: row.url,
      authProvider,
      signal: options.signal,
    });
    record({ needsSignIn: false, tools: toMcpToolInfos(connection.tools) });
    return connection;
  } catch (error) {
    // A refresh can also fail because the sign-in server is down; that one is worth trying again.
    if (authProvider.wasChallenged) {
      const canRefresh = Boolean((await readMcpCredentials(row.id)).tokens?.refresh_token);
      if (!canRefresh || isRejectedSignIn(error)) record({ needsSignIn: true });
    }
    throw error;
  }
}
