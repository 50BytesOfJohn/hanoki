import { Extension, type Editor } from "@tiptap/core";
import { Fragment, type Node as ProseMirrorNode, type ResolvedPos } from "@tiptap/pm/model";
import {
  NodeSelection,
  Selection,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { liftTarget } from "@tiptap/pm/transform";
import {
  CheckmarkSquare02Icon,
  Heading01Icon,
  Heading02Icon,
  Heading03Icon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  QuoteUpIcon,
  SourceCodeIcon,
  StickyNote02Icon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hanoki/ui/components/icon";

import { TOGGLE_ICON } from "./callout-icons";
import { CALLOUT_NODE, CALLOUT_TITLE_NODE, TOGGLE_KIND, unwrapCallout } from "./callout";

export interface BlockType {
  id: string;
  label: string;
  icon: IconSvgElement;
  /** What to type at the start of a line for the same thing. */
  hint?: string;
  keywords: string;
  isActive: (editor: Editor) => boolean;
}

/** What a block of text can be turned into, in the order every menu shows it. */
export const BLOCK_TYPES: readonly BlockType[] = [
  {
    id: "text",
    label: "Text",
    icon: TextIcon,
    keywords: "paragraph plain normal",
    isActive: (editor) => editor.isActive("paragraph"),
  },
  heading(1, "Heading 1", Heading01Icon, "title h1 big"),
  heading(2, "Heading 2", Heading02Icon, "subtitle h2"),
  heading(3, "Heading 3", Heading03Icon, "h3 small"),
  {
    id: "bulletList",
    label: "Bulleted list",
    icon: LeftToRightListBulletIcon,
    hint: "-",
    keywords: "unordered points ul",
    isActive: (editor) => editor.isActive("bulletList"),
  },
  {
    id: "orderedList",
    label: "Numbered list",
    icon: LeftToRightListNumberIcon,
    hint: "1.",
    keywords: "ordered steps ol",
    isActive: (editor) => editor.isActive("orderedList"),
  },
  {
    id: "taskList",
    label: "To-do list",
    icon: CheckmarkSquare02Icon,
    hint: "[]",
    keywords: "tasks checklist checkbox todo",
    isActive: (editor) => editor.isActive("taskList"),
  },
  {
    id: "toggle",
    label: "Toggle",
    icon: TOGGLE_ICON,
    keywords: "collapse fold hide details accordion",
    isActive: (editor) => editor.isActive(CALLOUT_NODE, { kind: TOGGLE_KIND }),
  },
  {
    id: "quote",
    label: "Quote",
    icon: QuoteUpIcon,
    hint: ">",
    keywords: "blockquote citation",
    isActive: (editor) => editor.isActive("blockquote"),
  },
  {
    id: "callout",
    label: "Callout",
    icon: StickyNote02Icon,
    keywords: "note box aside info tip warning highlight",
    isActive: (editor) => editor.isActive(CALLOUT_NODE),
  },
  {
    id: "code",
    label: "Code",
    icon: SourceCodeIcon,
    hint: "```",
    keywords: "snippet pre programming",
    isActive: (editor) => editor.isActive("codeBlock"),
  },
];

function heading(level: number, label: string, icon: IconSvgElement, keywords: string): BlockType {
  return {
    id: `heading${level}`,
    label,
    icon,
    hint: "#".repeat(level),
    keywords,
    isActive: (editor) => editor.isActive("heading", { level }),
  };
}

export function getActiveBlockType(editor: Editor): BlockType {
  // The innermost thing with a name of its own: a list in a callout is a list.
  const order = [
    "code",
    "heading1",
    "heading2",
    "heading3",
    "taskList",
    "orderedList",
    "bulletList",
    "quote",
    "toggle",
    "callout",
  ];
  const id = order.find((entry) => BLOCK_TYPES.find((type) => type.id === entry)!.isActive(editor));
  return BLOCK_TYPES.find((type) => type.id === id) ?? BLOCK_TYPES[0]!;
}

/** Turns the selected blocks into another kind and keeps their words. */
export function turnInto(editor: Editor, id: string): boolean {
  const { $from } = editor.state.selection;
  const active = getActiveBlockType(editor).id;
  // Plain words in a callout, or its title: it is the callout itself that changes.
  const isOwnText =
    ["callout", "toggle"].includes(active) && ["text", "callout", "toggle"].includes(id);
  if ($from.parent.type.name === CALLOUT_TITLE_NODE || isOwnText) {
    if (id === "text") return unwrapCallout(editor.state, editor.view.dispatch);
    return setCalloutKind(editor, id);
  }
  if (active === id && id !== "text") return editor.commands.focus();

  const chain = editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      liftToPlainText(tr, state);
      return true;
    });
  switch (id) {
    case "text":
      return chain.run();
    case "heading1":
    case "heading2":
    case "heading3":
      return chain.setHeading({ level: Number(id.at(-1)) as 1 | 2 | 3 }).run();
    case "bulletList":
      return chain.toggleBulletList().run();
    case "orderedList":
      return chain.toggleOrderedList().run();
    case "taskList":
      return chain.toggleTaskList().run();
    case "quote":
      return chain.setBlockquote().run();
    case "code":
      return chain
        .command(({ tr, state }) => {
          joinAsCode(tr, state);
          return true;
        })
        .run();
    case "toggle":
    case "callout":
      return chain
        .command(({ tr, state }) => {
          wrapInCallout(tr, state, id === "toggle" ? TOGGLE_KIND : "note");
          return true;
        })
        .run();
    default:
      return false;
  }
}

function setCalloutKind(editor: Editor, id: string): boolean {
  if (id !== "toggle" && id !== "callout") return false;
  return editor
    .chain()
    .focus()
    .updateAttributes(CALLOUT_NODE, {
      kind: id === "toggle" ? TOGGLE_KIND : "note",
      fold: id === "toggle" ? "+" : "",
    })
    .run();
}

/** Takes selected blocks out of lists and quotes, but never out of the callout they are in. */
function liftToPlainText(tr: Transaction, state: EditorState): void {
  const { paragraph } = state.schema.nodes;
  for (let guard = 0; guard < 200; guard += 1) {
    const { $from, $to } = tr.selection;
    let lifted = false;
    tr.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (lifted) return false;
      if (!node.isTextblock) return true;
      const $pos = tr.doc.resolve(pos + 1);
      const container = $pos.depth > 1 ? $pos.node(-1).type.name : "";
      if (!["listItem", "taskItem", "blockquote"].includes(container)) return false;
      const range = $pos.blockRange();
      const target = range && liftTarget(range);
      if (range && target !== null && target !== undefined) {
        tr.lift(range, target);
        lifted = true;
      }
      return false;
    });
    if (!lifted) break;
  }
  const { from, to } = tr.selection;
  tr.setBlockType(from, to, paragraph!);
}

/** One code block for all the selected lines, as they were. */
function joinAsCode(tr: Transaction, state: EditorState): void {
  const range = tr.selection.$from.blockRange(tr.selection.$to);
  if (!range) return;
  const lines: string[] = [];
  for (let index = range.startIndex; index < range.endIndex; index += 1) {
    const node = range.parent.child(index);
    lines.push(node.textBetween(0, node.content.size, "\n", "\n"));
  }
  const text = lines.join("\n");
  const code = state.schema.nodes["codeBlock"]!.create(null, text ? state.schema.text(text) : null);
  tr.replaceRangeWith(range.start, range.end, code);
  tr.setSelection(TextSelection.near(tr.doc.resolve(range.start + 1 + text.length)));
}

/** A callout keeps the blocks as its text; a toggle takes the first line as its heading. */
export function wrapInCallout(tr: Transaction, state: EditorState, kind: string): void {
  const range = tr.selection.$from.blockRange(tr.selection.$to);
  if (!range) return;
  const { nodes } = state.schema;
  const blocks: ProseMirrorNode[] = [];
  for (let index = range.startIndex; index < range.endIndex; index += 1) {
    blocks.push(range.parent.child(index));
  }
  const isToggle = kind === TOGGLE_KIND;
  const offset = tr.selection.from - range.start;
  const first = isToggle && blocks[0]?.isTextblock ? blocks.shift()! : null;
  const title = nodes[CALLOUT_TITLE_NODE]!.create(null, first?.content);
  const body = blocks.length > 0 ? blocks : [nodes["paragraph"]!.create()];
  const callout = nodes[CALLOUT_NODE]!.create({ kind, fold: isToggle ? "+" : "" }, [
    title,
    ...body,
  ]);
  tr.replaceRangeWith(range.start, range.end, callout);
  // The cursor stays in the same words, a callout and maybe an empty title further on.
  const cursor = range.start + offset + (isToggle ? 1 : 1 + title.nodeSize);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(cursor, tr.doc.content.size))));
}

export interface BlockAt {
  node: ProseMirrorNode;
  pos: number;
}

const ITEMS = new Set(["listItem", "taskItem"]);
const CONTAINERS = new Set(["doc", CALLOUT_NODE, "blockquote"]);

/** What someone means by “this line”: a list item, or the block itself wherever it sits. */
export function getBlockAt($pos: ResolvedPos): BlockAt | null {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (ITEMS.has(node.type.name)) return { node, pos: $pos.before(depth) };
    if (node.type.name === CALLOUT_TITLE_NODE) continue;
    if (CONTAINERS.has($pos.node(depth - 1).type.name)) return { node, pos: $pos.before(depth) };
  }
  const after = $pos.nodeAfter;
  return after?.isBlock ? { node: after, pos: $pos.pos } : null;
}

export function getSelectedBlock(state: EditorState): BlockAt | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.isBlock) {
    return { node: selection.node, pos: selection.from };
  }
  return getBlockAt(selection.$from);
}

export function duplicateBlock(editor: Editor, block: BlockAt | null): boolean {
  if (!block) return false;
  const { tr, selection } = editor.state;
  const end = block.pos + block.node.nodeSize;
  tr.insert(end, block.node.copy(block.node.content));
  const offset = selection.from - block.pos;
  const isInside = offset > 0 && offset < block.node.nodeSize;
  tr.setSelection(Selection.near(tr.doc.resolve(end + (isInside ? offset : 1))));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/** Swaps the block with the one before or after it, in the same list or callout. */
export function moveBlock(editor: Editor, block: BlockAt | null, direction: -1 | 1): boolean {
  if (!block) return false;
  const { doc, tr, selection } = editor.state;
  const $pos = doc.resolve(block.pos);
  const index = $pos.index();
  const other = $pos.parent.maybeChild(index + direction);
  if (!other || other.type.name === CALLOUT_TITLE_NODE) return true;
  // The empty line the editor keeps at the end isn't a place to move past.
  const isLastLine =
    direction === 1 &&
    $pos.depth === 0 &&
    index + 1 === doc.childCount - 1 &&
    other.type.name === "paragraph" &&
    other.content.size === 0;
  if (isLastLine) return true;

  const end = block.pos + block.node.nodeSize;
  const from = direction === -1 ? block.pos - other.nodeSize : block.pos;
  const to = direction === -1 ? end : end + other.nodeSize;
  const swapped = direction === -1 ? [block.node, other] : [other, block.node];
  tr.replaceWith(from, to, Fragment.from(swapped));
  const moved = direction === -1 ? from : block.pos + other.nodeSize;
  if (selection.from >= block.pos && selection.to <= end) {
    const shift = moved - block.pos;
    tr.setSelection(
      selection instanceof NodeSelection
        ? NodeSelection.create(tr.doc, selection.from + shift)
        : TextSelection.between(
            tr.doc.resolve(selection.anchor + shift),
            tr.doc.resolve(selection.head + shift),
          ),
    );
  }
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

export function deleteBlock(editor: Editor, block: BlockAt | null): boolean {
  if (!block) return false;
  const { doc, tr } = editor.state;
  let { pos } = block;
  let size = block.node.nodeSize;
  // A list goes with its last item, and nothing leaves an empty callout behind.
  let $pos = doc.resolve(pos);
  while ($pos.depth > 0 && $pos.parent.childCount === 1) {
    pos = $pos.before();
    size = $pos.parent.nodeSize;
    $pos = doc.resolve(pos);
  }
  const isOnlyBody = $pos.parent.type.name === CALLOUT_NODE && $pos.parent.childCount === 2;
  if (isOnlyBody || ($pos.depth === 0 && doc.childCount === 1)) {
    tr.replaceWith(pos, pos + size, editor.schema.nodes["paragraph"]!.create());
  } else {
    tr.delete(pos, pos + size);
  }
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size)), 1));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

/** Puts a new block where the cursor is: in place of an empty line, otherwise under this one. */
export function insertBlock(editor: Editor, node: ProseMirrorNode): boolean {
  const { tr, selection, schema } = editor.state;
  const { $from } = selection;
  const depth = findBlockDepth($from, node);
  if (depth === null) return false;
  const isEmpty =
    depth === $from.depth &&
    $from.parent.content.size === 0 &&
    // A callout can't be without its title, not even an empty one.
    $from.parent.type.name !== CALLOUT_TITLE_NODE;
  const start = isEmpty ? $from.before(depth) : $from.after(depth);
  if (isEmpty) tr.replaceWith(start, $from.after(depth), node);
  else tr.insert(start, node);
  const end = start + node.nodeSize;
  const isWritable = !node.isAtom && node.type.name !== "horizontalRule";
  if (!isWritable && !tr.doc.resolve(end).nodeAfter?.isTextblock) {
    tr.insert(end, schema.nodes["paragraph"]!.create());
  }
  tr.setSelection(Selection.near(tr.doc.resolve(isWritable ? start + 1 : end), 1));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

/** The closest level around the cursor that can hold `node`. */
export function findBlockDepth($pos: ResolvedPos, node: ProseMirrorNode): number | null {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const index = $pos.indexAfter(depth - 1);
    if ($pos.node(depth - 1).canReplaceWith(index, index, node.type)) return depth;
  }
  return null;
}

/** Keys for whole blocks, the same as in the block's menu. */
export const BlockKeys = Extension.create({
  name: "noteBlockKeys",
  // Ahead of the editor's own Mod-Enter, a hard break.
  priority: 1000,

  addKeyboardShortcuts() {
    const block = () => getSelectedBlock(this.editor.state);
    return {
      "Mod-d": () => duplicateBlock(this.editor, block()),
      "Mod-Shift-ArrowUp": () => moveBlock(this.editor, block(), -1),
      "Mod-Shift-ArrowDown": () => moveBlock(this.editor, block(), 1),
      // Ticks a to-do, or folds and opens what the cursor is in.
      "Mod-Enter": () => toggleHere(this.editor),
    };
  },
});

function toggleHere(editor: Editor): boolean {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    const pos = $from.before(depth);
    if (node.type.name === "taskItem") {
      editor.view.dispatch(
        editor.state.tr.setNodeAttribute(pos, "checked", !node.attrs["checked"]),
      );
      return true;
    }
    if (node.type.name === CALLOUT_NODE && node.attrs["fold"]) {
      const { tr } = editor.state;
      const isFolding = node.attrs["fold"] === "+";
      tr.setNodeAttribute(pos, "fold", isFolding ? "-" : "+");
      // The cursor can't stay in text that is hidden.
      if (isFolding)
        tr.setSelection(TextSelection.create(tr.doc, pos + 1 + node.child(0).nodeSize - 1));
      editor.view.dispatch(tr);
      return true;
    }
  }
  return false;
}
