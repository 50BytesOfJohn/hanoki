/** What a model calls an MCP tool: `mcp_<server>_<tool>`. Providers allow 64 of these characters. */
export type McpToolName = `mcp_${string}`;

const MCP_TOOL_NAME_PATTERN = /^mcp_[a-zA-Z0-9_-]{1,60}$/;

export function isMcpToolName(name: unknown): name is McpToolName {
  return typeof name === "string" && MCP_TOOL_NAME_PATTERN.test(name);
}

/** What the interface shows for an MCP tool. It travels with each call, so removed servers keep it. */
export interface McpToolLabel {
  serverName: string;
  title: string;
}

export function getMcpToolLabel(toolName: string, toolMetadata: unknown): McpToolLabel {
  const metadata =
    typeof toolMetadata === "object" && toolMetadata !== null
      ? (toolMetadata as Record<string, unknown>)
      : {};
  const read = (key: string) => {
    const value = metadata[key];
    return typeof value === "string" && value.trim() ? value.trim() : null;
  };
  return {
    serverName: read("serverName") ?? "an MCP server",
    title: read("title") ?? read("toolName") ?? toolName,
  };
}
