import { describe, expect, it } from "vitest";
import { toAttachmentUrl } from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";

import { collectChatFiles } from "./chat-files";

const url = (digit: string) => toAttachmentUrl(digit.repeat(64));

function message(id: string, ...files: [digit: string, filename: string][]): HanokiUiMessage {
  return {
    id,
    role: "user",
    parts: files.map(([digit, filename]) => ({
      type: "file",
      url: url(digit),
      mediaType: "application/pdf",
      filename,
    })),
  };
}

const list = (files: ReturnType<typeof collectChatFiles>) =>
  files.map(({ filename, messageId, onBranch }) => [filename, messageId, onBranch]);

describe("collectChatFiles", () => {
  it("lists the branch's files newest first, each once", () => {
    const branch = [message("m1", ["a", "a.pdf"], ["b", "b.pdf"]), message("m2", ["a", "a.pdf"])];
    expect(list(collectChatFiles(branch))).toEqual([
      ["a.pdf", "m2", true],
      ["b.pdf", "m1", true],
    ]);
  });

  it("adds other branches, and prefers your branch's message for a shared file", () => {
    const mine = message("m1", ["a", "a.pdf"]);
    const other = message("m2", ["a", "a.pdf"], ["c", "c.pdf"]);
    expect(list(collectChatFiles([mine], [mine, other]))).toEqual([
      ["a.pdf", "m1", true],
      ["c.pdf", "m2", false],
    ]);
  });

  it("puts a message not saved yet at the top", () => {
    const saved = message("m1", ["a", "a.pdf"]);
    const sent = message("m2", ["b", "b.pdf"]);
    expect(list(collectChatFiles([saved, sent], [saved]))).toEqual([
      ["b.pdf", "m2", true],
      ["a.pdf", "m1", true],
    ]);
  });
});
