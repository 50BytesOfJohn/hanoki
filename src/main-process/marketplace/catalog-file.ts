import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseMarketplaceCatalog, type MarketplaceCatalog } from "@shared/marketplace/catalog";

import { getUserDataDirectory } from "../system/paths";

export interface SavedCatalog {
  savedAt: number;
  catalog: MarketplaceCatalog;
}

function getCatalogPath(): string {
  return join(getUserDataDirectory(), "marketplace", "catalog.json");
}

/** Null when nothing usable is saved; it is only a copy, so a broken one is downloaded again. */
export async function readCatalogFile(): Promise<SavedCatalog | null> {
  try {
    const file = JSON.parse(await readFile(getCatalogPath(), "utf8")) as {
      savedAt?: unknown;
      published?: unknown;
    } | null;
    const catalog = parseMarketplaceCatalog(file?.published);
    return catalog && typeof file?.savedAt === "number" ? { savedAt: file.savedAt, catalog } : null;
  } catch {
    return null;
  }
}

/** Keeps the catalog as published, so a newer app finds what this one didn't know. */
export async function writeCatalogFile(published: unknown, savedAt: number): Promise<void> {
  const target = getCatalogPath();
  const temporary = `${target}.${randomUUID()}.tmp`;
  await mkdir(dirname(target), { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify({ savedAt, published }));
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
