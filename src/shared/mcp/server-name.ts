export const MCP_SERVER_NAME_MAX_LENGTH = 64;

type ParseMcpServerNameResult = { ok: true; value: string } | { ok: false; error: string };

export function parseMcpServerName(input: string): ParseMcpServerNameResult {
  const value = input.trim();
  if (!value) return { ok: false, error: "Enter a name." };
  if (value.length > MCP_SERVER_NAME_MAX_LENGTH) {
    return { ok: false, error: `Use ${MCP_SERVER_NAME_MAX_LENGTH} characters or fewer.` };
  }
  return { ok: true, value };
}
