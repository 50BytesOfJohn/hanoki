/** For tests: an MCP server with its own OAuth sign-in, as strict about both as real ones are. */
import { createHash, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export interface FakeMcpServer {
  url: string;
  /** Every tool call that ran, in order. */
  calls: { name: string; arguments: unknown }[];
  registeredClients: { redirect_uris: string[] }[];
  refreshCount: number;
  /** Makes access tokens given out so far expire. */
  expireAccessTokens: () => void;
  /** Ends every sign-in: neither access nor refresh tokens work. */
  revokeEverything: () => void;
  /** Makes the token endpoint fail as if it were down. */
  isTokenEndpointDown: boolean;
  allowsRegistration: boolean;
  close: () => Promise<void>;
}

const TOOLS = [
  {
    name: "list_notes",
    title: "List notes",
    description: "Lists notes.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "delete_note",
    title: "Delete note",
    description: "Deletes a note.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
];

export async function startFakeMcpServer(): Promise<FakeMcpServer> {
  const codes = new Map<string, { challenge: string; redirectUri: string; clientId: string }>();
  let accessTokens = new Set<string>();
  let refreshTokens = new Set<string>();

  const http = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;

  const fake: FakeMcpServer = {
    url: `${origin}/mcp`,
    calls: [],
    registeredClients: [],
    refreshCount: 0,
    expireAccessTokens: () => {
      accessTokens = new Set();
    },
    revokeEverything: () => {
      accessTokens = new Set();
      refreshTokens = new Set();
    },
    isTokenEndpointDown: false,
    allowsRegistration: true,
    close: () =>
      new Promise((resolve) => {
        http.close(() => resolve());
        http.closeAllConnections();
      }),
  };

  function grantTokens(response: ServerResponse) {
    const access = randomUUID();
    const refresh = randomUUID();
    accessTokens.add(access);
    refreshTokens.add(refresh);
    json(response, 200, {
      access_token: access,
      refresh_token: refresh,
      token_type: "Bearer",
      expires_in: 3600,
    });
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", origin);

    if (url.pathname === "/.well-known/oauth-protected-resource/mcp") {
      json(response, 200, { resource: fake.url, authorization_servers: [origin] });
      return;
    }
    if (url.pathname === "/.well-known/oauth-authorization-server") {
      json(response, 200, {
        issuer: origin,
        authorization_endpoint: `${origin}/authorize`,
        token_endpoint: `${origin}/token`,
        ...(fake.allowsRegistration ? { registration_endpoint: `${origin}/register` } : {}),
        response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
      });
      return;
    }
    if (url.pathname === "/register") {
      const client = JSON.parse(await readBody(request)) as { redirect_uris: string[] };
      fake.registeredClients.push(client);
      json(response, 201, { ...client, client_id: `client-${fake.registeredClients.length}` });
      return;
    }
    if (url.pathname === "/authorize") {
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      const code = randomUUID();
      codes.set(code, {
        challenge: url.searchParams.get("code_challenge") ?? "",
        clientId: url.searchParams.get("client_id") ?? "",
        redirectUri,
      });
      const back = new URL(redirectUri);
      back.searchParams.set("code", code);
      back.searchParams.set("state", url.searchParams.get("state") ?? "");
      back.searchParams.set("iss", origin);
      response.writeHead(302, { Location: back.href }).end();
      return;
    }
    if (url.pathname === "/token") {
      if (fake.isTokenEndpointDown) {
        response.writeHead(503).end("Down for maintenance");
        return;
      }
      const form = new URLSearchParams(await readBody(request));
      if (form.get("grant_type") === "refresh_token") {
        // Rotates: each refresh token works once.
        if (!refreshTokens.delete(form.get("refresh_token") ?? "")) {
          json(response, 400, { error: "invalid_grant" });
          return;
        }
        fake.refreshCount += 1;
        grantTokens(response);
        return;
      }
      const code = codes.get(form.get("code") ?? "");
      const challenge = createHash("sha256")
        .update(form.get("code_verifier") ?? "")
        .digest("base64url");
      if (
        !code ||
        code.challenge !== challenge ||
        code.redirectUri !== form.get("redirect_uri") ||
        code.clientId !== form.get("client_id")
      ) {
        json(response, 400, { error: "invalid_grant" });
        return;
      }
      codes.delete(form.get("code") ?? "");
      grantTokens(response);
      return;
    }
    if (url.pathname !== "/mcp") {
      response.writeHead(404).end();
      return;
    }

    const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
    if (!accessTokens.has(token)) {
      response
        .writeHead(401, {
          "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
        })
        .end();
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    const message = JSON.parse(await readBody(request)) as {
      id?: number;
      method: string;
      params?: { name: string; arguments: unknown };
    };
    if (message.id === undefined) {
      response.writeHead(202).end();
      return;
    }
    const reply = (body: object) =>
      json(response, 200, { jsonrpc: "2.0", id: message.id, ...body });
    if (message.method === "initialize") {
      reply({
        result: {
          protocolVersion: "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "Field Notes", version: "1.0.0" },
          instructions: "List notes before deleting one.",
        },
      });
    } else if (message.method === "tools/list") {
      reply({ result: { tools: TOOLS } });
    } else if (message.method === "tools/call" && message.params) {
      fake.calls.push({ name: message.params.name, arguments: message.params.arguments });
      reply({ result: { content: [{ type: "text", text: `${message.params.name} ran` }] } });
    } else {
      reply({ error: { code: -32601, message: "Method not found" } });
    }
  }

  return fake;
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}
