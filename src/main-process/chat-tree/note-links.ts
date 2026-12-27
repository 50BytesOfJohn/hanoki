import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import type { MarkdownTitleOption, NoteBacklink } from "@shared/ipc";
import {
  findWikilinks,
  normalizeWikilinkTitle,
  oldestByItemId,
  rewriteWikilinkTargets,
  wikilinkSnippet,
} from "@shared/markdown/wikilink";

import { getAppDatabase } from "../db/database";
import { folders, items, noteLinks } from "../db/schema";

const BACKLINK_LIMIT = 50;
const NOTE_LINK_INSERT_CHUNK_SIZE = 150;

interface MarkdownTitleRow {
  id: string;
  title: string;
  createdAt: number;
}

export function reindexNoteLinks(itemId: string): void {
  const db = getAppDatabase();
  const item = db.select().from(items).where(eq(items.id, itemId)).get();
  if (!item || item.type !== "markdown") return;

  const titleIndex = buildTitleIndex(loadMarkdownTitles(item.workspaceId));
  const edges = uniqueEdges(readMarkdown(item.data), titleIndex);
  db.transaction((tx) => {
    tx.delete(noteLinks).where(eq(noteLinks.fromItemId, itemId)).run();
    insertNoteLinkRows(
      tx,
      edges.map((edge) => ({
        workspaceId: item.workspaceId,
        fromItemId: itemId,
        toItemId: edge.toItemId,
        targetText: edge.targetText,
        alias: edge.alias,
      })),
    );
  });
}

export function rebuildWorkspaceNoteLinks(workspaceId: string): void {
  const db = getAppDatabase();
  const notes = db
    .select()
    .from(items)
    .where(and(eq(items.workspaceId, workspaceId), eq(items.type, "markdown")))
    .all();
  const titleIndex = buildTitleIndex(
    notes.map((note) => ({
      id: note.id,
      title: note.title,
      createdAt: note.createdAt,
    })),
  );

  db.transaction((tx) => {
    tx.delete(noteLinks).where(eq(noteLinks.workspaceId, workspaceId)).run();
    const rows = notes.flatMap((note) =>
      uniqueEdges(readMarkdown(note.data), titleIndex).map((edge) => ({
        workspaceId,
        fromItemId: note.id,
        toItemId: edge.toItemId,
        targetText: edge.targetText,
        alias: edge.alias,
      })),
    );
    insertNoteLinkRows(tx, rows);
  });
}

/** Rewrites bodies only for edges that already resolved to this item id, then reindexes those notes. */
export function rewriteNoteLinkTargets(
  itemId: string,
  previousTitle: string,
  nextTitle: string,
): string[] {
  if (previousTitle === nextTitle) return [];
  const db = getAppDatabase();
  const inbound = db
    .select({ fromItemId: noteLinks.fromItemId })
    .from(noteLinks)
    .where(eq(noteLinks.toItemId, itemId))
    .all();
  const fromIds = [...new Set(inbound.map((row) => row.fromItemId))];
  if (fromIds.length === 0) return [];

  const sources = db
    .select()
    .from(items)
    .where(and(inArray(items.id, fromIds), eq(items.type, "markdown")))
    .all();
  if (sources.length === 0) return [];

  const workspaceTitleIndexes = new Map<string, Map<string, MarkdownTitleRow>>();
  const getTitleIndex = (workspaceId: string) => {
    let index = workspaceTitleIndexes.get(workspaceId);
    if (!index) {
      index = buildTitleIndex(loadMarkdownTitles(workspaceId));
      workspaceTitleIndexes.set(workspaceId, index);
    }
    return index;
  };

  const rewritten: string[] = [];
  const updatedAt = Date.now();

  db.transaction((tx) => {
    for (const source of sources) {
      const current = readMarkdown(source.data);
      const next = rewriteWikilinkTargets(current, previousTitle, nextTitle);
      if (next === current) continue;
      tx.update(items)
        .set({ data: { ...source.data, markdown: next }, updatedAt })
        .where(eq(items.id, source.id))
        .run();

      const edges = uniqueEdges(next, getTitleIndex(source.workspaceId));
      tx.delete(noteLinks).where(eq(noteLinks.fromItemId, source.id)).run();
      insertNoteLinkRows(
        tx,
        edges.map((edge) => ({
          workspaceId: source.workspaceId,
          fromItemId: source.id,
          toItemId: edge.toItemId,
          targetText: edge.targetText,
          alias: edge.alias,
        })),
      );
      rewritten.push(source.id);
    }
  });

  return rewritten;
}

export function resolveOpenNoteLinks(workspaceId: string): void {
  const db = getAppDatabase();
  const open = db
    .select()
    .from(noteLinks)
    .where(and(eq(noteLinks.workspaceId, workspaceId), isNull(noteLinks.toItemId)))
    .all();
  if (open.length === 0) return;

  const titleIndex = buildTitleIndex(loadMarkdownTitles(workspaceId));
  const resolved = open
    .map((row) => ({ row, toItemId: resolveTitle(titleIndex, row.targetText) }))
    .filter(
      (entry): entry is { row: (typeof open)[number]; toItemId: string } => entry.toItemId !== null,
    );
  if (resolved.length === 0) return;

  db.transaction((tx) => {
    for (const { row, toItemId } of resolved) {
      tx.update(noteLinks)
        .set({ toItemId })
        .where(
          and(
            eq(noteLinks.fromItemId, row.fromItemId),
            eq(noteLinks.targetText, row.targetText),
            eq(noteLinks.alias, row.alias),
          ),
        )
        .run();
    }
  });
}

export function listMarkdownTitleOptions(workspaceId: string): MarkdownTitleOption[] {
  const db = getAppDatabase();
  const notes = db
    .select({
      id: items.id,
      title: items.title,
      folderId: items.folderId,
      createdAt: items.createdAt,
    })
    .from(items)
    .where(and(eq(items.workspaceId, workspaceId), eq(items.type, "markdown")))
    .orderBy(asc(items.title), asc(items.id))
    .all();
  const folderRows = db
    .select({ id: folders.id, parentId: folders.parentId, name: folders.name })
    .from(folders)
    .where(eq(folders.workspaceId, workspaceId))
    .all();
  const folderById = new Map(folderRows.map((folder) => [folder.id, folder]));

  return notes.map((note) => ({
    id: note.id,
    title: note.title,
    folderPath: folderPath(note.folderId, folderById),
    createdAt: note.createdAt,
  }));
}

export function listNoteBacklinks(itemId: string): NoteBacklink[] {
  const db = getAppDatabase();
  const item = db.select().from(items).where(eq(items.id, itemId)).get();
  if (!item || item.type !== "markdown") return [];

  const edges = db
    .select({ fromItemId: noteLinks.fromItemId, targetText: noteLinks.targetText })
    .from(noteLinks)
    .where(and(eq(noteLinks.workspaceId, item.workspaceId), eq(noteLinks.toItemId, itemId)))
    .all();
  const uniqueEdgesByFromId: { fromItemId: string; targetText: string }[] = [];
  const seen = new Set<string>();
  for (const edge of edges) {
    if (seen.has(edge.fromItemId) || uniqueEdgesByFromId.length >= BACKLINK_LIMIT) continue;
    seen.add(edge.fromItemId);
    uniqueEdgesByFromId.push(edge);
  }
  if (uniqueEdgesByFromId.length === 0) return [];

  const sourceRows = db
    .select({ id: items.id, title: items.title, data: items.data })
    .from(items)
    .where(
      and(
        inArray(
          items.id,
          uniqueEdgesByFromId.map((edge) => edge.fromItemId),
        ),
        eq(items.type, "markdown"),
      ),
    )
    .all();
  const sourcesById = new Map(sourceRows.map((source) => [source.id, source] as const));

  const backlinks: NoteBacklink[] = [];
  for (const edge of uniqueEdgesByFromId) {
    const source = sourcesById.get(edge.fromItemId);
    if (!source) continue;
    backlinks.push({
      itemId: source.id,
      title: source.title,
      snippet: wikilinkSnippet(readMarkdown(source.data), edge.targetText),
    });
  }

  backlinks.sort(
    (left, right) =>
      left.title.localeCompare(right.title) || left.itemId.localeCompare(right.itemId),
  );
  return backlinks;
}

function insertNoteLinkRows(
  tx: Parameters<Parameters<ReturnType<typeof getAppDatabase>["transaction"]>[0]>[0],
  rows: readonly {
    workspaceId: string;
    fromItemId: string;
    toItemId: string | null;
    targetText: string;
    alias: string;
  }[],
): void {
  for (let offset = 0; offset < rows.length; offset += NOTE_LINK_INSERT_CHUNK_SIZE) {
    tx.insert(noteLinks)
      .values(rows.slice(offset, offset + NOTE_LINK_INSERT_CHUNK_SIZE))
      .run();
  }
}

function uniqueEdges(markdown: string, titleIndex: ReadonlyMap<string, MarkdownTitleRow>) {
  const edges = new Map<string, { targetText: string; alias: string; toItemId: string | null }>();
  for (const link of findWikilinks(markdown)) {
    const targetText = link.target.trim();
    const alias = link.alias?.trim() ?? "";
    const key = `${targetText}\0${alias}`;
    if (edges.has(key)) continue;
    edges.set(key, {
      targetText,
      alias,
      toItemId: resolveTitle(titleIndex, targetText),
    });
  }
  return [...edges.values()];
}

function buildTitleIndex(titles: readonly MarkdownTitleRow[]): Map<string, MarkdownTitleRow> {
  const byNormalizedTitle = new Map<string, MarkdownTitleRow>();
  for (const row of titles) {
    const key = normalizeWikilinkTitle(row.title);
    if (key.length === 0) continue;
    const existing = byNormalizedTitle.get(key);
    if (!existing) {
      byNormalizedTitle.set(key, row);
      continue;
    }
    const oldest = oldestByItemId([existing, row]);
    if (oldest) {
      byNormalizedTitle.set(key, oldest);
    }
  }
  return byNormalizedTitle;
}

function resolveTitle(
  titleIndex: ReadonlyMap<string, MarkdownTitleRow>,
  target: string,
): string | null {
  const key = normalizeWikilinkTitle(target);
  if (key.length === 0) return null;
  return titleIndex.get(key)?.id ?? null;
}

function loadMarkdownTitles(workspaceId: string): MarkdownTitleRow[] {
  return getAppDatabase()
    .select({ id: items.id, title: items.title, createdAt: items.createdAt })
    .from(items)
    .where(and(eq(items.workspaceId, workspaceId), eq(items.type, "markdown")))
    .all();
}

function readMarkdown(data: unknown): string {
  if (!data || typeof data !== "object" || !("markdown" in data)) return "";
  const markdown = data.markdown;
  return typeof markdown === "string" ? markdown : "";
}

function folderPath(
  folderId: string | null,
  folderById: ReadonlyMap<string, { parentId: string | null; name: string }>,
): string {
  const names: string[] = [];
  const seen = new Set<string>();
  let current = folderId;
  while (current && !seen.has(current) && names.length < 20) {
    seen.add(current);
    const folder = folderById.get(current);
    if (!folder) break;
    names.push(folder.name);
    current = folder.parentId;
  }
  return names.reverse().join(" / ");
}
