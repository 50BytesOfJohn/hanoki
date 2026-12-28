import { InputRule, mergeAttributes, Node, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

export const CALLOUT_NODE = "callout";
export const CALLOUT_TITLE_NODE = "calloutTitle";

export type CalloutTone = "plain" | "good" | "warn" | "danger";

export interface CalloutKind {
  id: string;
  /** The offered kind this one looks like. */
  look: string;
  label: string;
  tone: CalloutTone;
}

/** What the menus offer. Other kinds, from Obsidian or GitHub, look like one of these. */
export const CALLOUT_KINDS: readonly CalloutKind[] = [
  { id: "note", look: "note", label: "Note", tone: "plain" },
  { id: "idea", look: "idea", label: "Idea", tone: "plain" },
  { id: "question", look: "question", label: "Question", tone: "plain" },
  { id: "success", look: "success", label: "Done", tone: "good" },
  { id: "warning", look: "warning", label: "Warning", tone: "warn" },
  { id: "danger", look: "danger", label: "Danger", tone: "danger" },
];

/** A callout without a box, that folds: a heading for what is hidden under it. */
export const TOGGLE_KIND = "toggle";

const ALIASES: Record<string, string> = {
  tip: "idea",
  hint: "idea",
  help: "question",
  faq: "question",
  check: "success",
  done: "success",
  caution: "warning",
  attention: "warning",
  error: "danger",
  bug: "danger",
  failure: "danger",
  fail: "danger",
  missing: "danger",
};

export function getCalloutKind(kind: string): CalloutKind {
  const id = kind.toLowerCase();
  const known = CALLOUT_KINDS.find((entry) => entry.id === (ALIASES[id] ?? id));
  if (known) return known.id === id ? known : { ...known, id, label: toLabel(id) };
  return { ...CALLOUT_KINDS[0]!, id, label: toLabel(id) };
}

function toLabel(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1).replaceAll("-", " ");
}

const HEADER = /^ {0,3}> ?\[!([\w-]+)\]([+-]?)(?:[ \t]+([^\n]*))?(?:\n|$)/;
const QUOTED_LINE = /^ {0,3}> ?([^\n]*)(?:\n|$)/;

export const CalloutTitle = Node.create({
  name: CALLOUT_TITLE_NODE,
  content: "inline*",
  defining: true,
  selectable: false,

  parseHTML() {
    return [{ tag: "div[data-callout-title]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-callout-title": "" }), 0];
  },

  renderMarkdown: (node, helpers) => helpers.renderChildren(node.content ?? []),
});

/** A boxed aside, written as Obsidian and GitHub do: `> [!note] Title`. */
export const Callout = Node.create({
  name: CALLOUT_NODE,
  group: "block",
  content: `${CALLOUT_TITLE_NODE} block+`,
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "note",
        parseHTML: (element) => element.getAttribute("data-callout") || "note",
        renderHTML: ({ kind }) => ({ "data-callout": kind }),
      },
      /** "" when it doesn't fold, "-" folded, "+" open. */
      fold: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-fold") ?? "",
        renderHTML: ({ fold }) => (fold ? { "data-fold": fold } : {}),
      },
    };
  },

  parseHTML() {
    return [
      { tag: "div[data-callout]" },
      { tag: "details", attrs: { kind: TOGGLE_KIND, fold: "+" }, contentElement: readDetails },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", HTMLAttributes, 0];
  },

  markdownTokenName: CALLOUT_NODE,

  markdownTokenizer: {
    name: CALLOUT_NODE,
    level: "block",
    start: (src) => src.search(/(?:^|\n) {0,3}> ?\[![\w-]+\]/),
    tokenize(src, _tokens, lexer) {
      const header = HEADER.exec(src);
      if (!header) return undefined;
      let raw = header[0];
      const body: string[] = [];
      for (;;) {
        const line = QUOTED_LINE.exec(src.slice(raw.length));
        if (!line?.[0]) break;
        raw += line[0];
        body.push(line[1]!);
      }
      return {
        type: CALLOUT_NODE,
        raw,
        kind: header[1],
        fold: header[2],
        titleTokens: lexer.inlineTokens((header[3] ?? "").trim()),
        tokens: lexer.blockTokens(body.join("\n")),
      };
    },
  },

  parseMarkdown: (token, helpers) => {
    const body = helpers.parseChildren(token.tokens ?? []);
    return helpers.createNode(CALLOUT_NODE, { kind: token["kind"], fold: token["fold"] }, [
      helpers.createNode(CALLOUT_TITLE_NODE, {}, helpers.parseInline(token["titleTokens"] ?? [])),
      ...(body.length > 0 ? body : [helpers.createNode("paragraph", {}, [])]),
    ]);
  },

  renderMarkdown: (node, helpers) => {
    const [title, ...body] = node.content ?? [];
    const { kind, fold } = node.attrs ?? {};
    const words = title ? helpers.renderChildren(title.content ?? []).trim() : "";
    const header = `> [!${kind}]${fold ?? ""}${words ? ` ${words.replace(/\s*\n\s*/g, " ")}` : ""}`;
    if (body.every(isEmptyParagraph)) return header;
    const blocks = body.map((child, index) =>
      (helpers.renderChild?.(child, index) ?? helpers.renderChildren([child]))
        .replace(/^\n+|\n+$/g, "")
        .split("\n")
        .map((line) => (line.trim() ? `> ${line}` : ">"))
        .join("\n"),
    );
    return `${header}\n${blocks.join("\n>\n")}`;
  },

  /** `> [!tip] ` as it is written in Markdown: the quote that “> ” made becomes the callout. */
  addInputRules() {
    return [
      new InputRule({
        find: /^\[!([\w-]+)\]([+-]?)\s$/,
        handler: ({ state, range, match }) => {
          const { tr, schema } = state;
          const $from = tr.doc.resolve(range.from);
          if ($from.parent.type.name !== "paragraph") return null;
          const quote = $from.node(-1);
          const isQuote = quote.type.name === "blockquote" && $from.index(-1) === 0;
          const paragraph = schema.nodes["paragraph"]!;
          const title = schema.nodes[CALLOUT_TITLE_NODE]!.create(
            null,
            $from.parent.content.cut(range.to - range.from),
          );
          const body = isQuote ? quote.content.cut($from.parent.nodeSize) : null;
          const callout = this.type.create({ kind: match[1]!.toLowerCase(), fold: match[2] }, [
            title,
            ...(body?.size ? body.content : [paragraph.create()]),
          ]);
          const start = isQuote ? $from.before(-1) : $from.before();
          const end = isQuote ? $from.after(-1) : $from.after();
          if (!tr.doc.resolve(start).parent.canReplaceWith(0, 0, this.type)) return null;
          tr.replaceWith(start, end, callout);
          tr.setSelection(TextSelection.create(tr.doc, start + 2));
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    return {
      // From the title into the text, which opens if it was folded.
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if ($from.parent.type.name === CALLOUT_TITLE_NODE) {
          const calloutPos = $from.before(-1);
          const callout = $from.node(-1);
          return editor.commands.command(({ tr, dispatch }) => {
            if (!dispatch) return true;
            if (callout.attrs["fold"] === "-") tr.setNodeAttribute(calloutPos, "fold", "+");
            tr.delete($from.pos, $from.end());
            const rest = $from.parent.content.cut($from.parentOffset);
            const after = tr.mapping.map($from.after());
            const next = tr.doc.nodeAt(after);
            if (rest.size > 0 || next?.type.name !== "paragraph") {
              tr.insert(after, editor.schema.nodes["paragraph"]!.create(null, rest));
            }
            tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView();
            return true;
          });
        }
        // An empty last line leaves the callout, also when it is the only one.
        if (!empty || $from.depth < 2 || $from.node(-1).type.name !== CALLOUT_NODE) return false;
        const callout = $from.node(-1);
        const isLast = $from.index(-1) === callout.childCount - 1;
        if (!isLast || $from.parent.type.name !== "paragraph" || $from.parent.content.size > 0) {
          return false;
        }
        return editor.commands.command(({ tr, dispatch }) => {
          if (!dispatch) return true;
          const after = $from.after(-1);
          tr.insert(after, editor.schema.nodes["paragraph"]!.create());
          if (callout.childCount > 2) tr.delete($from.before(), $from.after());
          const target = tr.mapping.map(after, -1);
          tr.setSelection(TextSelection.near(tr.doc.resolve(target), 1)).scrollIntoView();
          return true;
        });
      },
      // At the start of the title the box goes and the words stay.
      Backspace: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || $from.parentOffset > 0 || $from.parent.type.name !== CALLOUT_TITLE_NODE) {
          return false;
        }
        return unwrapCallout(editor.state, editor.view.dispatch);
      },
    };
  },
});

type State = import("@tiptap/pm/state").EditorState;
type Dispatch = (tr: import("@tiptap/pm/state").Transaction) => void;

/** Takes the box away around the cursor and keeps its title and text as paragraphs. */
export function unwrapCallout(state: State, dispatch?: Dispatch): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name !== CALLOUT_NODE) continue;
    if (!dispatch) return true;
    const title = node.child(0);
    const body = node.content.cut(title.nodeSize);
    const isBodyEmpty = body.childCount === 1 && body.child(0).content.size === 0;
    const paragraph = state.schema.nodes["paragraph"]!.create(null, title.content);
    const start = $from.before(depth);
    const { tr } = state;
    tr.replaceWith(start, start + node.nodeSize, [
      ...(title.content.size > 0 || isBodyEmpty ? [paragraph] : []),
      ...(isBodyEmpty ? [] : body.content),
    ]);
    tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1), 1));
    dispatch(tr.scrollIntoView());
    return true;
  }
  return false;
}

function isEmptyParagraph(node: JSONContent): boolean {
  return node.type === "paragraph" && !node.content?.length;
}

/** A pasted `<details>`, with its summary as the title. */
function readDetails(element: HTMLElement): HTMLElement {
  const box = element.ownerDocument.createElement("div");
  const title = element.ownerDocument.createElement("div");
  title.setAttribute("data-callout-title", "");
  const summary = element.querySelector(":scope > summary");
  title.innerHTML = summary?.innerHTML ?? "";
  box.append(title, ...[...element.childNodes].filter((child) => child !== summary));
  return box;
}
