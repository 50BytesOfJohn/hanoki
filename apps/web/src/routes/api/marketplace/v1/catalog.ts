import { createFileRoute } from "@tanstack/react-router";

import { catalog } from "#/lib/marketplace/catalog";

/** Everything in the marketplace, in one answer. The app filters and searches its own copy. */
export const Route = createFileRoute("/api/marketplace/v1/catalog")({
  server: {
    handlers: {
      GET: () =>
        Response.json(catalog, {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=3600",
            "X-Robots-Tag": "noindex",
          },
        }),
    },
  },
});
