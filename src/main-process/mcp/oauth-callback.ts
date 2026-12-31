import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export interface OAuthCallback {
  redirectUrl: string;
  state: string;
  /** Resolves when the browser comes back; rejects when the user said no, or on `signal`. */
  waitForCode: (signal: AbortSignal) => Promise<{ code: string; issuer: string | undefined }>;
  close: () => void;
}

/**
 * Receives the browser after a sign-in, on a port of this computer that is open only meanwhile
 * (RFC 8252, section 7.3). Requests without this sign-in's state are ignored.
 */
export async function openOAuthCallback(): Promise<OAuthCallback> {
  const state = randomBytes(32).toString("base64url");
  let resolveCode: (result: { code: string; issuer: string | undefined }) => void;
  let rejectCode: (reason: unknown) => void;
  const result = new Promise<{ code: string; issuer: string | undefined }>((resolve, reject) => {
    resolveCode = resolve;
    rejectCode = reject;
  });
  // The browser can come back before anyone waits.
  result.catch(() => {});

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const reply = (status: number, title: string, text: string) => {
      response.writeHead(status, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        Connection: "close",
      });
      response.end(renderPage(title, text));
    };

    if (request.method !== "GET" || url.pathname !== "/callback") {
      reply(404, "Nothing here", "You can close this tab.");
      return;
    }
    if (url.searchParams.get("state") !== state) {
      reply(400, "This sign-in is out of date", "Go back to Hanoki and start again.");
      return;
    }
    const code = url.searchParams.get("code");
    if (!code) {
      reply(400, "You're not signed in", "Go back to Hanoki to try again.");
      const isDenied = url.searchParams.get("error") === "access_denied";
      rejectCode(
        new Error(
          isDenied
            ? "Access wasn't allowed in the browser."
            : (url.searchParams.get("error_description")?.slice(0, 300) ??
                "The server's sign-in page reported a problem."),
        ),
      );
      return;
    }
    reply(200, "Go back to Hanoki", "It finishes signing in there. You can close this tab.");
    resolveCode({ code, issuer: url.searchParams.get("iss") ?? undefined });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  return {
    redirectUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/callback`,
    state,
    waitForCode: (signal) => {
      if (signal.aborted) return Promise.reject(signal.reason);
      const onAbort = () => rejectCode(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      return result.finally(() => signal.removeEventListener("abort", onAbort));
    },
    close: () => {
      server.close();
    },
  };
}

/** Both arguments are the app's own words, never anything from the request. */
function renderPage(title: string, text: string): string {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${title}</title>
<style>
:root { color-scheme: light dark; font: 15px/1.5 system-ui, sans-serif; }
body { display: grid; place-content: center; min-height: 100vh; margin: 0; text-align: center; }
h1 { font-size: 20px; margin: 0; }
p { margin: 6px 0 0; }
</style>
<h1>${title}</h1>
<p>${text}</p>
</html>`;
}
