import { Extension, type Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface Match {
  from: number;
  to: number;
}

interface FindState {
  query: string;
  matches: readonly Match[];
  /** The match shown now, or -1 without any. */
  current: number;
  decorations: DecorationSet;
}

type FindMeta = { query: string } | { step: 1 | -1 };

const NOTHING: FindState = {
  query: "",
  matches: [],
  current: -1,
  decorations: DecorationSet.empty,
};
const findKey = new PluginKey<FindState>("noteFind");

// Letters that Unicode doesn't take apart into a letter and its mark.
const PLAIN_LETTERS: Record<string, string> = { ł: "l", ø: "o", đ: "d" };

/** Text without case and accents, and where each of its characters was. */
function fold(text: string): { text: string; starts: number[] } {
  let folded = "";
  const starts: number[] = [];
  let index = 0;
  for (const char of text) {
    const plain = /\s/.test(char)
      ? " "
      : char
          .normalize("NFD")
          .replace(/\p{M}/gu, "")
          .toLowerCase()
          .replace(/\p{M}/gu, "")
          .replace(/[łøđ]/g, (letter) => PLAIN_LETTERS[letter]!);
    for (let unit = 0; unit < plain.length; unit += 1) starts.push(index);
    folded += plain;
    index += char.length;
  }
  starts.push(text.length);
  return { text: folded, starts };
}

/** Where `query` is in `text`, whatever the case and accents: “zolw” finds “Żółw”. */
export function findInText(text: string, query: string): Match[] {
  const needle = fold(query).text;
  if (!needle) return [];
  const { text: folded, starts } = fold(text);
  const matches: Match[] = [];
  let index = folded.indexOf(needle);
  while (index !== -1) {
    matches.push({ from: starts[index]!, to: starts[index + needle.length]! });
    index = folded.indexOf(needle, index + needle.length);
  }
  return matches;
}

/** The words a reader sees on something that isn't text. */
function getShownWords(node: ProseMirrorNode): string {
  if (node.type.name === "wikilink") {
    return String(node.attrs["alias"] || node.attrs["targetText"]);
  }
  if (node.type.name === "noteFile") return String(node.attrs["name"] ?? "");
  return node.type.name === "image" ? String(node.attrs["title"] ?? "") : "";
}

export function findInNote(doc: ProseMirrorNode, query: string): Match[] {
  if (!query) return [];
  const matches: Match[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) {
      if (node.isLeaf && findInText(getShownWords(node), query).length > 0) {
        matches.push({ from: pos, to: pos + node.nodeSize });
      }
      return true;
    }
    // A match may run through bold and links, but not through a picture or a note link.
    const start = pos + 1;
    const text = node.textBetween(0, node.content.size, "", (leaf) =>
      leaf.type.name === "hardBreak" ? "\n" : "\ufffc",
    );
    for (const { from, to } of findInText(text, query)) {
      matches.push({ from: start + from, to: start + to });
    }
    node.forEach((child, offset) => {
      if (child.isText || findInText(getShownWords(child), query).length === 0) return;
      matches.push({ from: start + offset, to: start + offset + child.nodeSize });
    });
    return false;
  });
  return matches.sort((left, right) => left.from - right.from);
}

function createState(
  doc: ProseMirrorNode,
  query: string,
  matches: readonly Match[],
  current: number,
): FindState {
  const decorations = matches.map(({ from, to }, index) => {
    const attributes = {
      class: index === current ? "hk-prose-found hk-prose-found-current" : "hk-prose-found",
    };
    const node = doc.nodeAt(from);
    return node && !node.isText && node.nodeSize === to - from && node.type.name !== "hardBreak"
      ? Decoration.node(from, to, attributes)
      : Decoration.inline(from, to, attributes);
  });
  return { query, matches, current, decorations: DecorationSet.create(doc, decorations) };
}

/** The first match from `position` on, or the first of all. */
function findFrom(matches: readonly Match[], position: number): number {
  if (matches.length === 0) return -1;
  return Math.max(
    0,
    matches.findIndex((match) => match.to > position),
  );
}

export const NoteFind = Extension.create({
  name: "noteFind",
  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key: findKey,
        state: {
          init: () => NOTHING,
          apply(tr, previous) {
            const meta = tr.getMeta(findKey) as FindMeta | undefined;
            if (meta && "query" in meta) {
              if (!meta.query) return NOTHING;
              const matches = findInNote(tr.doc, meta.query);
              // Typing more of a word stays at the match it began with.
              const position = previous.matches[previous.current]?.from ?? tr.selection.from;
              return createState(tr.doc, meta.query, matches, findFrom(matches, position));
            }
            const { query, matches, current } = previous;
            if (!query) return previous;
            if (tr.docChanged) {
              const next = findInNote(tr.doc, query);
              const position = tr.mapping.map(matches[current]?.from ?? tr.selection.from);
              return createState(tr.doc, query, next, findFrom(next, position));
            }
            if (!meta || !("step" in meta) || matches.length === 0) return previous;
            const next = (current + meta.step + matches.length) % matches.length;
            return createState(tr.doc, query, matches, next);
          },
        },
        props: { decorations: (state) => findKey.getState(state)?.decorations },
      }),
    ];
  },
});

export function getFindState(state: EditorState): FindState {
  return findKey.getState(state) ?? NOTHING;
}

/** Marks every match and shows one of them. An empty query takes the marks away. */
export function setFindQuery(editor: Editor, query: string): void {
  dispatchFind(editor, { query });
}

export function stepFind(editor: Editor, step: 1 | -1): void {
  dispatchFind(editor, { step });
}

function dispatchFind(editor: Editor, meta: FindMeta): void {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(findKey, meta));
  editor.view.dom
    .querySelector(".hk-prose-found-current")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
