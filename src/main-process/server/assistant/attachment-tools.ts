import { jsonSchema, tool } from "ai";

import { readAttachmentText } from "../../attachments/store";

const PAGE_CHARS = 20_000;
const MATCH_CONTEXT_CHARS = 400;
const MAX_MATCHES = 10;

interface ReadAttachmentInput {
  id: string;
  offset?: number;
  search?: string;
}

/**
 * Reads on in files that were too long to send whole. `files` is what this conversation has
 * shortened, by id, so a model can't reach files from other chats.
 */
export function createAttachmentTools(files: ReadonlyMap<string, string>) {
  return {
    readAttachment: tool({
      description:
        "Read or search the rest of a long file the user attached. Give an offset to read on from there, or a search phrase to find where the file mentions it.",
      inputSchema: jsonSchema<ReadAttachmentInput>({
        type: "object",
        properties: {
          id: { type: "string", description: "The file's id, as given with its text." },
          offset: {
            type: "integer",
            minimum: 0,
            description: "Character to start reading at. Defaults to 0.",
          },
          search: {
            type: "string",
            description: "A word or phrase to look for, ignoring case, instead of reading.",
          },
        },
        required: ["id"],
        additionalProperties: false,
      }),
      execute: async ({ id, offset, search }) => {
        const name = files.get(id);
        if (name === undefined) throw new Error("That file isn't part of this conversation.");
        const text = await readAttachmentText(id);
        return search?.trim()
          ? { name, length: text.length, ...findMatches(text, search.trim()) }
          : { name, length: text.length, ...readPage(text, offset ?? 0) };
      },
    }),
  };
}

export const ATTACHMENT_TOOL_NAMES = ["readAttachment"] as const;

export function readPage(text: string, offset: number, size = PAGE_CHARS) {
  const start = Math.min(Math.max(0, Math.floor(offset)), text.length);
  const end = Math.min(start + size, text.length);
  return {
    offset: start,
    nextOffset: end < text.length ? end : null,
    text: text.slice(start, end),
  };
}

export function findMatches(text: string, search: string) {
  const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  const matches: { offset: number; text: string }[] = [];
  let total = 0;
  let shownUntil = -1;
  for (const { index } of text.matchAll(pattern)) {
    total += 1;
    // Mentions close together share one excerpt.
    if (index < shownUntil || matches.length === MAX_MATCHES) continue;
    const start = Math.max(0, index - MATCH_CONTEXT_CHARS / 2);
    shownUntil = Math.min(text.length, index + MATCH_CONTEXT_CHARS);
    matches.push({ offset: start, text: text.slice(start, shownUntil) });
  }
  return { mentions: total, matches };
}
