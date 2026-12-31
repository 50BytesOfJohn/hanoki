import { createHash } from "node:crypto";
import type { McpToolName } from "@shared/mcp/tool-name";

const MAX_TOOL_NAME_LENGTH = 64;
const MAX_SERVER_SLUG_LENGTH = 16;

/** Readable to a model, and different for every server: two can share a name. */
export function createMcpToolPrefix(serverName: string, serverId: string): string {
  const slug = serverName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .slice(0, MAX_SERVER_SLUG_LENGTH)
    .replace(/^_+|_+$/g, "");
  return `mcp_${slug || "server"}_${serverId.slice(-6)}_`;
}

/** Names a provider can't take are cut and end in a hash, so two of them never become one. */
export function getMcpToolName(prefix: string, toolName: string): McpToolName {
  const clean = toolName.replace(/[^a-zA-Z0-9_-]/g, "_");
  const name = `${prefix}${clean}`;
  if (clean === toolName && name.length <= MAX_TOOL_NAME_LENGTH) return name as McpToolName;
  const hash = createHash("sha256").update(toolName).digest("hex").slice(0, 8);
  return `${name.slice(0, MAX_TOOL_NAME_LENGTH - hash.length - 1)}_${hash}` as McpToolName;
}
