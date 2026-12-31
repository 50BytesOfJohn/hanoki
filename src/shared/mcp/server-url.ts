type ParseMcpServerUrlResult = { ok: true; value: string } | { ok: false; error: string };

/** Sign-in tokens travel with every request, so plain HTTP is only for servers on this computer. */
export function parseMcpServerUrl(input: string): ParseMcpServerUrlResult {
  const value = input.trim();
  if (!value) return { ok: false, error: "Enter the server's address." };
  if (!URL.canParse(value)) {
    return { ok: false, error: "Enter a full address, such as https://mcp.example.com/mcp." };
  }

  const url = new URL(value);
  if (url.username || url.password) {
    return { ok: false, error: "Leave the user name and password out of the address." };
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopbackUrl(url))) {
    return { ok: false, error: "Use an address that starts with https://." };
  }
  url.hash = "";
  return { ok: true, value: url.href };
}

export function isLoopbackUrl(url: URL): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}
