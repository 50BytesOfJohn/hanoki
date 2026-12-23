import type { Extensions } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

import { MarkdownSourceBlock } from "./markdown-source-block";

/** What a note can hold in rich text. The pane adds its own wikilink. */
export const NOTE_EXTENSIONS: Extensions = [
  StarterKit,
  Markdown,
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit,
  Image.configure({ inline: true, allowBase64: true }),
  MarkdownSourceBlock,
];
