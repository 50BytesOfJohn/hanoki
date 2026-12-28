import { Extension, getMarkRange, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

import { getAttachmentId } from "@shared/chat/attachments";

import { openStoredFile } from "@/features/chat/attachments/stored-file";
import { isMac } from "@/lib/platform";

/** Set on a transaction to ask the toolbar for the link's address. */
export const EDIT_LINK = "noteEditLink";

export function requestLinkEdit(editor: Editor): boolean {
  if (editor.isActive("codeBlock")) return false;
  if (editor.state.selection.empty) {
    if (!editor.isActive("link")) return false;
    editor.commands.extendMarkRange("link");
  }
  editor.view.dispatch(editor.state.tr.setMeta(EDIT_LINK, true));
  return true;
}

export function openLink(href: string, name = ""): void {
  if (getAttachmentId(href)) openStoredFile({ url: href, filename: name });
  else if (/^(?:https?|mailto|tel):/i.test(href)) window.open(href);
}

/** “example.com” is an address too. Null when it can't be one the app would open. */
export function toLinkAddress(value: string): string | null {
  const address = value.trim();
  if (!address || /\s/.test(address)) return null;
  if (getAttachmentId(address)) return address;
  if (/^(?:https?:\/\/|mailto:|tel:)\S+$/i.test(address)) return address;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(address)) return `mailto:${address}`;
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(address)) return null;
  return `https://${address}`;
}

export const NoteLinks = Extension.create({
  name: "noteLinks",

  addKeyboardShortcuts() {
    // Without a link or words to link, the key stays the app's.
    return { "Mod-k": () => requestLinkEdit(this.editor) };
  },

  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        key: new PluginKey("noteLinks"),
        props: {
          handleDOMEvents: {
            click: (view, event) => {
              const link = (event.target as Element | null)?.closest?.("a[href]");
              if (!link || !view.dom.contains(link) || link.hasAttribute("data-note-file")) {
                return false;
              }
              // The window itself never follows a link.
              event.preventDefault();
              const isOpening = !editor.isEditable || (isMac ? event.metaKey : event.ctrlKey);
              if (isOpening) openLink(link.getAttribute("href") ?? "", link.textContent ?? "");
              return isOpening;
            },
          },
        },
      }),
    ];
  },
});

/** The link the cursor is in, and where its words are. */
export function getLinkAtCursor(editor: Editor): { href: string; from: number; to: number } | null {
  const { $from, empty } = editor.state.selection;
  const type = editor.schema.marks["link"];
  if (!empty || !type) return null;
  const range = getMarkRange($from, type);
  if (!range) return null;
  const href = String(editor.getAttributes("link")["href"] ?? "");
  return href ? { href, ...range } : null;
}
