import { MCPClientError } from "@ai-sdk/mcp";

/** What to tell the user when a server can't be used. Never includes what was sent to it. */
export function getMcpErrorMessage(error: unknown): string {
  const chain = getCauses(error);
  if (chain.some((cause) => getCode(cause) === "hostname_unsafe")) {
    return "This server's sign-in is at an address that can't be found, or on a private network.";
  }
  const status = chain.find((cause) => MCPClientError.isInstance(cause))?.statusCode;
  if (status === 404 || status === 405) {
    return "There's no MCP server at this address. Check it, including the part after the domain.";
  }
  if (status === 401 || status === 403) return "The server refused this account.";
  if (status !== undefined && status >= 500) return "The server has a problem. Try again later.";

  const message = error instanceof Error ? error.message : "";
  if (message.includes("dynamic client registration")) {
    return "This server doesn't let apps like Hanoki register for sign-in, so it can't be added.";
  }
  if (chain.some((cause) => cause instanceof TypeError && cause.message === "fetch failed")) {
    return "Hanoki couldn't reach this address. Check it and your connection.";
  }
  return message.trim().slice(0, 300) || "The server couldn't be used.";
}

function getCauses(error: unknown): unknown[] {
  const chain: unknown[] = [];
  for (let current = error; current instanceof Error && chain.length < 5; current = current.cause) {
    chain.push(current);
  }
  return chain;
}

function getCode(error: unknown): unknown {
  return (error as { code?: unknown }).code;
}

const REJECTED_CLIENT_CODES = new Set([
  "invalid_client",
  "unauthorized_client",
  "authorization_server_mismatch",
]);

/** The server no longer accepts this app or its token, so refreshing can't help. */
export function isRejectedSignIn(error: unknown): boolean {
  if (MCPClientError.isInstance(error)) return error.statusCode === 401;
  const { errorCode } = (error as Error).constructor as { errorCode?: unknown };
  return typeof errorCode === "string" && REJECTED_CLIENT_CODES.has(errorCode);
}
