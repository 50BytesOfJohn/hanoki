import { mergeAttributes, Node } from "@tiptap/core";

import { getAttachmentId } from "@shared/chat/attachments";
import { escapeLabel } from "./note-image";

export const NOTE_FILE_NODE = "noteFile";

const FILE_LINK =
  /^\[((?:\\.|[^\]\\\n])*)\]\((hanoki-file:\/\/attachment\/[a-f0-9]{64})\)[ \t]*(?=\n[ \t]*(?:\n|$)|\n?$)/;

/**
 * A file kept with a note, on a line of its own. In Markdown it is a normal link into Hanoki's
 * file store, so other apps still show its name.
 */
export const NoteFile = Node.create({
  name: NOTE_FILE_NODE,
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: "", parseHTML: (element) => element.getAttribute("href") },
      name: { default: "", parseHTML: (element) => element.textContent },
    };
  },

  parseHTML() {
    return [
      {
        tag: "a[data-note-file]",
        // Ahead of the link mark.
        priority: 1100,
        getAttrs: (element) => (getAttachmentId(element.getAttribute("href")) ? null : false),
      },
    ];
  },

  renderHTML({ node }) {
    return [
      "a",
      mergeAttributes({ "data-note-file": "", href: String(node.attrs["src"]) }),
      String(node.attrs["name"]),
    ];
  },

  renderText({ node }) {
    return String(node.attrs["name"]);
  },

  markdownTokenName: NOTE_FILE_NODE,

  markdownTokenizer: {
    name: NOTE_FILE_NODE,
    level: "block",
    // Never cuts a paragraph short: a file is a block only when nothing else is on its lines.
    start: () => -1,
    tokenize(src) {
      const match = FILE_LINK.exec(src);
      if (!match) return undefined;
      return {
        type: NOTE_FILE_NODE,
        raw: match[0],
        name: match[1]!.replace(/\\(.)/g, "$1"),
        src: match[2],
      };
    },
  },

  parseMarkdown: (token, helpers) =>
    helpers.createNode(NOTE_FILE_NODE, { src: token["src"], name: token["name"] }),

  renderMarkdown: (node) =>
    `[${escapeLabel(String(node.attrs?.["name"] ?? ""))}](${String(node.attrs?.["src"] ?? "")})`,
});
