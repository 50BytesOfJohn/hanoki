/**
 * Asks every MCP server in the marketplace whether Hanoki could still sign in to it, without
 * signing in or registering anything. Run it before adding a plugin and now and then after:
 *
 *   pnpm --filter @hanoki/web marketplace:check [plugin id…]
 */
import { plugins } from "../src/lib/marketplace/plugins.ts";

const request = (url, init = {}) =>
  fetch(url, {
    ...init,
    headers: { "User-Agent": "hanoki-marketplace-check (+https://hanoki.app)", ...init.headers },
    signal: AbortSignal.timeout(15_000),
  });

/** The first of these addresses that answers with JSON holding `key`. */
async function discover(urls, key) {
  for (const url of urls) {
    try {
      const response = await request(url, { headers: { Accept: "application/json" } });
      const body = response.ok ? await response.json() : undefined;
      if (body?.[key]) return body;
    } catch {
      // Not published at this address. The next one may be.
    }
  }
}

/** What is wrong with the server, or nothing. */
async function problem(url) {
  const response = await request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "hanoki-marketplace-check", version: "1.0.0" },
      },
    }),
  });
  await response.body?.cancel();
  if (response.status !== 401) return `answered ${response.status} instead of 401`;

  const { origin, pathname } = new URL(url);
  const path = pathname.replace(/\/$/, "");
  const named = response.headers
    .get("www-authenticate")
    ?.match(/resource_metadata="?([^",\s]+)/)?.[1];
  const resource = await discover(
    [
      ...(named ? [named] : []),
      `${origin}/.well-known/oauth-protected-resource${path}`,
      `${origin}/.well-known/oauth-protected-resource`,
    ],
    "authorization_servers",
  );
  if (!resource) return "has no protected resource metadata";

  const issuer = new URL(resource.authorization_servers[0]);
  const issuerPath = issuer.pathname.replace(/\/$/, "");
  const server = await discover(
    [
      `${issuer.origin}/.well-known/oauth-authorization-server${issuerPath}`,
      `${issuer.origin}/.well-known/openid-configuration${issuerPath}`,
      `${issuer.origin}${issuerPath}/.well-known/openid-configuration`,
    ],
    "authorization_endpoint",
  );
  if (!server) return "has no authorization server metadata";
  if (!server.code_challenge_methods_supported?.includes("S256")) return "doesn't offer PKCE";
  if (!server.registration_endpoint && !server.client_id_metadata_document_supported) {
    return "needs a client ID made by hand";
  }
}

const only = process.argv.slice(2);
const queue = plugins
  .filter(({ id }) => !only.length || only.includes(id))
  .flatMap(({ id, components }) =>
    components.filter(({ type }) => type === "mcp").map(({ url }) => ({ id, url })),
  );
const total = queue.length;
let failed = 0;

await Promise.all(
  Array.from({ length: 10 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const found = await problem(next.url).catch((error) => error.cause?.code ?? error.message);
      if (!found) continue;
      failed += 1;
      console.log(`${next.id}: ${next.url} ${found}`);
    }
  }),
);

console.log(`${total - failed} of ${total} servers are ready for sign-in`);
process.exitCode = failed || !total ? 1 : 0;
