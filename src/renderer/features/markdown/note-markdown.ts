import type { Editor, JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, type Node as ProseMirrorNode, type Schema } from "@tiptap/pm/model";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { MARKDOWN_SOURCE_NODE } from "./markdown-source-block";

/**
 * Tiptap's Markdown package rewrites what it saves and drops syntax it has no node for. So a note
 * is loaded one top-level block at a time: each block remembers the text it came from, and saving
 * writes that text back unless the block was edited. A block Tiptap can't reproduce is shown as its
 * Markdown source instead.
 */
interface SourceBlock {
  /** Every editor node made from this block; its text stands only while they are all still there. */
  nodes: readonly ProseMirrorNode[];
  source: string;
  /** Blank lines shown as empty paragraphs. They separate their neighbours themselves. */
  isGap: boolean;
  /** The block that followed in the source, and what was written between the two. */
  next: SourceBlock | null;
  separator: string;
}

interface NoteSource {
  blocks: WeakMap<ProseMirrorNode, SourceBlock>;
  lead: string;
  tail: string;
  newline: string;
}

interface ParsedBlock {
  content: JSONContent[];
  source: string;
  isGap: boolean;
  separator: string;
}

interface ParsedNote {
  blocks: ParsedBlock[];
  lead: string;
  tail: string;
}

/** Left out when comparing two syntax trees: where things are, and how loosely a list is spaced. */
const IGNORED_TREE_KEYS = new Set(["position", "spread", "data"]);

type MarkdownTree = ReturnType<typeof markdownParser.parse>["children"][number];

const noteSources = new WeakMap<Editor, NoteSource>();
const markdownParser = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter);

/** Replaces the note in the editor, without an update event or an undo step. */
export function setNoteMarkdown(editor: Editor, markdown: string): void {
  const note = parseNote(getManager(editor), markdown);
  const { schema } = editor;
  const blocks = note.blocks.map((block) => createSourceBlock(schema, block));
  for (const [index, block] of blocks.entries()) block.next = blocks[index + 1] ?? null;

  const nodes = blocks.flatMap((block) => [...block.nodes]);
  const content = nodes.length > 0 ? nodes : [schema.nodes.paragraph!.create()];
  const { state, view } = editor;
  view.dispatch(
    state.tr
      .replaceWith(0, state.doc.content.size, Fragment.from(content))
      .setMeta("preventUpdate", true)
      .setMeta("addToHistory", false),
  );

  const byNode: NoteSource["blocks"] = new WeakMap();
  rememberBlocks(byNode, blocks, editor.state.doc, 0);
  noteSources.set(editor, {
    blocks: byNode,
    lead: note.lead,
    tail: note.tail,
    newline: markdown.includes("\r\n") ? "\r\n" : "\n",
  });
}

/**
 * Changes the note as one edit of its own, which undo takes back whole. Blocks that stay the same
 * at the start and the end aren't touched, so the cursor and pictures there stay put.
 */
export function editNoteMarkdown(editor: Editor, markdown: string): void {
  const source = noteSources.get(editor);
  const newline = source?.newline ?? "\n";
  const text = markdown.trim().replace(/\r?\n/g, newline);
  const { schema, state, view } = editor;
  const blocks = parseNote(getManager(editor), text).blocks.map((block) =>
    createSourceBlock(schema, block),
  );
  for (const [index, block] of blocks.entries()) block.next = blocks[index + 1] ?? null;

  const current = readCurrentBlocks(editor, newline);
  const isSame = (index: number, blockIndex: number) => {
    const before = current[index]!;
    const after = blocks[blockIndex]!;
    return (
      before.source === after.source &&
      before.separator === after.separator &&
      before.nodes.length === after.nodes.length &&
      before.nodes.every((node, offset) => node.eq(after.nodes[offset]!))
    );
  };
  const shared = Math.min(current.length, blocks.length);
  let start = 0;
  while (start < shared && isSame(start, start)) start += 1;
  let end = 0;
  while (end < shared - start && isSame(current.length - 1 - end, blocks.length - 1 - end)) {
    end += 1;
  }

  const keptNodes = current.slice(0, start).flatMap((block) => block.nodes);
  const oldNodes = current.slice(start, current.length - end).flatMap((block) => block.nodes);
  const changed = blocks.slice(start, blocks.length - end);
  const from = sizeOf(keptNodes);
  const tr = state.tr.replaceWith(
    from,
    from + sizeOf(oldNodes),
    changed.flatMap((block) => [...block.nodes]),
  );
  // Before the update event, which reads the note. The old blocks stay known, for undo.
  if (source) rememberBlocks(source.blocks, changed, tr.doc, keptNodes.length);
  view.dispatch(closeHistory(tr));
}

interface CurrentBlock {
  nodes: readonly ProseMirrorNode[];
  source: string;
  separator: string;
}

/** The note as it stands in the editor, without the empty lines kept at its end. */
function readCurrentBlocks(editor: Editor, newline: string): CurrentBlock[] {
  const manager = getManager(editor);
  const known = noteSources.get(editor);
  const { doc } = editor.state;
  let count = doc.childCount;
  while (count > 0 && isEmptyParagraph(doc.child(count - 1))) count -= 1;

  const found: { nodes: readonly ProseMirrorNode[]; source: string; block: SourceBlock | null }[] =
    [];
  for (let index = 0; index < count;) {
    const node = doc.child(index);
    const block = getIntactBlock(known, doc, index);
    const nodes = block?.nodes ?? [node];
    const source =
      block?.source ??
      manager
        .serialize({ type: "doc", content: [node.toJSON() as JSONContent] })
        .replaceAll("\n", newline);
    found.push({ nodes, source, block });
    index += nodes.length;
  }
  return found.map(({ nodes, source, block }, index) => {
    const next = found[index + 1];
    return { nodes, source, separator: next ? separatorBetween(block, next.block, newline) : "" };
  });
}

function isEmptyParagraph(node: ProseMirrorNode): boolean {
  return node.type.name === "paragraph" && node.content.size === 0;
}

function sizeOf(nodes: readonly ProseMirrorNode[]): number {
  return nodes.reduce((size, node) => size + node.nodeSize, 0);
}

/** Looked up by node object, which ProseMirror keeps for every node an edit doesn't touch. */
function rememberBlocks(
  byNode: NoteSource["blocks"],
  blocks: readonly SourceBlock[],
  doc: ProseMirrorNode,
  firstChild: number,
): void {
  let index = firstChild;
  for (const block of blocks) {
    const loaded = block.nodes.map((_node, offset) => doc.maybeChild(index + offset));
    index += block.nodes.length;
    if (!loaded.every((node, offset) => node?.eq(block.nodes[offset]!))) continue;
    block.nodes = loaded as ProseMirrorNode[];
    for (const node of block.nodes) byNode.set(node, block);
  }
}

/** The block that starts at this child, if all of it is still there. */
function getIntactBlock(
  source: NoteSource | undefined,
  doc: ProseMirrorNode,
  index: number,
): SourceBlock | null {
  const block = source?.blocks.get(doc.child(index));
  return block?.nodes.every((member, offset) => doc.maybeChild(index + offset) === member)
    ? block
    : null;
}

export function getNoteMarkdown(editor: Editor): string {
  const manager = getManager(editor);
  const source = noteSources.get(editor);
  const { doc } = editor.state;
  const newline = source?.newline ?? "\n";
  const pieces: { text: string; block: SourceBlock | null }[] = [];
  let edited: ProseMirrorNode[] = [];

  const finishEdited = () => {
    if (edited.length === 0) return;
    const content = edited.map((node) => node.toJSON() as JSONContent);
    const text = manager.serialize({ type: "doc", content }).replaceAll("\n", newline);
    pieces.push({ text, block: null });
    edited = [];
  };

  for (let index = 0; index < doc.childCount;) {
    const node = doc.child(index);
    const block = getIntactBlock(source, doc, index);
    if (block) {
      finishEdited();
      pieces.push({ text: block.source, block });
      index += block.nodes.length;
      continue;
    }
    if (node.type.name === MARKDOWN_SOURCE_NODE) {
      finishEdited();
      if (node.textContent.trim()) pieces.push({ text: node.textContent, block: null });
    } else {
      edited.push(node);
    }
    index += 1;
  }
  finishEdited();

  let markdown = "";
  for (const [index, piece] of pieces.entries()) {
    const previous = pieces[index - 1];
    if (previous) markdown += separatorBetween(previous.block, piece.block, newline);
    markdown += piece.text;
  }
  // The empty line the editor keeps at the end is not part of the note.
  markdown = markdown.replace(/(?:\r?\n)+$/, "");
  if (!markdown.trim()) return "";
  return `${source?.lead ?? ""}${markdown}${source?.tail ?? ""}`;
}

function separatorBetween(
  before: SourceBlock | null,
  after: SourceBlock | null,
  newline: string,
): string {
  if (before && after && before.next === after) return before.separator;
  return before?.isGap || after?.isGap ? "" : newline.repeat(2);
}

function createSourceBlock(schema: Schema, block: ParsedBlock): SourceBlock {
  let nodes: ProseMirrorNode[];
  try {
    nodes = block.content.map((content) => {
      const node = schema.nodeFromJSON(content);
      node.check();
      return node;
    });
  } catch {
    // Tiptap can produce content its own schema refuses.
    nodes = [schema.nodeFromJSON(sourceContent(block.source))];
  }
  return {
    nodes,
    source: block.source,
    isGap: block.isGap,
    next: null,
    separator: block.separator,
  };
}

function parseNote(manager: MarkdownManager, markdown: string): ParsedNote {
  const trees = markdownParser.parse(markdown).children;
  // From the start of the line, as a block's own indentation gives its later lines their meaning.
  const ranges = trees.map((tree) => ({
    tree,
    start: markdown.lastIndexOf("\n", (tree.position?.start.offset ?? 0) - 1) + 1,
    end: tree.position?.end.offset ?? markdown.length,
  }));
  const first = ranges[0];
  const last = ranges.at(-1);
  if (!first || !last) return { blocks: [], lead: "", tail: "" };

  const blocks: ParsedBlock[] = [];
  for (const [index, { tree, start, end }] of ranges.entries()) {
    const source = markdown.slice(start, end);
    const next = ranges[index + 1];
    const separator = next ? markdown.slice(end, next.start) : "";
    const emptyParagraphs = next ? parseBlankLines(manager, separator) : [];
    blocks.push({
      content: parseBlock(manager, source, tree) ?? [sourceContent(source)],
      source,
      isGap: false,
      separator: emptyParagraphs.length > 0 ? "" : separator,
    });
    if (emptyParagraphs.length > 0) {
      blocks.push({ content: emptyParagraphs, source: separator, isGap: true, separator: "" });
    }
  }
  return { blocks, lead: markdown.slice(0, first.start), tail: markdown.slice(last.end) };
}

/** Markdown as editor nodes, for pasting. What rich text can't show stays as its source. */
export function parseMarkdownNodes(editor: Editor, markdown: string): ProseMirrorNode[] {
  const { blocks } = parseNote(getManager(editor), markdown);
  return blocks
    .filter((block) => !block.isGap)
    .flatMap((block) => createSourceBlock(editor.schema, block).nodes);
}

/** Null when the editor would change the block's meaning by saving it. */
function parseBlock(
  manager: MarkdownManager,
  source: string,
  tree: MarkdownTree,
): JSONContent[] | null {
  try {
    const content = manager.parse(source).content ?? [];
    if (content.length === 0) return null;
    const saved = markdownParser.parse(manager.serialize({ type: "doc", content })).children;
    return fingerprint(saved) === fingerprint(normalizeCallouts(source, tree)) ? content : null;
  } catch {
    return null;
  }
}

/** A callout may have an empty line under its title, which saving leaves out. */
function normalizeCallouts(source: string, tree: MarkdownTree): MarkdownTree[] {
  const compact = source.replace(
    /^([ \t]*>[ \t]?\[![\w-]+\][^\n]*)(?:\n[ \t]*>[ \t]*)+(?=\n[ \t]*>)/gm,
    "$1",
  );
  return compact === source ? [tree] : markdownParser.parse(compact).children;
}

function parseBlankLines(manager: MarkdownManager, separator: string): JSONContent[] {
  if (separator.split("\n").length <= 3) return [];
  return (manager.parse(`a${separator}b`).content ?? []).slice(1, -1);
}

function fingerprint(tree: MarkdownTree[]): string {
  return JSON.stringify(tree, (key, value: unknown) =>
    IGNORED_TREE_KEYS.has(key) ? undefined : value,
  );
}

function sourceContent(source: string): JSONContent {
  return { type: MARKDOWN_SOURCE_NODE, content: [{ type: "text", text: source }] };
}

function getManager(editor: Editor): MarkdownManager {
  if (!editor.markdown) throw new Error("The note editor needs the Markdown extension.");
  return editor.markdown;
}
