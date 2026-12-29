import * as React from "react";
import type { Editor, Extensions } from "@tiptap/core";
import { TaskItem } from "@tiptap/extension-list";
import { Placeholder, Selection as VisibleSelection } from "@tiptap/extensions";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { EditorContent, ReactNodeViewRenderer, useEditor } from "@tiptap/react";

import { mayTakeFocus } from "@/features/workspace/store";
import { BlockHandle } from "./block-handle";
import { Callout, CALLOUT_NODE } from "./callout";
import { CalloutView } from "./callout-view";
import { HighlightedCodeBlock } from "./code-highlight-plugin";
import { registerMarkdownEditor } from "./markdown-session";
import { BlockKeys } from "./note-blocks";
import { NoteClipboard } from "./note-clipboard";
import { createNoteExtensions } from "./note-extensions";
import { NoteFind } from "./note-find";
import { EditorFind, type NoteFindControl } from "./note-find-bar";
import { NoteFile } from "./note-file";
import { NoteFileView } from "./note-file-view";
import { NoteImage } from "./note-image";
import { NoteImageView } from "./note-image-view";
import { NoteLinks } from "./note-links";
import { getNoteMarkdown, setNoteMarkdown } from "./note-markdown";
import { NotePictureViewer } from "./note-picture-viewer";
import { LinkToolbar, SelectionToolbar } from "./note-toolbar";
import { PendingFiles } from "./note-upload";
import { PictureRows } from "./picture-rows";
import { SlashCommands } from "./slash-menu";
import { TableToolbar } from "./table-toolbar";
import { setWikilinkEditorContext, WikilinkEditor } from "./wikilink-ui";

/** On a change made while reading: a ticked to-do is saved too. */
const TICKED = "noteTicked";

function createEditorExtensions(getEditor: () => Editor | null): Extensions {
  return [
    ...createNoteExtensions({
      callout: Callout.extend({ addNodeView: () => ReactNodeViewRenderer(CalloutView) }),
      codeBlock: HighlightedCodeBlock,
      file: NoteFile.extend({
        addNodeView: () => ReactNodeViewRenderer(NoteFileView, { stopEvent: isControlEvent }),
      }),
      image: NoteImage.extend({
        draggable: true,
        addNodeView: () =>
          ReactNodeViewRenderer(NoteImageView, { as: "span", stopEvent: isControlEvent }),
      }),
      taskItem: TaskItem.extend({
        addOptions() {
          return {
            ...this.parent!(),
            onReadOnlyChecked: (node, checked) => tickWhileReading(getEditor(), node, checked),
          };
        },
      }),
    }),
    WikilinkEditor,
    Placeholder.configure({
      includeChildren: true,
      placeholder: ({ node, editor }) => getPlaceholder(node, editor),
    }),
    VisibleSelection,
    BlockKeys,
    NoteClipboard,
    NoteLinks,
    PendingFiles,
    PictureRows,
    NoteFind,
    SlashCommands,
  ];
}

function getPlaceholder(node: ProseMirrorNode, editor: Editor): string {
  if (node.type.name === "heading") return `Heading ${node.attrs["level"]}`;
  if (node.type.name !== "paragraph") return "";
  const { $from } = editor.state.selection;
  const container = $from.depth > 1 ? $from.node(-1).type.name : "doc";
  if (container === "taskItem") return "To do";
  if (container === "listItem") return "List";
  if (container === CALLOUT_NODE || container === "blockquote") return "Write something…";
  return container === "doc" ? "Write, or type / for blocks" : "";
}

/** A block's buttons, fields and menus are theirs; a press on the block itself is the editor's. */
function isControlEvent({ event }: { event: Event }): boolean {
  const target = event.target instanceof Element ? event.target : null;
  return Boolean(
    target?.closest(
      "button, input, [role='menu'], [data-slot='slider'], [data-prose='picture-handle']",
    ),
  );
}

/** Where each note was left, for as long as the app runs. */
interface Place {
  anchor: number;
  head: number;
  scrollTop: number;
}
const places = new Map<string, Place>();

const SCROLL_ROOM = { top: 84, right: 48, bottom: 48, left: 48 };

export function MarkdownEditor({
  itemId,
  workspaceId,
  folderId,
  markdown,
  editable,
  find,
  onEditor,
  onChange,
  onBlur,
}: {
  itemId: string;
  workspaceId: string;
  folderId: string | null;
  markdown: string;
  editable: boolean;
  find?: NoteFindControl;
  /** The editor while it is there, for changes that come from outside the text. */
  onEditor?: (editor: Editor | null) => void;
  onChange: (markdown: string) => void;
  onBlur: () => void;
}) {
  const editorRef = React.useRef<Editor | null>(null);
  const [extensions] = React.useState(() => createEditorExtensions(() => editorRef.current));
  const container = React.useRef<HTMLDivElement>(null);
  const editor = useEditor({
    extensions,
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    // The clipboard decides once whether text is Markdown; “2 * 3 * 4” isn't slanted.
    enablePasteRules: ["link"],
    editorProps: {
      attributes: {
        "aria-label": editable ? "Markdown rich text editor" : "Markdown preview",
        class: "hk-prose",
      },
      // Room around the cursor, so writing at the bottom isn't at the very edge. The page's head
      // covers the top 36 px.
      scrollMargin: SCROLL_ROOM,
      scrollThreshold: SCROLL_ROOM,
    },
    onUpdate: ({ editor: current, transaction }) => {
      if (current.isEditable || transaction.getMeta(TICKED)) onChange(getNoteMarkdown(current));
    },
    onBlur,
  });

  React.useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  React.useEffect(() => {
    onEditor?.(editor);
    return () => onEditor?.(null);
  }, [editor, onEditor]);

  // While editing, the editor is ahead of `markdown`, so it only follows it in the preview.
  const loadedEditorRef = React.useRef<Editor | null>(null);
  React.useEffect(() => {
    if (!editor) return;
    const isLoaded = loadedEditorRef.current === editor;
    if (isLoaded && (editable || getNoteMarkdown(editor) === markdown)) return;
    loadedEditorRef.current = editor;
    setNoteMarkdown(editor, markdown);
  }, [editable, editor, markdown]);

  React.useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable, false);
    // Nothing changed for it to save, but the blocks have to hear of it.
    editor.view.dispatch(editor.state.tr);
    if (!editable || !mayTakeFocus(itemId)) return;
    restoreSelection(editor, places.get(itemId));
    editor.commands.focus(undefined, { scrollIntoView: false });
  }, [editable, editor, itemId]);

  // A note opens where it was left.
  React.useEffect(() => {
    const scroller = container.current?.closest<HTMLElement>("[data-note-scroll]");
    if (!editor || !scroller) return;
    const place = places.get(itemId);
    if (place) scroller.scrollTop = place.scrollTop;
    let { scrollTop } = scroller;
    const onScroll = () => {
      scrollTop = scroller.scrollTop;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      const { anchor, head } = editor.state.selection;
      places.set(itemId, { anchor, head, scrollTop });
    };
  }, [editor, itemId]);

  React.useEffect(() => {
    if (!editor) return;
    setWikilinkEditorContext(editor, workspaceId, folderId);
    return registerMarkdownEditor(itemId, editor);
  }, [editor, folderId, itemId, workspaceId]);

  return (
    <div
      ref={container}
      className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col px-16 pt-4"
      onMouseDown={(event) => {
        if (editor && editable) focusEndBelowText(editor, event);
      }}
    >
      {editor && find?.isOpen ? <EditorFind editor={editor} find={find} /> : null}
      <EditorContent editor={editor} className="relative" />
      <div data-note-end className="min-h-40 flex-1 cursor-text" />
      {editor ? (
        <>
          <NotePictureViewer editor={editor} />
          {editable ? (
            <>
              <BlockHandle editor={editor} />
              <SelectionToolbar editor={editor} />
              <LinkToolbar editor={editor} />
              <TableToolbar editor={editor} />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function restoreSelection(editor: Editor, place: Place | undefined): void {
  const { doc, tr } = editor.state;
  const size = doc.content.size;
  if (place && Math.max(place.anchor, place.head) <= size) {
    const selection = TextSelection.between(doc.resolve(place.anchor), doc.resolve(place.head));
    editor.view.dispatch(tr.setSelection(selection));
  }
}

/** The empty page under the text belongs to it: a click there writes on at the end. */
function focusEndBelowText(editor: Editor, event: React.MouseEvent): void {
  if (!(event.target instanceof HTMLElement) || !event.target.hasAttribute("data-note-end")) return;
  event.preventDefault();
  const { doc, schema, tr } = editor.state;
  const last = doc.lastChild;
  if (last?.type.name !== "paragraph" || last.content.size > 0) {
    tr.insert(doc.content.size, schema.nodes["paragraph"]!.create());
  }
  tr.setSelection(TextSelection.atEnd(tr.doc));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

function tickWhileReading(editor: Editor | null, node: ProseMirrorNode, checked: boolean): boolean {
  if (!editor) return false;
  let pos = -1;
  editor.state.doc.descendants((child, at) => {
    if (child === node) pos = at;
    return pos === -1;
  });
  if (pos === -1) return false;
  editor.view.dispatch(
    editor.state.tr.setNodeAttribute(pos, "checked", checked).setMeta(TICKED, true),
  );
  return true;
}
