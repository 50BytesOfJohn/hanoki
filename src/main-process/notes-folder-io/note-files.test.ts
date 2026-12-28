import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toAttachmentUrl } from "@shared/chat/attachments";
import { createFileImporter, planExportedFiles, writeExportedFiles } from "./note-files";

const A = "a".repeat(64);
const B = "b".repeat(64);
let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hanoki-note-files-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("exporting files", () => {
  it("copies each file once and links notes to the copy", async () => {
    await writeFile(join(root, A), "picture");
    await writeFile(join(root, B), "report");
    const body = [
      `![My view|320](${toAttachmentUrl(A)} "A caption")`,
      `[Q1 (final).pdf](${toAttachmentUrl(B)})`,
      `\`![x](${toAttachmentUrl(A)})\``,
      `\`\`\`\n![x](${toAttachmentUrl(A)})\n\`\`\``,
      `![gone](${toAttachmentUrl("c".repeat(64))})`,
    ].join("\n\n");
    const { plan, copies } = await planExportedFiles(
      {
        directories: ["Attachments"],
        files: [
          { relativePath: "Attachments/Trip.md", body },
          { relativePath: "Home.md", body: `![](${toAttachmentUrl(A)})` },
        ],
        skippedNonMarkdownCount: 0,
      },
      {
        getStored: async (id) =>
          id === A
            ? { id, mediaType: "image/png", size: 7 }
            : id === B
              ? { id, mediaType: "application/pdf", size: 6 }
              : null,
        getPath: (id) => join(root, id),
      },
    );
    expect(plan.files[0]!.body.split("\n\n")).toEqual([
      `![My view|320](../attachments-2/My%20view.png "A caption")`,
      `[Q1 (final).pdf](../attachments-2/Q1%20%28final%29.pdf)`,
      ...body.split("\n\n").slice(2),
    ]);
    expect(plan.files[1]!.body).toBe("![](attachments-2/My%20view.png)");
    await writeExportedFiles(join(root, "out"), copies);
    expect(await readFile(join(root, "out/attachments-2/Q1 (final).pdf"), "utf8")).toBe("report");
  });
});

describe("importing files", () => {
  it("brings in what notes show, only from inside the folder", async () => {
    await mkdir(join(root, "img"));
    await writeFile(join(root, "img/My view.png"), "picture");
    await writeFile(join(root, "plan.pdf"), "plan");
    const importFile = vi.fn(async (filename: string) => ({
      url: toAttachmentUrl(filename.endsWith("png") ? A : B),
      mediaType: filename.endsWith("png") ? "image/png" : "application/pdf",
      filename,
    }));
    const files = createFileImporter({
      root,
      available: ["img/My view.png", "plan.pdf"],
      importFile,
    });
    const rewrite = (markdown: string) => files.rewrite(markdown, "trips");
    expect(await rewrite(`![v](../img/My%20view.png "Hi")`)).toBe(
      `![v](${toAttachmentUrl(A)} "Hi")`,
    );
    expect(await rewrite("![v](<../img/My view.png>)")).toBe(`![v](${toAttachmentUrl(A)})`);
    expect(await rewrite("![[My view.png|300]] and ![[plan.pdf]]")).toBe(
      `![|300](${toAttachmentUrl(A)}) and [plan.pdf](${toAttachmentUrl(B)})`,
    );
    for (const untouched of [
      "![w](https://example.com/My%20view.png)",
      "![p](../../../etc/passwd)",
      "![p](/etc/passwd)",
      "`![[plan.pdf]]`",
      "~~~\n![[plan.pdf]]\n~~~",
      "[Other](Other.md) and ![[Other]]",
    ]) {
      expect(await rewrite(untouched)).toBe(untouched);
    }
    expect(importFile).toHaveBeenCalledTimes(2);
  });
});
