import { Mention, type MentionOptions } from "@tiptap/extension-mention";
import { StarterKit } from "@tiptap/starter-kit";
import { MarkdownManager } from "@tiptap/markdown";
import type { Extensions } from "@tiptap/core";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

import type { HanokiUiMessage } from "../chat/message-metadata";
import { fingerprint } from "../markdown/fingerprint";
import {
  CHAT_TOOL_LABELS,
  createEmptyTiptapDocument,
  isChatToolId,
  parseTiptapDocument,
  requireTiptapDocument,
  type TiptapDocument,
  type TiptapNode,
} from "./document";

function mentionLabel(attrs: Record<string, unknown>): string {
  if (isChatToolId(attrs.id)) return CHAT_TOOL_LABELS[attrs.id];
  if (typeof attrs.label === "string" && attrs.label.length > 0) return attrs.label;
  return "Missing";
}

export const HanokiMention = Mention.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-mention-kind"),
        renderHTML: (attributes: { kind?: string | null }) =>
          attributes.kind ? { "data-mention-kind": attributes.kind } : {},
      },
      itemId: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-item-id"),
        renderHTML: (attributes: { itemId?: string | null }) =>
          attributes.itemId ? { "data-item-id": attributes.itemId } : {},
      },
    };
  },
});

export function hanokiMentionOptions(
  suggestion?: MentionOptions["suggestion"],
): Partial<MentionOptions> {
  return {
    HTMLAttributes: {
      class: "tiptap-tool-mention",
    },
    renderText: ({ node }) => `@${mentionLabel(node.attrs)}`,
    renderHTML: ({ options, node }) => [
      "span",
      options.HTMLAttributes,
      `@${mentionLabel(node.attrs)}`,
    ],
    ...(suggestion ? { suggestion } : {}),
  };
}

interface MessageTiptapExtensionOptions {
  suggestion?: MentionOptions["suggestion"];
  mention?: Extensions[number];
}

export function createMessageTiptapExtensions({
  suggestion,
  mention,
}: MessageTiptapExtensionOptions = {}): Extensions {
  return [StarterKit, mention ?? HanokiMention.configure(hanokiMentionOptions(suggestion))];
}

const markdownManager = new MarkdownManager({
  extensions: createMessageTiptapExtensions(),
});
/** Marks the code block that holds a whole reply's Markdown source while it is edited. */
const REPLY_SOURCE_LANGUAGE = "hanoki-reply-source";
const markdownParser = unified().use(remarkParse).use(remarkGfm);

// Tiptap's markdown serializer crashes on a childless listItem
// (renderNestedMarkdownContent destructures content[0]). Before 3.35.3, stray
// markdown like a bare "9." parsed into one, so saved messages can still hold
// them. Drop them on both ends.
function dropEmptyListItems<T extends TiptapNode>(node: T): T {
  if (!node.content) {
    return node;
  }
  const content = node.content
    .map(dropEmptyListItems)
    .filter((child) => child.type !== "listItem" || (child.content?.length ?? 0) > 0);
  return { ...node, content };
}

export function parseMarkdownToTiptap(markdown: string): TiptapDocument {
  return dropEmptyListItems(markdownManager.parse(markdown) as TiptapDocument);
}

export function serializeTiptapToMarkdown(document: TiptapDocument): string {
  return markdownManager.serialize(dropEmptyListItems(document));
}

/** Plain text for previews and titles. It can leave out what a document can't hold, like a table. */
export function getTiptapMessageDisplayText(
  message: Pick<HanokiUiMessage, "parts" | "role">,
): string {
  const blocks: string[] = [];
  for (const part of message.parts) {
    if (part.type === "text") {
      if (message.role === "assistant") {
        const parsed = parseTiptapDocument(parseMarkdownToTiptap(part.text));
        blocks.push(parsed.ok ? parsed.value.displayText : part.text);
      } else {
        blocks.push(part.text);
      }
      continue;
    }
    if (part.type === "data-tiptap") {
      const parsed = parseTiptapDocument(part.data);
      if (parsed.ok) {
        blocks.push(parsed.value.displayText);
      }
    }
  }
  return blocks.join("\n");
}

/** Null when saving the document would lose or change some of the Markdown, like a table. */
function createFaithfulDocument(markdown: string): TiptapDocument | null {
  try {
    const document = parseMarkdownToTiptap(markdown);
    const saved = serializeReplyDocument(document);
    return saved === markdown ||
      fingerprint(markdownParser.parse(saved).children) ===
        fingerprint(markdownParser.parse(markdown).children)
      ? document
      : null;
  } catch {
    return null;
  }
}

/** A reply's text in the editor: formatted, or as its Markdown source if it holds more than that. */
export function createReplyDocument(message: Pick<HanokiUiMessage, "parts">): TiptapDocument {
  const markdown = getMessageMarkdown(message);
  if (!markdown) return createEmptyTiptapDocument();
  return (
    createFaithfulDocument(markdown) ?? {
      type: "doc",
      content: [
        {
          type: "codeBlock",
          attrs: { language: REPLY_SOURCE_LANGUAGE },
          content: [{ type: "text", text: markdown }],
        },
      ],
    }
  );
}

/** An edited reply as Markdown. Text without formatting stands as typed, so it can be Markdown. */
export function serializeReplyDocument(document: TiptapDocument): string {
  const parsed = requireTiptapDocument(document);
  if (parsed.isTextOnly) return parsed.displayText;
  if (!document.content.some(isReplySource)) return serializeTiptapToMarkdown(document);
  return document.content
    .map((node) =>
      isReplySource(node)
        ? (node.content ?? []).map((child) => child.text ?? "").join("")
        : serializeTiptapToMarkdown({ type: "doc", content: [node] }),
    )
    .filter((block) => block.trim().length > 0)
    .join("\n\n");
}

function isReplySource(node: TiptapNode): boolean {
  return node.type === "codeBlock" && node.attrs?.language === REPLY_SOURCE_LANGUAGE;
}

/** A message's text as Markdown. Older replies are stored as message documents. */
export function getMessageMarkdown(message: Pick<HanokiUiMessage, "parts">): string {
  return message.parts
    .flatMap((part) => {
      if (part.type === "text") return part.text;
      return part.type === "data-tiptap" ? serializeTiptapToMarkdown(part.data) : [];
    })
    .filter((block) => block.trim().length > 0)
    .join("\n\n")
    .trim();
}
