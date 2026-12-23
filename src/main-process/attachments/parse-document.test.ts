import { describe, expect, it } from "vitest";
import { parseOffice } from "officeparser";

import { detectFile } from "./detect-type";
import { parseDocument } from "./parse-document";

const MARKDOWN =
  "# Characters\n\nMarta keeps the **lighthouse** in Łeba.\n\n| Name | Age |\n| --- | --- |\n| Marta | 61 |\n";

async function makeDocument(format: "docx" | "odt" | "rtf" | "xlsx"): Promise<Uint8Array> {
  const source = await parseOffice(Buffer.from(MARKDOWN), { fileType: "md" });
  const { value } = await source.to(format);
  return typeof value === "string" ? Buffer.from(value) : new Uint8Array(value as Uint8Array);
}

/** The smallest PDF with one line of text. */
function makePdf(text: string): Uint8Array {
  const content = `BT /F1 12 Tf 40 700 Td (${text}) Tj ET`;
  return Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${content.length}>>stream
${content}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`);
}

describe("parseDocument", () => {
  it.each(["docx", "odt", "rtf"] as const)("reads %s as Markdown", async (format) => {
    const { text } = await parseDocument({ format, data: await makeDocument(format) });
    expect(text).toContain("Characters");
    expect(text).toContain("Marta keeps the **lighthouse** in Łeba.");
    expect(text).toMatch(/\|\s*Marta\s*\|\s*61\s*\|/);
    expect(text).not.toMatch(/^---|\{#|<a /m);
  });

  it("reads a PDF page by page", async () => {
    const result = await parseDocument({ format: "pdf", data: makePdf("The keeper is Marta") });
    expect(result).toEqual({ text: "[Page 1]\nThe keeper is Marta", pages: 1 });
  });

  it("gives no text for a PDF without any", async () => {
    const result = await parseDocument({ format: "pdf", data: makePdf("") });
    expect(result).toEqual({ text: "", pages: 1 });
  });

  it("rejects a broken document", async () => {
    await expect(
      parseDocument({ format: "docx", data: Buffer.from("PK\u0003\u0004 not a zip") }),
    ).rejects.toThrow();
  });
});

describe("detectFile", () => {
  it("goes by content, not by name", async () => {
    expect(detectFile("photo.txt", Buffer.from("\u0089PNG\r\n\u001a\n...", "latin1"))).toEqual({
      kind: "image",
      mediaType: "image/png",
    });
    expect(detectFile("notes.png", Buffer.from("just words"))).toMatchObject({
      kind: "text",
      text: "just words",
    });
    expect(detectFile("report", makePdf("x"))?.kind).toBe("pdf");
    expect(detectFile("a.docx", await makeDocument("docx"))).toMatchObject({ format: "docx" });
  });

  it("refuses archives, macro documents and unknown binaries", () => {
    const zip = Buffer.from("PK\u0003\u0004rest", "latin1");
    expect(detectFile("a.zip", zip)).toBeNull();
    expect(detectFile("a.docm", zip)).toBeNull();
    expect(detectFile("a.rtf", zip)).toBeNull();
    expect(detectFile("a.bin", Buffer.from([1, 2, 3, 0]))).toBeNull();
  });

  it("reads text that isn't UTF-8", () => {
    expect(detectFile("a.csv", Buffer.from([0x63, 0x61, 0x66, 0xe9]))).toMatchObject({
      text: "café",
    });
    expect(
      detectFile(
        "a.txt",
        Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("żuk", "utf16le")]),
      ),
    ).toMatchObject({ text: "żuk" });
  });
});
