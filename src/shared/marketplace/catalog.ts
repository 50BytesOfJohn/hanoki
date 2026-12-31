import { parseMcpServerUrl } from "../mcp/server-url";

/**
 * The app's reading of the marketplace catalog, whose published shape is in
 * `apps/web/src/lib/marketplace/schema.ts`. It gains fields and types over time, so whatever this
 * version doesn't know is left out instead of failing the whole catalog.
 */
export interface MarketplaceCatalog {
  categories: MarketplaceCategory[];
  /** Most popular first. */
  plugins: MarketplacePlugin[];
}

export interface MarketplaceCategory {
  id: string;
  name: string;
}

export interface MarketplacePlugin {
  /** Never changes, so installs are remembered by it. */
  id: string;
  name: string;
  description: string;
  author: { name: string; url?: string };
  categories: string[];
  icon?: string;
  images: Array<{ src: string; alt: string }>;
  links: { website?: string; docs?: string; repository?: string };
  components: MarketplaceComponent[];
}

/** An MCP server that is signed in to in the browser: the only kind the app can add today. */
export interface MarketplaceComponent {
  type: "mcp";
  /** Unique within its plugin, and as permanent. */
  id: string;
  url: string;
}

/** Which component of which plugin something was added from. */
export interface MarketplaceSource {
  pluginId: string;
  componentId: string;
}

const PICTURE_ORIGIN = "https://hanoki.app";
const ID = /^[a-z0-9][a-z0-9-]*$/;

/** Null when it isn't a version 1 catalog at all, such as a Wi-Fi sign-in page. */
export function parseMarketplaceCatalog(input: unknown): MarketplaceCatalog | null {
  if (!isRecord(input) || input.version !== 1 || !Array.isArray(input.plugins)) return null;

  const plugins = new Map<string, MarketplacePlugin>();
  for (const entry of input.plugins) {
    const plugin = parsePlugin(entry);
    if (plugin && !plugins.has(plugin.id)) plugins.set(plugin.id, plugin);
  }
  return {
    categories: toArray(input.categories).flatMap((category) => {
      if (!isRecord(category)) return [];
      const id = toId(category.id);
      const name = toText(category.name);
      return id && name ? [{ id, name }] : [];
    }),
    plugins: [...plugins.values()],
  };
}

function parsePlugin(input: unknown): MarketplacePlugin | null {
  if (!isRecord(input)) return null;
  const id = toId(input.id);
  const name = toText(input.name);
  const components = toArray(input.components).flatMap((component) => {
    const parsed = parseComponent(component);
    return parsed ? [parsed] : [];
  });
  if (!id || !name || components.length === 0) return null;

  const author = isRecord(input.author) ? input.author : {};
  const links = isRecord(input.links) ? input.links : {};
  return {
    id,
    name,
    description: toText(input.description) ?? "",
    author: { name: toText(author.name) ?? name, url: toWebUrl(author.url) },
    categories: toArray(input.categories).filter((category) => typeof category === "string"),
    icon: toPictureUrl(input.icon),
    images: toArray(input.images).flatMap((image) => {
      if (!isRecord(image)) return [];
      const src = toPictureUrl(image.src);
      return src ? [{ src, alt: toText(image.alt) ?? "" }] : [];
    }),
    links: {
      website: toWebUrl(links.website),
      docs: toWebUrl(links.docs),
      repository: toWebUrl(links.repository),
    },
    components,
  };
}

function parseComponent(input: unknown): MarketplaceComponent | null {
  if (!isRecord(input) || input.type !== "mcp" || input.transport !== "streamable-http")
    return null;
  if (!isRecord(input.auth) || input.auth.type !== "oauth") return null;
  const id = toId(input.id);
  const address = toWebUrl(input.url);
  const url = address ? parseMcpServerUrl(address) : null;
  return id && url?.ok ? { type: "mcp", id, url: url.value } : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function toText(value: unknown): string | undefined {
  return (typeof value === "string" && value.trim()) || undefined;
}

function toId(value: unknown): string | undefined {
  return typeof value === "string" && ID.test(value) ? value : undefined;
}

function toWebUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  return url.protocol === "https:" ? url.href : undefined;
}

/** Only our own pictures, so looking through the marketplace tells no other company. */
function toPictureUrl(value: unknown): string | undefined {
  const url = toWebUrl(value);
  return url && new URL(url).origin === PICTURE_ORIGIN ? url : undefined;
}
