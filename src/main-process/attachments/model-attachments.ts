import type {
  Experimental_DownloadFunction as DownloadFunction,
  FilePart,
  ModelMessage,
  TextPart,
} from "ai";

import {
  getAttachmentId,
  getAttachmentName,
  isImageAttachment,
  PDF_MEDIA_TYPE,
} from "@shared/chat/attachments";
import type { ModelFileSupport } from "@shared/models/file-support";
import { getStoredAttachment, readAttachmentBytes, readAttachmentText } from "./store";

/** The strictest limits among providers that take PDFs; longer ones are sent as text. */
const MAX_NATIVE_PDF_PAGES = 100;
const MAX_NATIVE_PDF_BYTES = 20 * 1024 * 1024;

const MAX_FILE_CHARS = 120_000;
const MIN_FILE_CHARS = 8_000;
const DEFAULT_CONTEXT_TOKENS = 128_000;

export interface AttachmentTarget {
  support: ModelFileSupport;
  /** The model's context window in tokens, when known. */
  contextLength: number | null;
  /** The request carries the readAttachment tool, for the rest of long files. */
  canReadMore: boolean;
}

export interface PreparedAttachments {
  messages: ModelMessage[];
  /** Files whose text didn't fit whole, by id. */
  shortened: Map<string, string>;
}

/**
 * Turns attached files into what this model can take. Pictures and PDFs it supports stay file
 * parts, still by URL (`downloadAttachments` reads them); documents, and PDFs it can't open, become
 * their text; a picture it can't see becomes a note that says so, so the model can tell the user
 * instead of guessing. Runs per model, because workflow steps can each use another.
 */
export async function prepareAttachments(
  messages: readonly ModelMessage[],
  target: AttachmentTarget,
): Promise<PreparedAttachments> {
  const shortened = new Map<string, string>();
  const maxChars = getMaxFileChars(messages, target.contextLength);
  const prepared = await Promise.all(
    messages.map(async (message): Promise<ModelMessage> => {
      if (message.role !== "user" || typeof message.content === "string") return message;
      if (!message.content.some((part) => getPartAttachmentId(part))) return message;
      const content = await Promise.all(
        message.content.map(async (part) => {
          const id = getPartAttachmentId(part);
          return id && part.type === "file"
            ? preparePart(part, id, { ...target, maxChars, shortened })
            : part;
        }),
      );
      // Servers that only take text expect one string.
      return content.every((part): part is TextPart => part.type === "text")
        ? { ...message, content: content.map((part) => part.text).join("\n\n") }
        : { ...message, content };
    }),
  );
  return { messages: prepared, shortened };
}

/** Reads stored files for the AI SDK. No other address is ever fetched. */
export const downloadAttachments: DownloadFunction = (requests) =>
  Promise.all(
    requests.map(async ({ url, isUrlSupportedByModel }) => {
      const id = getAttachmentId(url.href);
      if (!id) {
        // The provider fetches a web address itself when it can.
        if (isUrlSupportedByModel && url.protocol === "https:") return null;
        throw new Error("A message links to a file outside Hanoki, so it wasn't sent.");
      }
      const stored = await getStoredAttachment(id);
      if (!stored) throw new Error("An attached file is no longer in Hanoki.");
      return { data: await readAttachmentBytes(id), mediaType: stored.mediaType };
    }),
  );

function getPartAttachmentId(part: { type: string }): string | null {
  if (part.type !== "file") return null;
  const { data } = part as FilePart;
  if (data instanceof URL) return getAttachmentId(data.href);
  return typeof data === "object" && data !== null && "type" in data && data.type === "url"
    ? getAttachmentId(data.url.href)
    : null;
}

async function preparePart(
  part: FilePart,
  id: string,
  options: AttachmentTarget & { maxChars: number; shortened: Map<string, string> },
): Promise<FilePart | TextPart> {
  const name = toAttribute(getAttachmentName(part));
  const stored = await getStoredAttachment(id);
  if (!stored) return note(name, "This file is no longer available.");

  if (isImageAttachment(stored)) {
    return options.support.images
      ? { ...part, mediaType: stored.mediaType }
      : note(name, "This is a picture, and you can't see pictures. Say so if it matters here.");
  }
  const isPdf = stored.mediaType === PDF_MEDIA_TYPE;
  const fitsNatively =
    (stored.pages ?? 0) <= MAX_NATIVE_PDF_PAGES && stored.size <= MAX_NATIVE_PDF_BYTES;
  if (isPdf && options.support.pdf && (fitsNatively || !stored.textLength)) {
    return { ...part, mediaType: stored.mediaType };
  }
  if (!stored.textLength) {
    return note(
      name,
      "This PDF has no text in it, only pictures of pages, and you can't open those. Say so.",
    );
  }

  const text = await readAttachmentText(id);
  const pages = stored.pages ? ` pages="${stored.pages}"` : "";
  if (text.length <= options.maxChars) {
    return { type: "text", text: `<file name="${name}"${pages}>\n${text}\n</file>` };
  }
  options.shortened.set(id, getAttachmentName(part));
  const shown = text.slice(0, options.maxChars);
  const rest = options.canReadMore
    ? `Use readAttachment with id "${id}" to read or search the rest.`
    : "The rest was left out because the file is long. Say so if it matters here.";
  return {
    type: "text",
    text: `<file name="${name}"${pages}>\n${shown}\n[This is the first ${shown.length} of ${text.length} characters. ${rest}]\n</file>`,
  };
}

/**
 * How much of each file goes in: up to about half the model's context for all of them together,
 * at roughly four characters a token.
 */
function getMaxFileChars(messages: readonly ModelMessage[], contextLength: number | null): number {
  const files = messages
    .flatMap((message): readonly { type: string }[] =>
      message.role === "user" && typeof message.content !== "string" ? message.content : [],
    )
    .filter((part) => getPartAttachmentId(part) && !isImageAttachment(part as FilePart)).length;
  const budget = ((contextLength ?? DEFAULT_CONTEXT_TOKENS) * 4) / 2;
  return Math.floor(
    Math.min(MAX_FILE_CHARS, Math.max(MIN_FILE_CHARS, budget / Math.max(files, 1))),
  );
}

function note(name: string, text: string): TextPart {
  return { type: "text", text: `<file name="${name}">\n[${text}]\n</file>` };
}

function toAttribute(name: string): string {
  return name.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}
