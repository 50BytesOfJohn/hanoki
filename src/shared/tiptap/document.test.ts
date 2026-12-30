import { describe, expect, it } from "vitest";

import { renderToHTMLString } from "@tiptap/static-renderer/pm/html-string";

import type { HanokiUiMessage } from "../chat/message-metadata";
import {
  createTiptapDocumentFromText,
  createTiptapMessageParts,
  getMessageDisplayText,
  getSelectedItemMentions,
  getSelectedToolIds,
  getTurnItemMentions,
  isHanokiToolEnabledForRequest,
  isWebToolEnabledForRequest,
  parseTiptapDocument,
  type TiptapDocument,
} from "./document";
import {
  createMessageTiptapExtensions,
  createReplyDocument,
  getMessageMarkdown,
  getTiptapMessageDisplayText,
  parseMarkdownToTiptap,
  serializeReplyDocument,
  serializeTiptapToMarkdown,
} from "./extensions";

describe("parseTiptapDocument", () => {
  it("parses plain text as a text-only document", () => {
    const parsed = parseTiptapDocument(createTiptapDocumentFromText("Hello world"));

    expect(parsed).toMatchObject({
      ok: true,
      value: {
        displayText: "Hello world",
        modelText: "Hello world",
        selectedToolIds: [],
        isTextOnly: true,
      },
    });
  });

  it("serializes paragraphs with blank lines and hard breaks with single newlines", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "first" },
            { type: "hardBreak" },
            { type: "text", text: "second" },
          ],
        },
        { type: "paragraph", content: [{ type: "text", text: "third" }] },
      ],
    };

    const parsed = parseTiptapDocument(document);
    expect(parsed.ok && parsed.value.displayText).toBe("first\nsecond\n\nthird");
    expect(parsed.ok && parsed.value.modelText).toBe("first\nsecond\n\nthird");
  });

  it("renders a selected Web mention differently for display and model input", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Please use " },
            { type: "mention", attrs: { id: "web", label: "Web" } },
            { type: "text", text: " for this." },
          ],
        },
      ],
    };

    const parsed = parseTiptapDocument(document);
    expect(parsed.ok && parsed.value.displayText).toBe("Please use @Web for this.");
    expect(parsed.ok && parsed.value.modelText).toBe("Please use Web tool for this.");
    expect(parsed.ok && parsed.value.selectedToolIds).toEqual(["web"]);
    expect(parsed.ok && parsed.value.isTextOnly).toBe(false);
  });

  it("renders and enables a request-scoped Hanoki mention", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { id: "hanoki", label: "Hanoki" } }],
        },
      ],
    };
    const parsed = parseTiptapDocument(document);
    const message = {
      parts: [{ type: "data-tiptap", data: document }],
    } as Pick<HanokiUiMessage, "parts">;

    expect(parsed.ok && parsed.value.displayText).toBe("@Hanoki");
    expect(parsed.ok && parsed.value.modelText).toBe("Hanoki tool");
    expect(parsed.ok && parsed.value.selectedToolIds).toEqual(["hanoki"]);
    expect(isHanokiToolEnabledForRequest(false, message)).toBe(true);
  });

  it("keeps item mentions in the prose and out of tool ids", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "read " },
            {
              type: "mention",
              attrs: { id: null, kind: "note", itemId: "note-1", label: "NoteName" },
            },
            { type: "text", text: " and do " },
            { type: "mention", attrs: { id: "web", label: "Web" } },
            { type: "text", text: " then " },
            {
              type: "mention",
              attrs: { kind: "note", itemId: "note-1", label: "NoteName" },
            },
          ],
        },
      ],
    };
    const parsed = parseTiptapDocument(document);
    const message = {
      parts: [{ type: "data-tiptap", data: document }],
    } as Pick<HanokiUiMessage, "parts">;

    expect(parsed.ok && parsed.value.displayText).toBe("read @NoteName and do @Web then @NoteName");
    expect(parsed.ok && parsed.value.modelText).toBe(
      "read @NoteName and do Web tool then @NoteName",
    );
    expect(parsed.ok && parsed.value.selectedToolIds).toEqual(["web"]);
    expect(getSelectedToolIds(message)).toEqual(["web"]);
    expect(getSelectedItemMentions(message)).toEqual([{ kind: "note", itemId: "note-1" }]);
    expect(isHanokiToolEnabledForRequest(false, message)).toBe(false);
  });

  it("takes item mentions from the latest user message only", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { kind: "note", itemId: "note-1", label: "Plan" } }],
        },
      ],
    };
    const mentioned = {
      role: "user" as const,
      parts: [{ type: "data-tiptap" as const, data: document }],
    };
    const plain = {
      role: "user" as const,
      parts: [{ type: "text" as const, text: "thanks" }],
    };
    const assistant = { role: "assistant" as const, parts: [] };

    expect(getTurnItemMentions([mentioned, assistant, plain])).toEqual([]);
    expect(getTurnItemMentions([plain, mentioned])).toEqual([{ kind: "note", itemId: "note-1" }]);
    expect(getSelectedToolIds(mentioned)).toEqual([]);
  });

  it("renders item mention attributes without putting the item id in data-id", () => {
    const html = renderToHTMLString({
      extensions: createMessageTiptapExtensions(),
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "mention", attrs: { kind: "note", itemId: "note-1", label: "Plan" } },
            ],
          },
        ],
      },
    });

    expect(html).toContain('data-mention-kind="note"');
    expect(html).toContain('data-item-id="note-1"');
    expect(html).not.toContain('data-id="note-1"');
    expect(html).toContain("@Plan");
  });

  it("rejects an item id stored in mention.attrs.id", () => {
    const parsed = parseTiptapDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "mention",
              attrs: { id: "note-1", kind: "note", itemId: "note-1", label: "Plan" },
            },
          ],
        },
      ],
    });

    expect(parsed.ok).toBe(false);
  });

  it("rejects item ids in tool mention attrs", () => {
    const parsed = parseTiptapDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { id: "note-1", label: "Plan" } }],
        },
      ],
    });

    expect(parsed).toEqual({
      ok: false,
      error: "doc.content[0].content[0] contains an unsupported mention ID.",
    });
  });

  it("rejects unsupported mention IDs", () => {
    const parsed = parseTiptapDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { id: "calendar", label: "Calendar" } }],
        },
      ],
    });

    expect(parsed).toEqual({
      ok: false,
      error: "doc.content[0].content[0] contains an unsupported mention ID.",
    });
  });

  it("retains formatting documents as structured message parts", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "important", marks: [{ type: "bold" }] }],
        },
      ],
    };

    const parsed = parseTiptapDocument(document);
    expect(parsed.ok && parsed.value.isTextOnly).toBe(false);
    expect(createTiptapMessageParts(document)).toEqual([{ type: "data-tiptap", data: document }]);
  });

  it("stores text-only documents as one complete AI SDK text part", () => {
    const document = createTiptapDocumentFromText("one\ntwo\n\nthree");
    expect(createTiptapMessageParts(document)).toEqual([
      { type: "text", text: "one\ntwo\n\nthree" },
    ]);
  });

  it("reads legacy text parts together with structured parts", () => {
    const structured = createTiptapDocumentFromText("structured");
    structured.content[0]?.content?.push({
      type: "mention",
      attrs: { id: "web", label: "Web" },
    });
    const message = {
      parts: [
        { type: "text", text: "legacy" },
        { type: "data-tiptap", data: structured },
      ],
    } as Pick<HanokiUiMessage, "parts">;

    expect(getMessageDisplayText(message)).toBe("legacy\nstructured@Web");
  });

  it("parses assistant Markdown with maintained Tiptap formatting", () => {
    const document = parseMarkdownToTiptap("A **bold** answer");
    const parsed = parseTiptapDocument(document);

    expect(parsed.ok && parsed.value.displayText).toBe("A bold answer");
    expect(parsed.ok && parsed.value.isTextOnly).toBe(false);
    expect(
      getTiptapMessageDisplayText({
        role: "assistant",
        parts: [{ type: "text", text: "A **bold** answer" }],
      }),
    ).toBe("A bold answer");
  });

  it("keeps chat-wide Web enabled and scopes mention enablement to one request", () => {
    const plainMessage = {
      parts: [{ type: "text", text: "plain" }],
    } as Pick<HanokiUiMessage, "parts">;
    const mentionDocument: TiptapDocument = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "mention", attrs: { id: "web", label: "Web" } }],
        },
      ],
    };
    const mentionMessage = {
      parts: [{ type: "data-tiptap", data: mentionDocument }],
    } as Pick<HanokiUiMessage, "parts">;

    expect(isWebToolEnabledForRequest(true, plainMessage)).toBe(true);
    expect(isWebToolEnabledForRequest(false, mentionMessage)).toBe(true);
    expect(isWebToolEnabledForRequest(false, plainMessage)).toBe(false);
  });

  it.each([
    ["a table among text", "Intro **x**\n\n| A | B |\n|---|---|\n| 1 | **2** |\n\nend"],
    ["only a table", "| A | B |\n|---|---|\n| 1 | 2 |"],
    ["a task list", "- [ ] todo\n- [x] done"],
    ["an image", "See ![alt](https://example.com/x.png) here"],
    ["a footnote", "Hi[^1]\n\n[^1]: note"],
    ["code nested in a list", "1. a\n\n   ```js\n   x\n   ```\n2. b"],
  ])("edits a reply with %s as its Markdown source", (_name, markdown) => {
    const reply = {
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: markdown }],
    };

    const document = createReplyDocument(reply);

    expect(document.content).toMatchObject([
      { type: "codeBlock", content: [{ type: "text", text: markdown }] },
    ]);
    expect(parseTiptapDocument(document).ok).toBe(true);
    expect(serializeReplyDocument(document)).toBe(markdown);

    document.content.push({
      type: "paragraph",
      content: [{ type: "text", text: "more", marks: [{ type: "bold" }] }],
    });
    expect(serializeReplyDocument(document)).toBe(`${markdown}\n\n**more**`);
  });

  it("edits a simple reply as formatted text, and saves it as Markdown", () => {
    const markdown = "# Heading\n\nA **bold** answer";
    const document = createReplyDocument({ parts: [{ type: "text", text: markdown }] });

    expect(document.content[0]?.type).toBe("heading");
    expect(serializeReplyDocument(document)).toBe(markdown);
  });

  it("joins the text around tool calls, and reads replies stored as documents", () => {
    const parts = [
      { type: "text", text: "**Before**" },
      { type: "dynamic-tool", toolName: "webSearch", toolCallId: "call-1" },
      { type: "data-tiptap", data: parseMarkdownToTiptap("*After*") },
    ] as HanokiUiMessage["parts"];

    expect(getMessageMarkdown({ parts })).toBe("**Before**\n\n*After*");
  });

  it("preserves assistant Markdown when serialized for Streamdown", () => {
    const markdown = "# Heading\n\n- **Bold** item\n- `code` item";

    expect(serializeTiptapToMarkdown(parseMarkdownToTiptap(markdown))).toBe(markdown);
  });

  it("serializes documents containing childless list items", () => {
    const document: TiptapDocument = {
      type: "doc",
      content: [
        { type: "orderedList", attrs: { start: 9 }, content: [{ type: "listItem", content: [] }] },
        { type: "paragraph", content: [{ type: "text", text: "after" }] },
      ],
    };

    expect(serializeTiptapToMarkdown(document).trim()).toBe("after");

    const bareNumber = parseMarkdownToTiptap("9.\n");
    expect(bareNumber).toEqual({
      type: "doc",
      content: [
        {
          type: "orderedList",
          attrs: { start: 9 },
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [] }] }],
        },
      ],
    });
    expect(serializeTiptapToMarkdown(bareNumber).trim()).toBe("9.");
  });
});
