import { MarkdownManager } from "@tiptap/markdown";

import { NOTE_EXTENSIONS } from "./note-extensions";
import { Wikilink } from "./wikilink-extension";

export interface NoteCounts {
  lines: number;
  words: number;
}

export interface NoteStats {
  characters: number;
  charactersWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  headings: number;
  listItems: number;
  tasks: number;
  tasksDone: number;
  quotes: number;
  codeBlocks: number;
  tables: number;
  images: number;
  links: number;
  noteLinks: number;
}

// The editor's own Markdown rules, so a note link or a list counts here as it does on the page.
const { instance: markdownParser } = new MarkdownManager({
  extensions: [...NOTE_EXTENSIONS, Wikilink],
});

type Token = ReturnType<typeof markdownParser.lexer>[number];

interface TaskToken {
  checked: boolean;
  tokens: Token[];
  nestedTokens?: Token[];
}

const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
// Scripts written without spaces between words.
const UNSPACED_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });
const sentenceSegmenter = new Intl.Segmenter(undefined, { granularity: "sentence" });

const LINE_FEED = 0x0a;
const SPACE = 0x20;
const NO_BREAK_SPACE = 0xa0;
const LIST_MARKER = /^(?:[-*+>]|\d{1,9}[.)]|\[[ xX]?\]?|\]|\[![\w-]+\][+-]?)$/;
const MAX_LIST_MARKER_LENGTH = 16;

const WORDS_PER_MINUTE = 240;

export function getReadingMinutes(words: number): number {
  return Math.ceil(words / WORDS_PER_MINUTE);
}

/**
 * Lines (blank ones included) and words, straight from the source in one pass, so it can run while
 * someone writes. Words are what stands between spaces and has a letter or digit; list numbers,
 * task boxes and link addresses don't add any.
 */
export function getNoteCounts(markdown: string): NoteCounts {
  const { length } = markdown;
  let lines = 0;
  let words = 0;
  let lineStart = true;
  let index = 0;

  while (index < length) {
    const code = markdown.charCodeAt(index);
    if (code <= SPACE || code === NO_BREAK_SPACE) {
      if (code === LINE_FEED) {
        lines += 1;
        lineStart = true;
      }
      index += 1;
      continue;
    }

    const start = index;
    let hasWord = false;
    let hasNonAscii = false;
    let next = code;
    do {
      if (next > 0x7f) hasNonAscii = true;
      else if (isAsciiLetterOrDigit(next)) hasWord = true;
      index += 1;
      next = index < length ? markdown.charCodeAt(index) : SPACE;
    } while (next > SPACE && next !== NO_BREAK_SPACE);

    // Only what starts a line can be a list number or task box; both keep the line's start open.
    if (lineStart && index - start <= MAX_LIST_MARKER_LENGTH) {
      if (LIST_MARKER.test(markdown.slice(start, index))) continue;
    }
    lineStart = false;

    if (hasNonAscii) words += countNonAsciiWords(markdown.slice(start, index), hasWord);
    else if (hasWord) words += 1;
  }

  if (length > 0 && markdown.charCodeAt(length - 1) !== LINE_FEED) lines += 1;
  return { lines, words };
}

function isAsciiLetterOrDigit(code: number): boolean {
  return (
    (code >= 0x61 && code <= 0x7a) ||
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x30 && code <= 0x39)
  );
}

function countNonAsciiWords(chunk: string, hasWord: boolean): number {
  if (!UNSPACED_SCRIPT.test(chunk)) return hasWord || HAS_LETTER_OR_DIGIT.test(chunk) ? 1 : 0;
  let words = 0;
  for (const { isWordLike } of wordSegmenter.segment(chunk)) if (isWordLike) words += 1;
  return words;
}

/**
 * Everything that needs the Markdown read properly, so only for when it is looked at. Characters
 * and sentences are of the text a reader sees: no Markdown signs, link addresses or HTML.
 */
export function getNoteStats(markdown: string): NoteStats {
  const stats: NoteStats = {
    characters: 0,
    charactersWithoutSpaces: 0,
    sentences: 0,
    paragraphs: 0,
    headings: 0,
    listItems: 0,
    tasks: 0,
    tasksDone: 0,
    quotes: 0,
    codeBlocks: 0,
    tables: 0,
    images: 0,
    links: 0,
    noteLinks: 0,
  };
  countBlocks(markdownParser.lexer(markdown), stats);
  return stats;
}

function countBlocks(tokens: readonly Token[], stats: NoteStats): void {
  for (const token of tokens) {
    switch (token.type) {
      case "heading":
        stats.headings += 1;
        countText(readInline(token.tokens, stats), stats);
        break;
      case "paragraph": {
        const text = readInline(token.tokens, stats);
        if (text.trim()) stats.paragraphs += 1;
        countProse(text, stats);
        break;
      }
      // A tight list item's own words.
      case "text":
        countProse(token.tokens ? readInline(token.tokens, stats) : String(token.text), stats);
        break;
      case "blockquote":
        stats.quotes += 1;
        countBlocks(token.tokens ?? [], stats);
        break;
      case "callout":
        countText(readInline(token["titleTokens"], stats), stats);
        countBlocks(token.tokens ?? [], stats);
        break;
      case "list":
        for (const item of token.items) {
          stats.listItems += 1;
          if (item.task) stats.tasks += 1;
          if (item.checked) stats.tasksDone += 1;
          countBlocks(item.tokens, stats);
        }
        break;
      // To-dos are read by the editor's own rules, with what is under one kept apart.
      case "taskList":
        for (const item of token["items"] as TaskToken[]) {
          stats.listItems += 1;
          stats.tasks += 1;
          if (item.checked) stats.tasksDone += 1;
          countProse(readInline(item.tokens, stats), stats);
          countBlocks(item.nestedTokens ?? [], stats);
        }
        break;
      case "code":
        stats.codeBlocks += 1;
        countText(token.text, stats);
        break;
      case "table":
        stats.tables += 1;
        for (const cell of [...token.header, ...token.rows.flat()]) {
          countText(readInline(cell.tokens, stats), stats);
        }
        break;
    }
  }
}

/** The words a reader sees in a run of text, counting the links and images on the way. */
function readInline(tokens: readonly Token[] | undefined, stats: NoteStats): string {
  let text = "";
  for (const token of tokens ?? []) {
    switch (token.type) {
      case "image":
        stats.images += 1;
        break;
      case "wikilink":
        stats.noteLinks += 1;
        text += token.alias ?? token.target;
        break;
      case "br":
        text += "\n";
        break;
      case "html":
      case "checkbox":
        break;
      default:
        if (token.type === "link") stats.links += 1;
        if ("tokens" in token && token.tokens) text += readInline(token.tokens, stats);
        else if ("text" in token) text += token.text;
    }
  }
  return text;
}

function countProse(text: string, stats: NoteStats): void {
  countText(text, stats);
  for (const { segment } of sentenceSegmenter.segment(text.replace(/\s+/g, " "))) {
    if (HAS_LETTER_OR_DIGIT.test(segment)) stats.sentences += 1;
  }
}

function countText(text: string, stats: NoteStats): void {
  for (const char of text) {
    if (char === "\n" || char === "\r") continue;
    stats.characters += 1;
    if (char.trim()) stats.charactersWithoutSpaces += 1;
  }
}
