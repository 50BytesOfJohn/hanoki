import { inArray, sql } from "drizzle-orm";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import type { TextSearchItemType, TextSearchMatch } from "@shared/ipc";
import { getMessageDisplayText } from "@shared/tiptap/document";

import { getAppDatabase } from "../db/database";
import { items, messages } from "../db/schema";
import { createExcerpt, getSearchTerms } from "./excerpt";

/** One row an item; more than anyone reads through. */
const MAX_MATCHES = 60;

/**
 * Finds chats and notes by the text in them: every word has to be in the same message or note, as
 * the start of a word. One match an item, its newest, the newest first. Ranking by relevance would
 * score every match on each letter typed, which is several times slower.
 */
export function searchWorkspaceText(
  workspaceId: string,
  query: string,
  type: TextSearchItemType | null,
): TextSearchMatch[] {
  const terms = getSearchTerms(query);
  if (terms.length === 0) return [];

  const db = getAppDatabase();
  const matchQuery = terms.map((term) => `"${term}"*`).join(" ");
  // SQLite gives the other columns of the row that `max` picked.
  const found = db.all<{ itemId: string; messageId: string | null; newest: number }>(sql`
    select t.item_id as itemId, t.message_id as messageId, max(t.id) as newest
    from search_texts_fts
    join search_texts t on t.id = search_texts_fts.rowid
    join items i on i.id = t.item_id
    where search_texts_fts match ${matchQuery}
      and i.workspace_id = ${workspaceId}
      and (${type} is null or i.type = ${type})
    group by t.item_id
    order by newest desc
    limit ${MAX_MATCHES}
  `);
  if (found.length === 0) return [];

  const messageIds = found.flatMap(({ messageId }) => messageId ?? []);
  const noteIds = found.flatMap(({ itemId, messageId }) => (messageId === null ? itemId : []));
  const texts = new Map<string, string>();
  for (const { id, parts } of db
    .select({ id: messages.id, parts: messages.parts })
    .from(messages)
    .where(inArray(messages.id, messageIds))
    .all()) {
    // SAFETY: parts are saved from UI messages; the text reader skips types it doesn't know.
    texts.set(id, getMessageDisplayText({ parts: parts as HanokiUiMessage["parts"] }));
  }
  for (const { id, markdown } of db
    .select({ id: items.id, markdown: sql<string>`json_extract(${items.data}, '$.markdown')` })
    .from(items)
    .where(inArray(items.id, noteIds))
    .all()) {
    texts.set(id, markdown);
  }

  return found.map(({ itemId, messageId }) => {
    const { text, ranges } = createExcerpt(texts.get(messageId ?? itemId) ?? "", terms);
    return { itemId, messageId, excerpt: text, ranges };
  });
}
