import type { ChatTreeFolderNode, ChatTreeSnapshot, ItemInfo, ItemType } from "@shared/ipc";

import { createSearchIndex, type SearchIndex } from "@/lib/fuzzy-search";

/** One thing search can find: an item of any type, or a folder. */
export interface SearchEntry {
  id: string;
  type: ItemType | "folder";
  title: string;
  /** The names of the folders it is in, outermost first; empty at the top of the library. */
  path: string;
  folderIds: string[];
  updatedAt: number;
}

export type SearchFilter = "all" | SearchEntry["type"];

export const SEARCH_FILTERS: readonly SearchFilter[] = [
  "all",
  "chat",
  "markdown",
  "workflow",
  "terminal",
  "folder",
];

/** What has text to look inside. */
export const TEXT_SEARCH_FILTERS = ["all", "chat", "markdown"] as const satisfies SearchFilter[];

/** Everything in the library, most recently changed first. */
export function getSearchEntries(snapshot: ChatTreeSnapshot): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const walk = (
    folders: ChatTreeFolderNode[],
    items: ItemInfo[],
    path: string,
    folderIds: string[],
  ) => {
    for (const { id, type, title, updatedAt } of items) {
      entries.push({ id, type, title, path, folderIds, updatedAt });
    }
    for (const { id, name, updatedAt, folders: children, items: childItems } of folders) {
      entries.push({ id, type: "folder", title: name, path, folderIds, updatedAt });
      walk(children, childItems, path ? `${path} / ${name}` : name, [...folderIds, id]);
    }
  };
  walk(snapshot.rootFolders, snapshot.rootItems, "", []);
  return entries.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** A folder's name finds what is inside it, below anything with the word in its own name. */
export function createEntryIndex(entries: readonly SearchEntry[]): SearchIndex<SearchEntry> {
  return createSearchIndex(entries, (entry) => [
    { text: entry.title },
    { text: entry.path, weight: 0.3 },
  ]);
}

export interface SearchResults {
  entries: SearchEntry[];
  /** How many each filter would show. */
  counts: Record<SearchFilter, number>;
}

/** Best match first, the most recent on a tie. Without a query: the most recent, without folders. */
export function searchEntries(
  index: SearchIndex<SearchEntry>,
  query: string,
  filter: SearchFilter,
): SearchResults {
  const isSearching = query.trim() !== "";
  // A name matching only some of the words is a last resort: "very long" is not every "… log".
  const matches = index.search(query, { partialMatches: "fallback" });
  const all = isSearching ? matches : matches.filter((entry) => entry.type !== "folder");
  const counts = { all: all.length, chat: 0, markdown: 0, workflow: 0, terminal: 0, folder: 0 };
  for (const entry of matches) counts[entry.type] += 1;
  return {
    entries: filter === "all" ? all : matches.filter((entry) => entry.type === filter),
    counts,
  };
}
