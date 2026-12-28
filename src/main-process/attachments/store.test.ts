import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FilePart, ModelMessage } from "ai";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  getAttachmentId,
  isChatAttachment,
  validateMessageFileParts,
  type ChatAttachment,
} from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { closeAppDatabase, getAppDatabase, initializeAppDatabase } from "../db/database";
import { findMatches, readPage } from "../server/assistant/attachment-tools";
import { toModelMessages } from "../server/chat-model-messages";
import { downloadAttachments, prepareAttachments } from "./model-attachments";
import {
  deleteUnusedAttachments,
  importAttachment,
  importNoteFile,
  reuseAttachment,
  type ParseDocumentFn,
} from "./store";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-attachments-"));
const PNG = Buffer.from("\u0089PNG\r\n\u001a\npicture", "latin1");
const pdf = (content: string) => Buffer.from(`%PDF-1.7 ${content}`);
const parse = vi.fn<ParseDocumentFn>(async ({ data }) => {
  const content = Buffer.from(data).toString().slice(9);
  if (content === "locked") throw new Error("No password given");
  return { text: content === "scan" ? "" : `[Page 1]\n${content}`, pages: 1 };
});
const add = (name: string, data: Uint8Array) => importAttachment(name, data, parse);

const FULL = { support: { images: true, pdf: true }, contextLength: 200_000, canReadMore: true };
const TEXT_ONLY = { ...FULL, support: { images: false, pdf: false } };

function ask(files: ChatAttachment[], text = "What is this?"): Promise<ModelMessage[]> {
  const message: HanokiUiMessage = {
    id: "u1",
    role: "user",
    parts: [
      ...files.map(({ url, mediaType, filename }) => ({
        type: "file" as const,
        url,
        mediaType,
        filename,
      })),
      { type: "text", text },
    ],
  };
  return toModelMessages([message]);
}

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
});

afterAll(() => {
  closeAppDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
  delete process.env["HANOKI_USER_DATA_DIR"];
});

describe("importAttachment", () => {
  it("stores the same file once", async () => {
    const first = await add("plan.pdf", pdf("the plan"));
    const calls = parse.mock.calls.length;
    const second = await add("copy.pdf", pdf("the plan"));
    expect(second).toEqual({ ...first, filename: "copy.pdf" });
    expect(parse.mock.calls.length).toBe(calls);
    expect(isChatAttachment(first)).toBe(true);
  });

  it("cleans the name and marks a PDF without text", async () => {
    expect(await add("../../a/\u202Escan.pdf", pdf("scan"))).toMatchObject({
      filename: "scan.pdf",
      hasNoText: true,
    });
  });

  it.each([
    ["nothing.txt", Buffer.alloc(0), "is empty"],
    ["blank.txt", Buffer.from("  \n"), "has no text"],
    ["old.doc", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0]), "as .docx"],
    ["photo.heic", Buffer.from([0, 0, 0, 1]), "as JPEG"],
    ["app.zip", Buffer.from([0x50, 0x4b, 3, 4]), "can't read"],
    ["locked.pdf", pdf("locked"), "protected with a password"],
  ])("explains why %s can't be added", async (name, data, message) => {
    await expect(add(name, data)).rejects.toThrow(message);
  });
});

describe("prepareAttachments", () => {
  it("hands out a stored file again, still marked when it has no text", async () => {
    const scan = await add("scan.pdf", pdf("scan"));
    const id = getAttachmentId(scan.url)!;
    expect(await reuseAttachment(id, "scan.pdf")).toEqual(scan);
    await expect(reuseAttachment("0".repeat(64), "gone.pdf")).rejects.toThrow("no longer");
  });

  it("sends pictures and PDFs as they are when the model takes them", async () => {
    const files = [await add("a.png", PNG), await add("b.pdf", pdf("hello"))];
    const { messages } = await prepareAttachments(await ask(files), FULL);
    expect(messages).toHaveLength(1);
    expect((messages[0]!.content as FilePart[]).map((part) => part.type)).toEqual([
      "file",
      "file",
      "text",
    ]);
  });

  it("falls back to text for a model that takes neither", async () => {
    const files = [await add("a.png", PNG), await add("b.pdf", pdf("hello"))];
    const { messages } = await prepareAttachments(await ask(files), TEXT_ONLY);
    expect(messages[0]!.content).toBe(
      '<file name="a.png">\n[This is a picture, and you can\'t see pictures. Say so if it matters here.]\n</file>\n\n' +
        '<file name="b.pdf" pages="1">\n[Page 1]\nhello\n</file>\n\nWhat is this?',
    );
  });

  it("always sends text files as text", async () => {
    const file = await add('no"te.md', Buffer.from("# Marta"));
    const { messages } = await prepareAttachments(await ask([file]), FULL);
    expect(messages[0]!.content).toBe(
      '<file name="no&quot;te.md">\n# Marta\n</file>\n\nWhat is this?',
    );
  });

  it("shortens long files and says how to read on", async () => {
    const file = await add("book.txt", Buffer.from("word ".repeat(60_000)));
    const id = getAttachmentId(file.url)!;
    const { messages, shortened } = await prepareAttachments(await ask([file]), FULL);
    expect([...shortened]).toEqual([[id, "book.txt"]]);
    expect(messages[0]!.content).toContain(`readAttachment with id "${id}"`);
    expect(String(messages[0]!.content).length).toBeLessThan(121_000);

    const small = await prepareAttachments(await ask([file]), {
      ...FULL,
      contextLength: 8_000,
      canReadMore: false,
    });
    expect(String(small.messages[0]!.content).length).toBeLessThan(17_000);
    expect(small.messages[0]!.content).not.toContain("readAttachment");
  });

  it("notes a file that is gone", async () => {
    const url = `hanoki-file://attachment/${"0".repeat(64)}`;
    const { messages } = await prepareAttachments(
      await ask([{ url, mediaType: "image/png", filename: "x.png" }]),
      FULL,
    );
    expect(messages[0]!.content).toContain("no longer available");
  });
});

describe("downloadAttachments", () => {
  const request = (url: string) => [{ url: new URL(url), isUrlSupportedByModel: false }];

  it("reads stored files and nothing else", async () => {
    const { url } = await add("a.png", PNG);
    const [file] = await downloadAttachments(request(url));
    expect(file?.mediaType).toBe("image/png");
    expect(Buffer.from(file!.data)).toEqual(PNG);
    await expect(downloadAttachments(request("http://127.0.0.1/secret"))).rejects.toThrow();
    await expect(downloadAttachments(request("file:///etc/passwd"))).rejects.toThrow();
  });
});

describe("validateMessageFileParts", () => {
  const check = (url: string) =>
    validateMessageFileParts({
      role: "user",
      parts: [{ type: "file", url, mediaType: "image/png", filename: "a.png" } as { type: string }],
    });

  it("only accepts files from the store", () => {
    expect(check(`hanoki-file://attachment/${"a".repeat(64)}`)).toBeNull();
    expect(check("http://127.0.0.1/a.png")).not.toBeNull();
    expect(check("hanoki-file://attachment/../../app.sqlite")).not.toBeNull();
  });
});

describe("readAttachment", () => {
  it("pages through and searches text", () => {
    const text = `${"a".repeat(20_000)}The Keeper. The keeper again.${"b".repeat(1_000)}KEEPER`;
    expect(readPage(text, 0).nextOffset).toBe(20_000);
    expect(readPage(text, 20_000).nextOffset).toBeNull();
    expect(readPage(text, 1e9).text).toBe("");
    const found = findMatches(text, "keeper");
    expect(found.mentions).toBe(3);
    expect(found.matches).toHaveLength(2);
    expect(found.matches[0]!.text).toContain("The Keeper.");
    expect(findMatches("a.b axb", "a.b").mentions).toBe(1);
  });
});

describe("deleteUnusedAttachments", () => {
  it("keeps files in messages, drafts and the last week", async () => {
    const used = await add("used.txt", Buffer.from("used"));
    const draft = await add("draft.txt", Buffer.from("draft"));
    const unused = await add("unused.txt", Buffer.from("unused"));
    const db = getAppDatabase();
    const settings = JSON.stringify({ chatDraftAttachments: { c1: [draft] } });
    const parts = JSON.stringify([{ type: "file", ...used }]);
    db.run(sql`insert into workspaces (id, name, settings, data, metadata, extensions, created_at, updated_at)
      values ('ws', 'W', ${settings}, '{}', '{}', '{}', 1, 1)`);
    db.run(sql`insert into items (id, workspace_id, type, title, data, metadata, extensions, created_at, updated_at)
      values ('c1', 'ws', 'chat', 'C', '{"settings":{}}', '{}', '{}', 1, 1)`);
    db.run(sql`insert into messages (id, item_id, role, parts, data, metadata, extensions, created_at, updated_at)
      values ('m1', 'c1', 'user', ${parts}, '{}', '{}', '{}', 1, 1)`);

    const path = (file: ChatAttachment) =>
      join(testDataDirectory, "attachments", getAttachmentId(file.url)!);
    expect(await deleteUnusedAttachments()).toBe(0);
    expect(existsSync(path(unused))).toBe(true);

    await deleteUnusedAttachments(Date.now() + 8 * 24 * 60 * 60 * 1000);
    expect([used, draft, unused].map((file) => existsSync(path(file)))).toEqual([
      true,
      true,
      false,
    ]);
    expect(readdirSync(join(testDataDirectory, "attachments"))).toHaveLength(6);
  });
});

describe("files in notes", () => {
  it("stay for as long as a note shows them", async () => {
    const shown = await add("shown.txt", Buffer.from("shown"));
    const removed = await add("removed.txt", Buffer.from("removed"));
    getAppDatabase()
      .run(sql`insert into items (id, workspace_id, type, title, data, metadata, extensions, created_at, updated_at)
      values ('n1', 'ws', 'markdown', 'N', ${JSON.stringify({ content: `# N\n\n![a](${shown.url})` })}, '{}', '{}', 1, 1)`);
    await deleteUnusedAttachments(Date.now() + 8 * 24 * 60 * 60 * 1000);
    const isKept = (file: ChatAttachment) =>
      existsSync(join(testDataDirectory, "attachments", getAttachmentId(file.url)!));
    expect([shown, removed].map(isKept)).toEqual([true, false]);
  });
});

describe("importNoteFile", () => {
  const convertImage = vi.fn(async (): Promise<Uint8Array | null> => Buffer.from("jpeg"));
  const keep = (name: string, data: Uint8Array, type?: string) =>
    importNoteFile(name, data, { detectMediaType: async () => type, convertImage });

  it("keeps files no model can read", async () => {
    const stored = await keep("song.mp3", Buffer.from([0, 1, 2, 255]), "audio/mpeg");
    expect(stored).toMatchObject({ filename: "song.mp3", mediaType: "audio/mpeg" });
    expect(await keep("data.bin", Buffer.from([0, 1, 2, 254]))).toMatchObject({
      mediaType: "application/octet-stream",
    });
    await expect(keep("empty.txt", new Uint8Array())).rejects.toThrow("is empty");
  });

  it("turns an iPhone photo into one the app can draw, or keeps it as it is", async () => {
    expect(await keep("IMG.heic", Buffer.from([0, 9]), "image/heic")).toMatchObject({
      mediaType: "image/jpeg",
    });
    convertImage.mockResolvedValueOnce(null);
    expect(await keep("IMG.heic", Buffer.from([0, 9]), "image/heic")).toMatchObject({
      mediaType: "image/heic",
    });
  });

  it("reads the text of a note's file once a message uses it", async () => {
    const data = pdf("from a note");
    const kept = await keep("a.pdf", data);
    const calls = parse.mock.calls.length;
    expect(await add("a.pdf", data)).toMatchObject({ url: kept.url });
    expect(parse.mock.calls.length).toBe(calls + 1);
  });
});
