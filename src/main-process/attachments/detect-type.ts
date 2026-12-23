import path from "node:path";

import {
  DOCUMENT_MEDIA_TYPES,
  PDF_MEDIA_TYPE,
  TEXT_MEDIA_TYPE,
  type DocumentFormat,
} from "@shared/chat/attachments";

export type DetectedFile =
  | { kind: "image"; mediaType: string }
  | { kind: "pdf"; mediaType: string }
  | { kind: "document"; mediaType: string; format: DocumentFormat }
  | { kind: "text"; mediaType: string; text: string };

/**
 * What a file is, from its content. The name only tells apart the office formats, which are all
 * zip archives; a renamed file is still read as what it is, and nothing trusts the name to open it.
 * Null when Hanoki can't read it.
 */
export function detectFile(name: string, bytes: Uint8Array): DetectedFile | null {
  const image = detectImage(bytes);
  if (image) return { kind: "image", mediaType: image };
  if (startsWith(bytes, "%PDF-")) return { kind: "pdf", mediaType: PDF_MEDIA_TYPE };

  const extension = path.extname(name).slice(1).toLowerCase();
  if (startsWith(bytes, "PK\u0003\u0004")) {
    return extension !== "rtf" && isDocumentFormat(extension) ? toDocument(extension) : null;
  }
  if (startsWith(bytes, "{\\rtf")) return toDocument("rtf");

  const text = decodeText(bytes);
  return text === null ? null : { kind: "text", mediaType: TEXT_MEDIA_TYPE, text };
}

function toDocument(format: DocumentFormat): DetectedFile {
  return { kind: "document", mediaType: DOCUMENT_MEDIA_TYPES[format], format };
}

function isDocumentFormat(value: string): value is DocumentFormat {
  return Object.hasOwn(DOCUMENT_MEDIA_TYPES, value);
}

function detectImage(bytes: Uint8Array): string | null {
  if (startsWith(bytes, "\u0089PNG\r\n\u001a\n")) return "image/png";
  if (startsWith(bytes, "\u00ff\u00d8\u00ff")) return "image/jpeg";
  if (startsWith(bytes, "GIF87a") || startsWith(bytes, "GIF89a")) return "image/gif";
  if (startsWith(bytes, "RIFF") && startsWith(bytes.subarray(8), "WEBP")) return "image/webp";
  return null;
}

function startsWith(bytes: Uint8Array, signature: string): boolean {
  if (bytes.length < signature.length) return false;
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[index] !== signature.charCodeAt(index)) return false;
  }
  return true;
}

function decodeText(bytes: Uint8Array): string | null {
  if (startsWith(bytes, "\u00ff\u00fe")) return new TextDecoder("utf-16le").decode(bytes);
  if (startsWith(bytes, "\u00fe\u00ff")) return new TextDecoder("utf-16be").decode(bytes);
  if (hasControlBytes(bytes)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Western text files, such as a CSV saved by a spreadsheet app.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Text has no control characters besides tabs, line and page breaks, and escape codes in logs. */
function hasControlBytes(bytes: Uint8Array): boolean {
  return bytes.some((byte) => byte < 32 && !(byte >= 9 && byte <= 13) && byte !== 27);
}
