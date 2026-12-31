import type { OAuthClientMetadata, OAuthClientProvider } from "@ai-sdk/mcp";

import { readMcpCredentials, updateMcpCredentials, type McpCredentials } from "./credentials";

function createClientMetadata(redirectUrl: string): OAuthClientMetadata {
  return {
    client_name: "Hanoki",
    client_uri: "https://hanoki.app",
    redirect_uris: [redirectUrl],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  };
}

export interface SignInProvider extends OAuthClientProvider {
  readonly credentials: McpCredentials;
  /** Where to send the user, once the server has asked for a sign-in. */
  readonly authorizationUrl: URL | null;
}

/**
 * For one sign-in the user started. It registers a new client each time, because the callback's
 * port differs, and keeps everything in memory until the sign-in has worked.
 */
export function createSignInProvider(options: {
  redirectUrl: string;
  state: string;
}): SignInProvider {
  const credentials: McpCredentials = {};
  let authorizationUrl: URL | null = null;
  let codeVerifier = "";

  return {
    credentials,
    get authorizationUrl() {
      return authorizationUrl;
    },
    redirectUrl: options.redirectUrl,
    clientMetadata: createClientMetadata(options.redirectUrl),
    state: () => options.state,
    storedState: () => options.state,
    clientInformation: () => credentials.clientInformation,
    saveClientInformation: (clientInformation) => {
      credentials.clientInformation = clientInformation;
    },
    tokens: () => credentials.tokens,
    saveTokens: (tokens) => {
      credentials.tokens = tokens;
    },
    codeVerifier: () => codeVerifier,
    saveCodeVerifier: (verifier) => {
      // A second challenge while the first is open must not replace what its code belongs to.
      if (!authorizationUrl) codeVerifier = verifier;
    },
    redirectToAuthorization: (url) => {
      authorizationUrl ??= url;
    },
  };
}

export interface StoredProvider extends OAuthClientProvider {
  /** Whether the server turned the stored access token down during this connection. */
  readonly wasChallenged: boolean;
}

/**
 * For connections made while chatting: refreshes stored tokens, and never registers a client or
 * opens a browser. When a refresh isn't enough, the connection fails and the user signs in again.
 */
export function createStoredProvider(serverId: string): StoredProvider {
  // Only used to start a sign-in, which this provider refuses to do.
  const redirectUrl = "http://127.0.0.1/callback";
  const refuse = () => {
    throw new Error("The sign-in couldn't be renewed.");
  };
  let wasChallenged = false;

  return {
    get wasChallenged() {
      return wasChallenged;
    },
    redirectUrl,
    clientMetadata: createClientMetadata(redirectUrl),
    clientInformation: async () => {
      wasChallenged = true;
      return (await readMcpCredentials(serverId)).clientInformation;
    },
    tokens: async () => (await readMcpCredentials(serverId)).tokens,
    saveTokens: (tokens) => updateMcpCredentials(serverId, (current) => ({ ...current, tokens })),
    invalidateCredentials: (scope, context) => {
      if (scope !== "tokens") return;
      return updateMcpCredentials(serverId, (current) => {
        // Another chat may have refreshed them already; those are still good.
        const isSame =
          !context ||
          (current.tokens?.access_token === context.tokens.access_token &&
            current.tokens?.refresh_token === context.tokens.refresh_token);
        return isSame ? { ...current, tokens: undefined } : current;
      });
    },
    saveClientInformation: refuse,
    codeVerifier: refuse,
    saveCodeVerifier: refuse,
    redirectToAuthorization: refuse,
  };
}
