import type {
  Extensions,
  MarkdownParseHelpers,
  MarkdownParseResult,
  MarkdownToken,
} from "@tiptap/core";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Highlight } from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Paragraph } from "@tiptap/extension-paragraph";
import { TableCell, TableHeader, TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

import { getAttachmentId } from "@shared/chat/attachments";

import { Callout, CalloutTitle } from "./callout";
import { MarkdownSourceBlock } from "./markdown-source-block";
import { NoteFile } from "./note-file";
import { NoteImage } from "./note-image";

type MarkdownParser = (token: MarkdownToken, helpers: MarkdownParseHelpers) => MarkdownParseResult;

/** Tiptap reads a picture alone on its line as a block; here pictures are always in a paragraph. */
const parseParagraph = Paragraph.config.parseMarkdown as MarkdownParser;
const NoteParagraph = Paragraph.extend({
  parseMarkdown: (token, helpers) =>
    token.tokens?.length === 1 && token.tokens[0]!.type === "image"
      ? helpers.createNode("paragraph", {}, helpers.parseInline(token.tokens))
      : parseParagraph(token, helpers),
});

/** Parts of a note the pane draws with its own views, or sets up for writing. */
export interface NoteNodes {
  callout: typeof Callout;
  codeBlock: typeof CodeBlock;
  file: typeof NoteFile;
  image: typeof NoteImage;
  taskItem: typeof TaskItem;
}

/** What a note can hold in rich text. The pane adds its own wikilink. */
export function createNoteExtensions(nodes: Partial<NoteNodes> = {}): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      paragraph: false,
      dropcursor: { class: "hk-prose-dropcursor", color: false, width: 2 },
      link: {
        openOnClick: false,
        defaultProtocol: "https",
        isAllowedUri: (url, { defaultValidate }) =>
          getAttachmentId(url) !== null || defaultValidate(url),
      },
    }),
    NoteParagraph,
    Markdown,
    (nodes.codeBlock ?? CodeBlock).configure({ enableTabIndentation: true, tabSize: 2 }),
    Highlight,
    TaskList,
    (nodes.taskItem ?? TaskItem).configure({ nested: true }),
    TableKit.configure({ tableCell: false, tableHeader: false }),
    // A Markdown table has only text and pictures in its cells.
    TableCell.extend({ content: "paragraph+" }),
    TableHeader.extend({ content: "paragraph+" }),
    nodes.image ?? NoteImage,
    nodes.file ?? NoteFile,
    nodes.callout ?? Callout,
    CalloutTitle,
    MarkdownSourceBlock,
  ];
}

export const NOTE_EXTENSIONS: Extensions = createNoteExtensions();
