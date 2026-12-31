import { expect, it } from "vitest";
import { plugins } from "../../../apps/web/src/lib/marketplace/plugins";
import { categories } from "../../../apps/web/src/lib/marketplace/schema";
import { parseMarketplaceCatalog } from "./catalog";

const component = {
  type: "mcp",
  id: "notes",
  transport: "streamable-http",
  url: "https://mcp.example.com/mcp",
  auth: { type: "oauth" },
};
const plugin = {
  id: "notes",
  name: "Notes",
  description: "Finds notes.",
  author: { name: "Example", url: "https://example.com" },
  categories: ["writing"],
  icon: "https://hanoki.app/marketplace/notes/icon.webp",
  links: { website: "https://example.com" },
  components: [component],
};
const parse = (...plugins: unknown[]) =>
  parseMarketplaceCatalog({ version: 1, categories: [], plugins })?.plugins;

it("reads every plugin the site publishes", () => {
  const catalog = parseMarketplaceCatalog({
    version: 1,
    categories,
    plugins: plugins.map((entry) => ({ ...entry, icon: `https://hanoki.app${entry.icon}` })),
  });
  expect(catalog?.plugins.map(({ id }) => id)).toEqual(plugins.map(({ id }) => id));
  expect(catalog?.plugins.every(({ icon }) => icon)).toBe(true);
  expect(catalog?.categories).toEqual(categories);
});

it("skips components it doesn't know, and plugins left with none", () => {
  const unknown = [
    { ...component, type: "skill" },
    { ...component, transport: "stdio" },
    { ...component, auth: { type: "manual-client" } },
  ];
  expect(parse({ ...plugin, components: [...unknown, component] })?.[0]?.components).toEqual([
    { type: "mcp", id: "notes", url: component.url },
  ]);
  expect(parse({ ...plugin, components: unknown }, null, "notes")).toEqual([]);
});

it("keeps one plugin per id", () => {
  expect(parse(plugin, { ...plugin, name: "Copy" })?.map(({ name }) => name)).toEqual(["Notes"]);
});

it("leaves out unsafe links, servers and other companies' pictures", () => {
  const [parsed] = parse({
    ...plugin,
    icon: "https://tracker.example.com/icon.webp",
    links: { website: "javascript:alert(1)", docs: "http://example.com" },
  })!;
  expect(parsed?.icon).toBeUndefined();
  expect(parsed?.links).toEqual({ website: undefined, docs: undefined, repository: undefined });
  expect(
    parse({ ...plugin, components: [{ ...component, url: "http://localhost:3000/mcp" }] }),
  ).toEqual([]);
});

it("refuses what isn't a version 1 catalog", () => {
  for (const input of [null, "<html>", {}, { version: 2, plugins: [] }, { version: 1 }]) {
    expect(parseMarketplaceCatalog(input)).toBeNull();
  }
});
