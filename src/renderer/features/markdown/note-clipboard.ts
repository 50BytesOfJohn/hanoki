import { Extension, type Editor } from "@tiptap/core";
import { Fragment, Slice, type Node as ProseMirrorNode, type Schema } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";

import { isWebLink } from "@shared/chat/media";

import {
  getDroppedFiles,
  getPastedFiles,
  hasFiles,
} from "@/features/chat/attachments/transfer-files";
import { toastManager } from "@/components/ui/toast";
import { parseMarkdownNodes } from "./note-markdown";
import { copyPicture, getSelectedPicture } from "./note-image-view";
import { insertFiles, keepPictures, notePastedPicture } from "./note-upload";
import { cleanPastedHtml, readPastedCode } from "./paste-html";
import { looksLikeMarkdown } from "./paste-markdown";

const INSERT_KEY = 45;

/** Copying out of a note and pasting into one, so both ends get what was meant. */
export const NoteClipboard = Extension.create({
  name: "noteClipboard",
  // Before the editor's own plain text and link handling.
  priority: 1000,

  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        key: new PluginKey("noteClipboard"),
        props: {
          clipboardTextSerializer: (slice, view) => serializeText(editor, slice, view),
          transformPastedHTML: cleanPastedHtml,
          transformPasted: (slice) => {
            slice.content.descendants((node) => {
              if (node.type.name === "image") notePastedPicture(String(node.attrs["src"] ?? ""));
            });
            return slice;
          },
          handlePaste: (view, event) => handlePaste(editor, view, event),
          handleDrop: (view, event, _slice, moved) => !moved && handleDrop(editor, view, event),
          handleDOMEvents: {
            copy: (_view, event) => copySelectedPicture(editor, event),
          },
        },
        // Runs once what was pasted is in the note.
        view: () => ({
          update: (view, previous) => {
            if (!view.state.doc.eq(previous.doc)) void keepPictures(editor);
          },
        }),
      }),
    ];
  },
});

/** Words copied from one line are just words; more than that is copied as Markdown. */
function serializeText(editor: Editor, slice: Slice, view: EditorView): string {
  const { selection } = view.state;
  if (selection instanceof CellSelection) return serializeCells(selection);
  const { $from, $to } = selection;
  const isInOneBlock = $from.sameParent($to) && $from.parent.isTextblock;
  if (isInOneBlock && !(selection instanceof NodeSelection)) {
    return slice.content.textBetween(0, slice.content.size, "\n", (node) => leafText(node));
  }
  const content = slice.content.toJSON() as { type: string }[];
  const isInline = slice.content.firstChild?.isInline;
  const blocks = isInline ? [{ type: "paragraph", content }] : content;
  return editor.markdown!.serialize({ type: "doc", content: blocks }).replace(/\n+$/, "");
}

function leafText(node: ProseMirrorNode): string {
  if (node.type.name === "hardBreak") return "\n";
  if (node.type.name === "wikilink") {
    return String(node.attrs["alias"] || node.attrs["targetText"]);
  }
  return node.type.name === "image" ? String(node.attrs["alt"] ?? "") : "";
}

/** As spreadsheets do: tabs between cells, a line for each row. */
function serializeCells(selection: CellSelection): string {
  const rows: string[] = [];
  selection.content().content.descendants((node) => {
    if (node.type.name !== "tableRow") return true;
    const cells: string[] = [];
    node.forEach((cell) => {
      cells.push(cell.textBetween(0, cell.content.size, " ", leafText).replace(/\s+/g, " "));
    });
    rows.push(cells.join("\t"));
    return false;
  });
  return rows.join("\n");
}

function copySelectedPicture(editor: Editor, event: ClipboardEvent): boolean {
  const picture = getSelectedPicture(editor);
  if (!picture || !picture.src.startsWith("hanoki-file:")) return false;
  event.preventDefault();
  copyPicture(picture.src, picture.width);
  return true;
}

function handlePaste(editor: Editor, view: EditorView, event: ClipboardEvent): boolean {
  const { clipboardData } = event;
  if (!clipboardData) return false;
  const { input } = view as EditorView & { input?: { shiftKey?: boolean; lastKeyCode?: number } };
  // Shift+Insert is the usual paste on Windows and Linux.
  const isPlain = input?.shiftKey === true && input.lastKeyCode !== INSERT_KEY;
  const isInCode = view.state.selection.$from.parent.type.spec.code === true;
  const text = clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
  if (isPlain || isInCode) return pastePlain(view, text, isInCode);

  const html = clipboardData.getData("text/html");
  const files = getPastedFiles(clipboardData);
  if (files.length > 0) {
    const source = getOnlyPicture(html);
    // Copied from a note, or moving: the clipboard's own picture would be a still copy.
    if (source?.startsWith("hanoki-file:")) return false;
    if (source && isWebLink(source) && /\.gif(?:$|\?)/i.test(source)) return false;
    void insertFiles(editor, files);
    return true;
  }

  if (html.includes("data-pm-slice")) return false;
  const code = readPastedCode(html, text);
  if (code) {
    // “# note” is a comment in many languages, so only an editor that says so has Markdown.
    const language = readEditorLanguage(clipboardData);
    if (language === "markdown") return pasteMarkdown(editor, view, text);
    if (!text.trim().includes("\n")) return pastePlain(view, text.trim(), false);
    return pasteCode(view, code.text, language);
  }
  const isTextOnly = !html || isPlainHtml(html);
  if (isTextOnly && text && looksLikeMarkdown(text)) return pasteMarkdown(editor, view, text);
  if (!html && text.includes("\t")) return pasteCells(view, text);
  return false;
}

function pastePlain(view: EditorView, text: string, isInCode: boolean): boolean {
  if (!text) return false;
  const { tr, schema } = view.state;
  if (isInCode) {
    view.dispatch(tr.insertText(text).scrollIntoView());
    return true;
  }
  const paragraphs = text
    .replace(/^\n+|\n+$/g, "")
    .split(/\n{2,}/)
    .map((paragraph) => createLines(schema, paragraph));
  tr.replaceSelection(new Slice(Fragment.from(paragraphs), 1, 1));
  view.dispatch(tr.scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"));
  return true;
}

function createLines(schema: Schema, text: string): ProseMirrorNode {
  const content = text
    .split("\n")
    .flatMap((line, index) => [
      ...(index > 0 ? [schema.nodes["hardBreak"]!.create()] : []),
      ...(line ? [schema.text(line)] : []),
    ]);
  return schema.nodes["paragraph"]!.create(null, content);
}

function pasteMarkdown(editor: Editor, view: EditorView, text: string): boolean {
  const nodes = parseMarkdownNodes(editor, text);
  if (nodes.length === 0) return false;
  for (const node of nodes) {
    node.descendants((child) => {
      if (child.type.name === "image") notePastedPicture(String(child.attrs["src"] ?? ""));
    });
  }
  const [first] = nodes;
  const { tr, selection } = view.state;
  const isOneLine = nodes.length === 1 && first!.type.name === "paragraph";
  // One line joins the text it is pasted into. Blocks keep their shape and only fill an empty line.
  const open = isOneLine ? 1 : 0;
  const { $from, empty } = selection;
  const isEmptyLine =
    empty && $from.parent.type.name === "paragraph" && $from.parent.content.size === 0;
  if (!isOneLine && isEmptyLine) {
    const index = $from.index(-1);
    if ($from.node(-1).canReplace(index, index + 1, Fragment.from(nodes))) {
      const start = $from.before();
      tr.replaceWith(start, $from.after(), nodes);
      const end = start + Fragment.from(nodes).size;
      tr.setSelection(TextSelection.near(tr.doc.resolve(end), -1));
      view.dispatch(tr.scrollIntoView().setMeta("paste", true));
      return true;
    }
  }
  tr.replaceSelection(new Slice(Fragment.from(nodes), open, open));
  view.dispatch(tr.scrollIntoView().setMeta("paste", true));
  return true;
}

const EDITOR_LANGUAGES: Record<string, string> = {
  typescriptreact: "tsx",
  javascriptreact: "jsx",
  shellscript: "bash",
  plaintext: "",
};

/** VS Code, and the editors built on it, say what language they copied. */
function readEditorLanguage(clipboardData: DataTransfer): string {
  const mode = /"mode":"([\w+#-]+)"/.exec(clipboardData.getData("vscode-editor-data"))?.[1];
  return mode ? (EDITOR_LANGUAGES[mode] ?? mode) : "";
}

function pasteCode(view: EditorView, text: string, language: string): boolean {
  const { tr, schema } = view.state;
  const code = schema.nodes["codeBlock"]!.create(
    language ? { language } : null,
    schema.text(dedent(text)),
  );
  view.dispatch(tr.replaceSelectionWith(code, false).scrollIntoView().setMeta("paste", true));
  return true;
}

/** A piece from the middle of a file starts at the edge, its lines still in step. */
function dedent(text: string): string {
  const lines = text.replace(/^\n+|\s+$/g, "").split("\n");
  const indents = lines
    .slice(1)
    .filter((line) => line.trim())
    .map((line) => /^[ \t]*/.exec(line)![0]);
  indents.push(/^[ \t]*/.exec(lines[0]!)![0] || (indents[0] ?? ""));
  const shared = Math.min(...indents.map((indent) => indent.length));
  return lines
    .map((line) => line.slice(Math.min(shared, /^[ \t]*/.exec(line)![0].length)))
    .join("\n");
}

/** Rows from a spreadsheet that gave only text. */
function pasteCells(view: EditorView, text: string): boolean {
  const rows = text
    .replace(/\n+$/, "")
    .split("\n")
    .map((line) => line.split("\t"));
  const width = rows[0]!.length;
  if (rows.length < 2 || width < 2 || rows.some((row) => row.length !== width)) return false;
  const { tr, schema, selection } = view.state;
  if (selection.$from.depth > 1) return false;
  const { table, tableRow, tableHeader, tableCell, paragraph } = schema.nodes;
  const node = table!.create(
    null,
    rows.map((row, index) =>
      tableRow!.create(
        null,
        row.map((cell) =>
          (index === 0 ? tableHeader! : tableCell!).create(
            null,
            paragraph!.create(null, cell.trim() ? schema.text(cell.trim()) : null),
          ),
        ),
      ),
    ),
  );
  view.dispatch(tr.replaceSelectionWith(node).scrollIntoView().setMeta("paste", true));
  return true;
}

function handleDrop(editor: Editor, view: EditorView, event: DragEvent): boolean {
  if (!hasFiles(event.dataTransfer)) return false;
  event.preventDefault();
  const { files, hasFolder } = getDroppedFiles(event.dataTransfer);
  if (hasFolder) toastManager.add({ type: "info", title: "Folders can't be added to a note" });
  const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
  void insertFiles(editor, files, pos);
  view.focus();
  return true;
}

/** The address of a picture copied on its own from a web page. */
function getOnlyPicture(html: string): string | null {
  if (!html) return null;
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const images = body.querySelectorAll("img");
  return images.length === 1 && !body.textContent?.trim() ? images[0]!.getAttribute("src") : null;
}

/** HTML that only wraps the text, as some apps and terminals add. */
function isPlainHtml(html: string): boolean {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  return !body.querySelector(
    "a, b, strong, i, em, u, s, del, code, pre, h1, h2, h3, h4, h5, h6, ul, ol, li, table, img, blockquote, hr, mark, input, [style*='bold'], [style*='italic'], [style*='font-weight']",
  );
}
