import type { DocumentFormat } from "@shared/chat/attachments";

export type ParseRequest = { format: DocumentFormat | "pdf"; data: Uint8Array };
export type ParsedDocument = { text: string; pages?: number };

/** The text of a document as a model should read it: Markdown, or pages for a PDF. */
export async function parseDocument({ format, data }: ParseRequest): Promise<ParsedDocument> {
  return format === "pdf" ? parsePdf(data) : parseOfficeDocument(format, data);
}

async function parsePdf(data: Uint8Array): Promise<ParsedDocument> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const { text, totalPages } = await extractText(pdf);
  const pages = text.map((page) => page.trim());
  return {
    // Page marks let a model say where something is. A PDF without any text stays empty.
    text: pages.some((page) => page.length > 0)
      ? pages.map((page, index) => `[Page ${index + 1}]\n${page}`).join("\n\n")
      : "",
    pages: totalPages,
  };
}

async function parseOfficeDocument(
  format: DocumentFormat,
  data: Uint8Array,
): Promise<ParsedDocument> {
  const { parseOffice } = await import("officeparser");
  const document = await parseOffice(Buffer.from(data), {
    fileType: format,
    ignoreSlideMasters: true,
  });
  const { value } = await document.to("md", {
    includeImages: "none",
    generateIds: false,
    mdConfig: { fallbackToHtml: false },
  });
  return { text: cleanMarkdown(String(value)) };
}

/** Leaves out what only a Markdown renderer needs: the front matter and heading anchors. */
function cleanMarkdown(markdown: string): string {
  return markdown
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/[ \t]*\{#[^}\n]+\}[ \t]*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
