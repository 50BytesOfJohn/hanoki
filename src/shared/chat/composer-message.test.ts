import { describe, expect, it } from "vitest";

import { createEmptyTiptapDocument, createTiptapDocumentFromText } from "../tiptap/document";
import type { ChatAttachment } from "./attachments";
import { createComposerMessageParts } from "./composer-message";

const file: ChatAttachment = {
  url: `hanoki-file://attachment/${"a".repeat(64)}`,
  mediaType: "application/pdf",
  filename: "scan.pdf",
  hasNoText: true,
};

describe("createComposerMessageParts", () => {
  it("puts files before the text, without what only the composer needs", () => {
    expect(createComposerMessageParts(createTiptapDocumentFromText("Read this"), [file])).toEqual([
      { type: "file", url: file.url, mediaType: file.mediaType, filename: "scan.pdf" },
      { type: "text", text: "Read this" },
    ]);
  });

  it("leaves out empty text beside files", () => {
    const parts = createComposerMessageParts(createEmptyTiptapDocument(), [file]);
    expect(parts.map((part) => part.type)).toEqual(["file"]);
  });
});
