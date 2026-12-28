import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asSchema } from "ai";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { downloadFile } from "./download-file";
import { applyFileEdits, editComputerFile } from "./edit-computer-file";
import { createFileTools } from "./file-tools";

const directory = realpathSync(mkdtempSync(join(tmpdir(), "hanoki-file-tools-")));
let server: Server;
let origin = "";

function file(name: string, content: string | Buffer): string {
  const target = join(directory, name);
  writeFileSync(target, content);
  return target;
}

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === "/moved") {
      response.writeHead(302, { Location: "/photo" }).end();
    } else if (request.url === "/photo") {
      response.writeHead(200, { "Content-Type": "image/png; charset=binary" }).end("picture");
    } else if (request.url === "/endless") {
      // No length given, so only counting what arrives can stop it.
      response.writeHead(200).write("x".repeat(600));
      response.end("x".repeat(600));
    } else {
      response.writeHead(404).end("no");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(directory, { recursive: true, force: true });
});

describe("applyFileEdits", () => {
  it("applies edits in order", () => {
    expect(
      applyFileEdits("The sea was calm.", [
        { oldText: "calm", newText: "grey" },
        { oldText: "was grey", newText: "turned grey" },
      ]),
    ).toBe("The sea turned grey.");
  });

  it("treats replacement patterns as plain text", () => {
    expect(applyFileEdits("cost", [{ oldText: "cost", newText: "$& $1" }])).toBe("$& $1");
  });

  it("refuses text that is missing or appears twice", () => {
    expect(() => applyFileEdits("a b a", [{ oldText: "c", newText: "" }])).toThrow("isn't in");
    expect(() => applyFileEdits("a b a", [{ oldText: "a", newText: "" }])).toThrow(
      "more than once",
    );
  });

  it("keeps Windows line endings", () => {
    expect(applyFileEdits("one\r\ntwo\r\n", [{ oldText: "one\ntwo", newText: "1\n2" }])).toBe(
      "1\r\n2\r\n",
    );
  });
});

describe("editComputerFile", () => {
  it("saves nothing when one of the edits doesn't fit", async () => {
    const path = file("draft.txt", "First. Second.");
    await expect(
      editComputerFile(path, [
        { oldText: "First", newText: "1st" },
        { oldText: "Third", newText: "3rd" },
      ]),
    ).rejects.toThrow("edit 2");
    expect(await readFile(path, "utf8")).toBe("First. Second.");
  });

  it("keeps a byte order mark", async () => {
    const path = file("bom.txt", "\uFEFFhello");
    await editComputerFile(path, [{ oldText: "hello", newText: "bye" }]);
    expect(await readFile(path, "utf8")).toBe("\uFEFFbye");
  });

  it("refuses links, documents and older encodings", async () => {
    const edits = [{ oldText: "a", newText: "b" }];
    const link = join(directory, "link.txt");
    symlinkSync(file("private.txt", "a"), link);
    await expect(editComputerFile(link, edits)).rejects.toThrow("This is a link");
    await expect(editComputerFile(file("a.pdf", "%PDF-1.7 a"), edits)).rejects.toThrow(
      "plain text",
    );
    const latin = file("latin.txt", Buffer.from([0x61, 0xe9]));
    await expect(editComputerFile(latin, edits)).rejects.toThrow("encoding");
  });
});

describe("downloadFile", () => {
  it("follows redirects and makes the folder", async () => {
    const filePath = join(directory, "new", "photo.png");
    expect(await downloadFile({ url: `${origin}/moved`, filePath })).toEqual({
      path: filePath,
      url: `${origin}/photo`,
      bytes: 7,
      mediaType: "image/png",
    });
    expect(await readFile(filePath, "utf8")).toBe("picture");
  });

  it("never replaces a file", async () => {
    const filePath = file("kept.png", "mine");
    await expect(downloadFile({ url: `${origin}/photo`, filePath })).rejects.toThrow(
      "already exists",
    );
    expect(await readFile(filePath, "utf8")).toBe("mine");
  });

  it("leaves nothing behind when it fails", async () => {
    const filePath = join(directory, "none.bin");
    await expect(downloadFile({ url: `${origin}/missing`, filePath })).rejects.toThrow("404");
    await expect(
      downloadFile({ url: `${origin}/endless`, filePath, maxBytes: 1000 }),
    ).rejects.toThrow("wasn't saved");
    await expect(stat(filePath)).rejects.toThrow();
  });
});

describe("file tool input", () => {
  const tools = createFileTools({ fileSupport: { images: true, pdf: true } });

  it.each([
    ["terminalWriteFile", { path: "notes.txt", content: "" }, "full path"],
    ["terminalWriteFile", { path: "~/notes.txt" }, "contents"],
    ["terminalEditFile", { path: "~/notes.txt", edits: [] }, "between 1 and"],
    ["terminalEditFile", { path: "~/a", edits: [{ oldText: "", newText: "a" }] }, "isn't empty"],
    ["terminalDownloadFile", { path: "~/a", url: "file:///etc/passwd" }, "http"],
  ] as const)("refuses a bad %s call before the user is asked", async (name, input, message) => {
    const result = await asSchema(tools[name].inputSchema as never).validate?.(input);
    expect(result).toMatchObject({ success: false });
    expect(String((result as { error?: Error }).error)).toContain(message);
  });
});
