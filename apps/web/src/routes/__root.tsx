import { HeadContent, Link, Scripts, createRootRoute } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";

import appCss from "../styles.css?url";
// The headline face. Importing the file gives us its hashed URL, so it can be preloaded instead
// of being discovered only after the stylesheet parses.
import outfit from "@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2?url";

import { Button } from "#/components/ui/button";
import { Footer, Nav } from "#/components/site-chrome";
import { OG_IMAGE, OG_IMAGE_ALT, SITE_NAME, jsonLd, siteGraph } from "#/lib/seo";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "application-name", content: SITE_NAME },
      { name: "apple-mobile-web-app-title", content: SITE_NAME },
      { name: "color-scheme", content: "dark" },
      { name: "theme-color", content: "#171020" },
      { name: "generator", content: SITE_NAME },
      // shared by every page; per-page heads override title/description/url
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:secure_url", content: OG_IMAGE },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: OG_IMAGE_ALT },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
      { name: "twitter:image:alt", content: OG_IMAGE_ALT },
    ],
    links: [
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: outfit,
        crossOrigin: "anonymous",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.json" },
    ],
    scripts: [jsonLd(siteGraph)],
  }),
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}

/** A real 404 with a real status code beats a soft 404 — Google treats a
 *  200-with-"not found" page as a thin duplicate of the whole site. */
function NotFound() {
  return (
    <div className="flex min-h-screen flex-col text-ink">
      {/* React 19 hoists these into <head>; the 404 status does the real work,
          this just stops a soft-404 from ever being indexed. */}
      <title>Page not found — Hanoki</title>
      <meta name="robots" content="noindex, follow" />
      <Nav />
      <main className="page-wrap flex flex-1 flex-col items-center justify-center py-28 text-center">
        <p className="text-[0.82rem] font-medium text-faint">404</p>
        <h1 className="mt-4 text-balance font-display text-[2.4rem] font-semibold leading-tight tracking-tight sm:text-[3rem]">
          Nothing has grown here yet.
        </h1>
        <p className="mx-auto mt-5 max-w-md text-pretty text-[1.02rem] leading-relaxed text-muted">
          Nothing lives at that address. The pages below are the whole site — it's a small one.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link to="/">Back to the home page</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/download">Download Hanoki</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
