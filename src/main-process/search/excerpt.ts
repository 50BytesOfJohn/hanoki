import { foldForSearch } from "@shared/search/fold";

/** Splits as the index's tokenizer does: a word is a run of letters and digits. */
const WORD = /[\p{L}\p{N}\p{M}]+/gu;
/** Markdown that reads as noise in one line of plain text. */
const MARKDOWN_MARKS = /\*+(?=\S)|(?<=\S)\*+|__|`+|^\s*(?:#{1,6}|>|[-*+])\s+/gm;
const LENGTH = 150;
/** Kept short, so the match stays in view where the row cuts the line. */
const LEAD = 28;

export interface Excerpt {
  text: string;
  /** Where the words searched for are in `text`, in order and apart. */
  ranges: [start: number, end: number][];
}

/** The words of a query, folded as the index is. */
export function getSearchTerms(query: string): string[] {
  return [...new Set(foldForSearch(query).match(WORD) ?? [])];
}

/** One line from `text`, around the place where most of the terms are close together. */
export function createExcerpt(text: string, terms: readonly string[]): Excerpt {
  const line = text.replace(MARKDOWN_MARKS, "").replace(/\s+/g, " ").trim();
  const hits: { start: number; end: number; term: string }[] = [];
  for (const { 0: word, index } of line.matchAll(WORD)) {
    const folded = foldForSearch(word);
    // The longest, so "gardening" marks all of itself when "gar" is searched for too.
    const term = terms
      .filter((candidate) => folded.startsWith(candidate))
      .reduce(
        (longest, candidate) => (candidate.length > longest.length ? candidate : longest),
        "",
      );
    if (term) hits.push({ start: index, end: index + getFoldedPrefixLength(word, term), term });
  }

  let first = hits[0];
  let mostTerms = 0;
  let last = 0;
  for (const [position, hit] of hits.entries()) {
    while (last < hits.length && hits[last]!.end <= hit.start + LENGTH - LEAD) last += 1;
    const found = new Set(hits.slice(position, last).map(({ term }) => term)).size;
    if (found > mostTerms) {
      first = hit;
      mostTerms = found;
    }
    if (mostTerms === terms.length) break;
  }

  let start = Math.max(0, (first?.start ?? 0) - LEAD);
  if (start > 0) {
    const space = line.indexOf(" ", start);
    start = space >= 0 && space < (first?.start ?? 0) ? space + 1 : (first?.start ?? 0);
  }
  const end = Math.min(line.length, start + LENGTH);
  const before = start > 0 ? "…" : "";
  return {
    text: `${before}${line.slice(start, end)}${end < line.length ? "…" : ""}`,
    ranges: hits
      .filter((hit) => hit.start >= start && hit.end <= end)
      .map((hit) => [hit.start - start + before.length, hit.end - start + before.length]),
  };
}

/** How much of `word` the folded `term` covers; an accent can be a character of its own. */
function getFoldedPrefixLength(word: string, term: string): number {
  let length = 0;
  let folded = "";
  for (const character of word) {
    const next = folded + foldForSearch(character);
    if (folded.length >= term.length && next !== folded) break;
    folded = next;
    length += character.length;
  }
  return length;
}
