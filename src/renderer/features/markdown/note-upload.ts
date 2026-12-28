import { Extension, type Editor } from "@tiptap/core";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, Selection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { getAttachmentId, isImageAttachment, type StoredNoteFile } from "@shared/chat/attachments";
import { isWebLink } from "@shared/chat/media";

import { attachmentsApi } from "@/api/attachments";
import { toastManager } from "@/components/ui/toast";
import { findBlockDepth } from "./note-blocks";
import { NOTE_FILE_NODE } from "./note-file";

type PendingAction = { add: { id: symbol; pos: number; label: string } } | { remove: symbol };

const pendingKey = new PluginKey<DecorationSet>("notePendingFiles");

/** Shows where files being added will appear, and keeps the place while someone writes on. */
export const PendingFiles = Extension.create({
  name: "notePendingFiles",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: pendingKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, previous) {
            const set = previous.map(tr.mapping, tr.doc);
            const action = tr.getMeta(pendingKey) as PendingAction | undefined;
            if (!action) return set;
            if ("remove" in action) return set.remove(findPending(set, action.remove));
            const { id, pos, label } = action.add;
            return set.add(tr.doc, [
              Decoration.widget(pos, () => createPlaceholder(label), { id, side: 1 }),
            ]);
          },
        },
        props: { decorations: (state) => pendingKey.getState(state) },
      }),
    ];
  },
});

function findPending(set: DecorationSet, id: symbol): Decoration[] {
  return set.find(undefined, undefined, (spec) => spec["id"] === id);
}

function createPlaceholder(label: string): HTMLElement {
  const element = document.createElement("div");
  element.dataset["prose"] = "pending";
  element.contentEditable = "false";
  element.setAttribute("role", "status");
  element.textContent = label;
  return element;
}

/** Keeps the files and shows them at `pos`: pictures side by side, the rest a line each. */
export async function insertFiles(
  editor: Editor,
  files: readonly File[],
  pos = editor.state.selection.to,
): Promise<void> {
  if (files.length === 0) return;
  const id = Symbol("files");
  const label =
    files.length === 1 ? `Adding “${files[0]!.name}”…` : `Adding ${files.length} files…`;
  const { state, view } = editor;
  view.dispatch(state.tr.setMeta(pendingKey, { add: { id, pos: toBlockEnd(editor, pos), label } }));

  const { doc, selection } = editor.state;
  const results = await Promise.allSettled(files.map(storeFile));
  if (editor.isDestroyed) return;
  const [place] = findPending(pendingKey.getState(editor.state)!, id);
  editor.view.dispatch(editor.state.tr.setMeta(pendingKey, { remove: id }));

  const stored = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") reportFailure(files[index]!.name, result.reason);
  }
  if (stored.length === 0) return;
  // Someone who wrote on in the meantime keeps their place.
  const isWaiting = editor.state.doc === doc && editor.state.selection.eq(selection);
  const target = place?.from ?? toBlockEnd(editor, editor.state.selection.to);
  insertStored(editor, stored, target, isWaiting);
}

async function storeFile(file: File): Promise<StoredNoteFile> {
  return attachmentsApi.importNoteFile(file.name || "Picture.png", await file.arrayBuffer());
}

function reportFailure(name: string, reason: unknown): void {
  const message = reason instanceof Error ? reason.message : "";
  toastManager.add({
    type: "error",
    title: `“${name}” couldn't be added`,
    description: message.replace(/^Error invoking remote method '[^']*':\s*(?:\w*Error:\s*)?/, ""),
  });
}

/** Between blocks, so a file never splits a sentence. */
function toBlockEnd(editor: Editor, pos: number): number {
  const $pos = editor.state.doc.resolve(pos);
  return $pos.parent.isTextblock ? $pos.after() : pos;
}

function insertStored(
  editor: Editor,
  files: readonly StoredNoteFile[],
  pos: number,
  moveCursor: boolean,
): void {
  const { schema, tr } = editor.state;
  const pictures = files.filter(isImageAttachment);
  const others = files.filter((file) => !isImageAttachment(file));
  const blocks: ProseMirrorNode[] = [];
  if (pictures.length > 0) {
    blocks.push(
      schema.nodes["paragraph"]!.create(
        null,
        pictures.map((file) => toImage(editor, file)),
      ),
    );
  }
  for (const { url, filename } of others) {
    blocks.push(schema.nodes[NOTE_FILE_NODE]!.create({ src: url, name: filename }));
  }

  const $pos = tr.doc.resolve(pos);
  const canHold = blocks.every((block) => {
    const index = $pos.index();
    return $pos.parent.canReplaceWith(index, index, block.type);
  });
  const previous = $pos.nodeBefore;
  if (canHold) {
    const isEmptyLine =
      moveCursor && previous?.type.name === "paragraph" && previous.content.size === 0;
    const start = isEmptyLine ? pos - previous.nodeSize : pos;
    tr.replaceWith(start, pos, Fragment.from(blocks));
    const end = tr.mapping.map(pos);
    if (!tr.doc.resolve(end).nodeAfter) {
      tr.insert(end, schema.nodes["paragraph"]!.create());
    }
    if (moveCursor) tr.setSelection(Selection.near(tr.doc.resolve(end), 1));
  } else if (findBlockDepth($pos, blocks[0]!) !== null) {
    const depth = findBlockDepth($pos, blocks[0]!)!;
    tr.insert($pos.after(depth), Fragment.from(blocks));
  }
  editor.view.dispatch(moveCursor ? tr.scrollIntoView() : tr);
}

function toImage(editor: Editor, { url, filename }: StoredNoteFile): ProseMirrorNode {
  return editor.schema.nodes["image"]!.create({ src: url, alt: toDescription(filename) });
}

/** A name someone gave says what the picture shows; one from a camera or the clipboard doesn't. */
export function toDescription(filename: string): string {
  const name = filename.replace(/\.[a-z\d]+$/i, "");
  return /^(?:image|picture|untitled|img|dsc|screen ?shot|screenshot|cleanshot|pxl)?[\s_\-\d.:]*(?:at|\d|[\s_\-.:])*$/i.test(
    name,
  )
    ? ""
    : name;
}

/** Asks for files with the system's own dialog. */
export function chooseFiles(editor: Editor, accept?: string): void {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  if (accept) input.accept = accept;
  input.addEventListener("change", () => {
    void insertFiles(editor, [...(input.files ?? [])]);
  });
  input.click();
}

/**
 * Pasted pictures point to a website or carry their whole file inside the note. Both are swapped
 * for a copy in Hanoki, so the note stays small and its pictures stay when the site is gone.
 */
export async function keepPictures(editor: Editor): Promise<void> {
  if (pastedSources.size === 0) return;
  const pasted = new Set(pastedSources);
  pastedSources.clear();
  const sources = new Set<string>();
  editor.state.doc.descendants((node) => {
    const src: unknown = node.type.name === "image" ? node.attrs["src"] : null;
    if (typeof src === "string" && pasted.has(src)) sources.add(src);
  });
  await Promise.all(
    [...sources].map(async (src) => {
      const stored = await storePicture(src).catch(() => null);
      if (!stored || !isImageAttachment(stored) || editor.isDestroyed) return;
      const { tr } = editor.state;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "image" && node.attrs["src"] === src) {
          tr.setNodeAttribute(pos, "src", stored.url);
        }
      });
      if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
    }),
  );
}

const pastedSources = new Set<string>();

export function notePastedPicture(src: string): void {
  if (!getAttachmentId(src) && (isWebLink(src) || src.startsWith("data:image/"))) {
    pastedSources.add(src);
  }
}

async function storePicture(src: string): Promise<StoredNoteFile | null> {
  if (!src.startsWith("data:")) return attachmentsApi.importNotePicture(src);
  const [head = "", body = ""] = src.split(",", 2);
  const bytes = head.endsWith(";base64")
    ? Uint8Array.from(atob(body), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(body));
  return attachmentsApi.importNoteFile("Picture", bytes.buffer as ArrayBuffer);
}
