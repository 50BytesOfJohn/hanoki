import { asc, eq } from "drizzle-orm";
import type { McpServerInfo } from "@shared/ipc";

import { getAppDatabase } from "../db/database";
import { mcpServers } from "../db/schema";

export type McpServerRow = typeof mcpServers.$inferSelect;

export function listMcpServers(): McpServerRow[] {
  return getAppDatabase().select().from(mcpServers).orderBy(asc(mcpServers.createdAt)).all();
}

export function getMcpServerById(id: string): McpServerRow | null {
  return getAppDatabase().select().from(mcpServers).where(eq(mcpServers.id, id)).get() ?? null;
}

export function createMcpServer(
  input: Omit<McpServerRow, "needsSignIn" | "createdAt" | "updatedAt">,
): McpServerRow {
  return getAppDatabase().insert(mcpServers).values(input).returning().get();
}

/** Null when the server was removed in the meantime. */
export function updateMcpServer(
  id: string,
  patch: Partial<Pick<McpServerRow, "displayName" | "config" | "needsSignIn" | "tools">>,
): McpServerRow | null {
  getAppDatabase()
    .update(mcpServers)
    .set({ ...patch, updatedAt: Date.now() })
    .where(eq(mcpServers.id, id))
    .run();
  return getMcpServerById(id);
}

export function deleteMcpServer(id: string): void {
  getAppDatabase().delete(mcpServers).where(eq(mcpServers.id, id)).run();
}

export function toMcpServerInfo(row: McpServerRow): McpServerInfo {
  return {
    id: row.id,
    name: row.displayName,
    url: row.url,
    needsSignIn: row.needsSignIn,
    tools: row.tools,
    marketplace:
      row.marketplacePluginId && row.marketplaceComponentId
        ? { pluginId: row.marketplacePluginId, componentId: row.marketplaceComponentId }
        : undefined,
  };
}
