import { createFileRoute } from "@tanstack/react-router";

import { knownReleases, readReleases } from "#/lib/releases";

const LIST = "https://api.github.com/repos/50BytesOfJohn/hanoki/releases?per_page=8";

/** The newest releases. The site asks GitHub, so that opening a page here doesn't tell GitHub who
 *  is visiting, and one answer is shared by everybody for ten minutes. */
export const Route = createFileRoute("/api/releases")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const response = await fetch(LIST, {
            headers: { Accept: "application/vnd.github+json", "User-Agent": "hanoki-web" },
            signal: AbortSignal.timeout(4000),
            // Cloudflare keeps the answer at the edge.
            cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 600, "400-599": 0 } },
          } as RequestInit);
          if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
          const releases = readReleases(await response.json());
          if (!releases.length) throw new Error("No releases with files");
          return Response.json(releases, {
            headers: { "Cache-Control": "public, max-age=600", "X-Robots-Tag": "noindex" },
          });
        } catch (error) {
          console.error("Could not list releases", error);
          return Response.json(knownReleases, {
            headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
          });
        }
      },
    },
  },
});
