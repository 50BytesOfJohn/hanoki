import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createMarketplaceService } from "./marketplace-service";

const HOUR = 60 * 60_000;
const published = {
  version: 1,
  categories: [{ id: "notes", name: "Notes" }],
  plugins: [
    {
      id: "field-notes",
      name: "Field Notes",
      description: "Finds notes.",
      author: { name: "Example" },
      categories: ["notes"],
      icon: "https://hanoki.app/icon.webp",
      links: { website: "https://example.com" },
      components: [
        {
          type: "mcp",
          id: "server",
          transport: "streamable-http",
          url: "https://mcp.example.com/mcp",
          auth: { type: "oauth" },
        },
      ],
    },
  ],
};

const download = vi.fn<() => Promise<Response>>();
const addServer = vi.fn();
let directory: string;
let service: ReturnType<typeof createMarketplaceService>;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "hanoki-marketplace-"));
  vi.stubEnv("HANOKI_USER_DATA_DIR", directory);
  vi.stubGlobal("fetch", download);
  vi.useFakeTimers({ toFake: ["Date"], now: 100 * HOUR });
  download.mockReset().mockImplementation(async () => Response.json(published));
  addServer.mockReset();
  service = createMarketplaceService({ addServer });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

it("downloads once an hour, and keeps the copy between runs", async () => {
  expect(await service.getSavedCatalog()).toBeNull();
  const [first] = await Promise.all([service.getCatalog(), service.getCatalog()]);
  expect(first).toMatchObject({ savedAt: 100 * HOUR, plugins: [{ id: "field-notes" }] });
  expect(download).toHaveBeenCalledTimes(1);

  const restarted = createMarketplaceService({ addServer });
  expect(await restarted.getCatalog()).toEqual(first);
  expect(download).toHaveBeenCalledTimes(1);

  vi.setSystemTime(101 * HOUR);
  expect(await restarted.getCatalog()).toMatchObject({ savedAt: 101 * HOUR });
  expect(download).toHaveBeenCalledTimes(2);
});

it("keeps the old copy when the download fails or isn't a catalog", async () => {
  const saved = await service.getCatalog();
  vi.setSystemTime(200 * HOUR);
  const failures: Array<() => Promise<Response>> = [
    async () => Promise.reject(new TypeError("fetch failed")),
    async () => new Response("Down", { status: 503 }),
    async () => new Response("<html>Sign in to Wi-Fi</html>"),
    async () => Response.json({ version: 2 }),
  ];
  for (const failure of failures) {
    download.mockImplementationOnce(failure);
    await expect(service.getCatalog()).rejects.toThrow(/marketplace/);
    expect(await service.getSavedCatalog()).toEqual(saved);
  }
});

it("downloads again when the saved copy is broken", async () => {
  await service.getCatalog();
  writeFileSync(join(directory, "marketplace", "catalog.json"), "{");
  expect(await service.getSavedCatalog()).toBeNull();
  await service.getCatalog();
  expect(download).toHaveBeenCalledTimes(2);
});

it("adds a server from the catalog, not from what the window says", async () => {
  await service.addServer({ pluginId: "field-notes", componentId: "server" });
  expect(addServer).toHaveBeenCalledWith("https://mcp.example.com/mcp", {
    name: "Field Notes",
    marketplace: { pluginId: "field-notes", componentId: "server" },
  });
  await expect(service.addServer({ pluginId: "gone", componentId: "server" })).rejects.toThrow(
    "no longer in the marketplace",
  );
  expect(addServer).toHaveBeenCalledTimes(1);
});
