import type { FileUIPart } from "ai";

/**
 * Files attached to messages. A message holds a normal AI SDK file part whose URL points into
 * Hanoki's own store (`hanoki-file://attachment/<id>`), so messages, drafts and request logs never
 * carry the bytes. The main process reads the file when a model or the app needs it.
 */
export const ATTACHMENT_SCHEME = "hanoki-file";
const ATTACHMENT_URL_PREFIX = `${ATTACHMENT_SCHEME}://attachment/`;
const ATTACHMENT_ID = /^[a-f0-9]{64}$/;

export const MAX_ATTACHMENT_BYTES = 32 * 1024 * 1024;
/** Notes also keep videos and sound. */
export const MAX_NOTE_FILE_BYTES = 200 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 20;

export const IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const PDF_MEDIA_TYPE = "application/pdf";
export const TEXT_MEDIA_TYPE = "text/plain";

/** Office formats Hanoki reads, by extension. */
export const DOCUMENT_MEDIA_TYPES = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  epub: "application/epub+zip",
  rtf: "application/rtf",
} as const;
export type DocumentFormat = keyof typeof DOCUMENT_MEDIA_TYPES;

const STORED_MEDIA_TYPES = new Set<string>([
  ...IMAGE_MEDIA_TYPES,
  PDF_MEDIA_TYPE,
  TEXT_MEDIA_TYPE,
  ...Object.values(DOCUMENT_MEDIA_TYPES),
]);

/** A file added to a message being written. */
export interface ChatAttachment {
  url: string;
  mediaType: string;
  filename: string;
  /** A PDF with no text inside, such as a scan: only models that open PDFs can read it. */
  hasNoText?: true;
}

/** A file kept for a note: any kind, not only what a model can read. */
export interface StoredNoteFile {
  url: string;
  mediaType: string;
  filename: string;
}

export function toAttachmentUrl(id: string): string {
  return `${ATTACHMENT_URL_PREFIX}${id}`;
}

/** The stored file a URL points to, or null when it isn't one of ours. */
export function getAttachmentId(url: unknown): string | null {
  if (typeof url !== "string" || !url.startsWith(ATTACHMENT_URL_PREFIX)) return null;
  const id = url.slice(ATTACHMENT_URL_PREFIX.length);
  return ATTACHMENT_ID.test(id) ? id : null;
}

export function isAttachmentId(value: unknown): value is string {
  return typeof value === "string" && ATTACHMENT_ID.test(value);
}

export function isImageAttachment(file: { mediaType: string }): boolean {
  return file.mediaType.startsWith("image/");
}

export function isChatAttachment(value: unknown): value is ChatAttachment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    getAttachmentId(record.url) !== null &&
    typeof record.mediaType === "string" &&
    STORED_MEDIA_TYPES.has(record.mediaType) &&
    typeof record.filename === "string" &&
    record.filename.length > 0 &&
    record.filename.length <= 255 &&
    (record.hasNoText === undefined || record.hasNoText === true)
  );
}

export function toFileParts(attachments: readonly ChatAttachment[]): FileUIPart[] {
  return attachments.map(({ url, mediaType, filename }) => ({
    type: "file",
    url,
    mediaType,
    filename,
  }));
}

export function getAttachmentParts(message: { parts: readonly { type: string }[] }): FileUIPart[] {
  return message.parts.filter(
    (part): part is FileUIPart =>
      part.type === "file" && getAttachmentId((part as FileUIPart).url) !== null,
  );
}

export function getAttachmentName(part: { filename?: string }): string {
  return part.filename || "Untitled file";
}

/**
 * A file part from the app must point into Hanoki's store. Anything else is refused: the model
 * request would otherwise fetch whatever address a message names.
 */
export function validateMessageFileParts(message: {
  role: string;
  parts: readonly { type: string }[];
}): string | null {
  if (message.role !== "user") return null;
  const files = message.parts.filter((part): part is FileUIPart => part.type === "file");
  if (files.length > MAX_ATTACHMENTS_PER_MESSAGE) {
    return `A message can have up to ${MAX_ATTACHMENTS_PER_MESSAGE} files.`;
  }
  return files.every((part) => isChatAttachment({ ...part, filename: getAttachmentName(part) }))
    ? null
    : "A message has a file Hanoki didn't store.";
}

/** Names for a message with files but no words, where it needs a line of text. */
export function getAttachmentNames(message: { parts: readonly { type: string }[] }): string {
  return getAttachmentParts(message).map(getAttachmentName).join(", ");
}

/** The names in one line: all of up to three, otherwise the first two and how many more. */
export function summarizeAttachmentNames(names: readonly string[]): {
  shown: number;
  more: number;
} {
  return names.length <= 3
    ? { shown: names.length, more: 0 }
    : { shown: 2, more: names.length - 2 };
}
