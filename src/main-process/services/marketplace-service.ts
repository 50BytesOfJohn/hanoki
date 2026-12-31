import type { MarketplaceCatalogInfo, McpServerInfo } from "@shared/ipc";
import { parseMarketplaceCatalog, type MarketplaceSource } from "@shared/marketplace/catalog";

import { AppError } from "../ipc/core/errors";
import { readCatalogFile, writeCatalogFile, type SavedCatalog } from "../marketplace/catalog-file";
import type { McpService } from "./mcp-service";

const CATALOG_URL = "https://hanoki.app/api/marketplace/v1/catalog";
const DOWNLOAD_TIMEOUT_MS = 15_000;
/** As long as the site itself lets the catalog be kept. */
const FRESH_MS = 60 * 60_000;

export interface MarketplaceService {
  getSavedCatalog(): Promise<MarketplaceCatalogInfo | null>;
  getCatalog(): Promise<MarketplaceCatalogInfo>;
  addServer(source: MarketplaceSource): Promise<McpServerInfo>;
}

export function createMarketplaceService(mcp: Pick<McpService, "addServer">): MarketplaceService {
  let activeDownload: Promise<SavedCatalog> | null = null;

  async function getCatalog(): Promise<SavedCatalog> {
    const saved = await readCatalogFile();
    const age = saved ? Date.now() - saved.savedAt : Infinity;
    // A negative age is a clock that was set back.
    if (saved && age >= 0 && age < FRESH_MS) return saved;
    activeDownload ??= downloadCatalog().finally(() => {
      activeDownload = null;
    });
    return activeDownload;
  }

  return {
    getSavedCatalog: async () => toCatalogInfo(await readCatalogFile()),
    getCatalog: async () => toCatalogInfo(await getCatalog()),

    async addServer({ pluginId, componentId }) {
      const { catalog } = (await readCatalogFile()) ?? (await getCatalog());
      const plugin = catalog.plugins.find(({ id }) => id === pluginId);
      const component = plugin?.components.find(({ id }) => id === componentId);
      if (!plugin || !component) {
        throw AppError.notFound("This plugin is no longer in the marketplace.");
      }
      return mcp.addServer(component.url, {
        name: plugin.name,
        marketplace: { pluginId, componentId },
      });
    },
  };
}

async function downloadCatalog(): Promise<SavedCatalog> {
  let published: unknown;
  try {
    const response = await fetch(CATALOG_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`The marketplace answered ${response.status}.`);
    published = await response.json();
  } catch (error) {
    throw AppError.internal("Hanoki couldn't reach the marketplace.", { cause: error });
  }

  const catalog = parseMarketplaceCatalog(published);
  if (!catalog) throw AppError.internal("The marketplace sent something Hanoki can't read.");

  const savedAt = Date.now();
  await writeCatalogFile(published, savedAt).catch((error: unknown) => {
    console.warn("[marketplace] The catalog wasn't saved.", error);
  });
  return { savedAt, catalog };
}

function toCatalogInfo(saved: SavedCatalog): MarketplaceCatalogInfo;
function toCatalogInfo(saved: SavedCatalog | null): MarketplaceCatalogInfo | null;
function toCatalogInfo(saved: SavedCatalog | null): MarketplaceCatalogInfo | null {
  return saved && { ...saved.catalog, savedAt: saved.savedAt };
}
