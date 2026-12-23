import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ParseDocumentFn } from "../../attachments/store";
import {
  readComputerFile,
  toFileModelOutput,
  type ReadComputerFileInput,
} from "./read-computer-file";

const directory = realpathSync(mkdtempSync(join(tmpdir(), "hanoki-read-file-")));
const dataDirectory = join(directory, "data");
const parse = vi.fn<ParseDocumentFn>(async ({ data }) => {
  const content = Buffer.from(data).toString().slice(9);
  return { text: content === "scan" ? "" : `[Page 1]\n${content}`, pages: 1 };
});
const shrinkImage = vi.fn(async (data: Uint8Array): Promise<Uint8Array | null> => data);
const read = (input: ReadComputerFileInput) => readComputerFile(input, { parse, shrinkImage });

function file(name: string, content: string | Buffer): string {
  const target = join(directory, name);
  writeFileSync(target, content);
  return target;
}

const ALL = { images: true, pdf: true };
const NONE = { images: false, pdf: false };

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = dataDirectory;
});

afterAll(() => {
  delete process.env["HANOKI_USER_DATA_DIR"];
  rmSync(directory, { recursive: true, force: true });
});

describe("readComputerFile", () => {
  it("reads text in parts without keeping a copy", async () => {
    const path = file("long.log", "a".repeat(30_000) + "the end");
    const first = await read({ path });
    expect(first).toMatchObject({ path, length: 30_007, nextOffset: 30_000 });
    expect(await read({ path, offset: 30_000 })).toMatchObject({
      content: "the end",
      nextOffset: null,
    });
    await expect(readdir(join(dataDirectory, "attachments"))).rejects.toThrow();
  });

  it("reads a document's text, parsing it once", async () => {
    const path = file("report.pdf", "%PDF-1.7 The ferry leaves at nine.");
    expect(await read({ path })).toMatchObject({
      content: "[Page 1]\nThe ferry leaves at nine.",
    });
    const calls = parse.mock.calls.length;
    expect(await read({ path, search: "FERRY" })).toMatchObject({ mentions: 1, search: "FERRY" });
    expect(parse.mock.calls.length).toBe(calls);
  });

  it("gives a picture to a model that can see it, and says so to one that can't", async () => {
    const path = file("map.png", Buffer.from("\u0089PNG\r\n\u001a\npicture", "latin1"));
    const output = await read({ path });
    expect(output).toMatchObject({ path, mediaType: "image/png" });
    rmSync(path);

    expect(await toFileModelOutput(output, ALL)).toMatchObject({
      type: "content",
      value: [{ type: "text" }, { type: "file", mediaType: "image/png", filename: "map.png" }],
    });
    const told = await toFileModelOutput(output, NONE);
    expect(told).toMatchObject({ type: "text", value: expect.stringContaining("can't see") });
  });

  it("sends a scanned PDF only to a model that opens PDFs", async () => {
    const output = await read({ path: file("scan.pdf", "%PDF-1.7 scan") });
    expect(await toFileModelOutput(output, ALL)).toMatchObject({ type: "content" });
    expect(await toFileModelOutput(output, { images: true, pdf: false })).toMatchObject({
      type: "text",
    });
  });

  it("names where a link leads instead of following it", async () => {
    const target = file("private.txt", "secret");
    const link = join(directory, "readme.txt");
    symlinkSync(target, link);
    await expect(read({ path: link })).rejects.toThrow(target);
  });

  it("explains what it can't read", async () => {
    await expect(read({ path: directory })).rejects.toThrow("isn't a file");
    await expect(read({ path: file("a.bin", Buffer.from([0, 1, 2])) })).rejects.toThrow(
      "can't be read here",
    );
    shrinkImage.mockResolvedValueOnce(null);
    const huge = file("huge.png", Buffer.from("\u0089PNG\r\n\u001a\nhuge", "latin1"));
    await expect(read({ path: huge })).rejects.toThrow("too large");
  });
});
