import type { Stats } from "node:fs";
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import type { ToolResultPart } from "ai";

import {
  getAttachmentId,
  isImageAttachment,
  MAX_ATTACHMENT_BYTES,
  PDF_MEDIA_TYPE,
} from "@shared/chat/attachments";
import type { ModelFileSupport } from "@shared/models/file-support";
import { detectFile } from "../../attachments/detect-type";
import {
  getStoredAttachment,
  importAttachment,
  readAttachmentBytes,
  readAttachmentText,
  type ParseDocumentFn,
} from "../../attachments/store";
import { findMatches, readPage } from "./attachment-tools";

const PAGE_CHARS = 30_000;

export interface ReadComputerFileInput {
  path: string;
  offset?: number;
  search?: string;
}

export type ShrinkImageFn = (data: Uint8Array) => Promise<Uint8Array | null>;

export type ReadComputerFileOutput =
  | { path: string; content: string; length: number; offset: number; nextOffset: number | null }
  | ({ path: string; length: number; search: string } & ReturnType<typeof findMatches>)
  /** A picture, or a PDF without text: a copy is kept with the chat, as the original may go. */
  | { path: string; url: string; mediaType: string };

/** Refuses what isn't the plain file the user was shown. */
export async function statComputerFile(filePath: string): Promise<Stats> {
  const info = await lstat(filePath);
  if (info.isSymbolicLink()) {
    // A link in a downloaded folder could point at something private under a harmless name.
    throw new Error(`This is a link to ${await realpath(filePath)}. Use that path instead.`);
  }
  if (!info.isFile()) {
    throw new Error("This isn't a file. List folders with a command, or ask which file is meant.");
  }
  return info;
}

/** Reads a file by its full path. The user has already approved exactly this path. */
export async function readComputerFile(
  input: ReadComputerFileInput,
  { parse, shrinkImage }: { parse: ParseDocumentFn; shrinkImage: ShrinkImageFn },
): Promise<ReadComputerFileOutput> {
  const filePath = path.normalize(input.path);
  const info = await statComputerFile(filePath);
  if (info.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(
      `This file is larger than ${MAX_ATTACHMENT_BYTES / 1024 ** 2} MB. Take the part you need with a command.`,
    );
  }

  const data = await readFile(filePath);
  const detected = detectFile(filePath, data);
  if (!detected) {
    throw new Error(
      "This kind of file can't be read here. If it can be converted or unpacked, do that with a command and read the result.",
    );
  }
  // Plain text isn't copied into Hanoki.
  if (detected.kind === "text") return toTextOutput(filePath, detected.text, input);

  if (detected.kind === "image") {
    const picture = await shrinkImage(data);
    if (!picture) throw new Error("This picture is too large. Make it smaller with a command.");
    const { url, mediaType } = await importAttachment(filePath, picture, parse);
    return { path: filePath, url, mediaType };
  }
  // Stored, so reading on in a long document doesn't parse it again.
  const { url, mediaType, hasNoText } = await importAttachment(filePath, data, parse);
  if (hasNoText) return { path: filePath, url, mediaType };
  return toTextOutput(filePath, await readAttachmentText(getAttachmentId(url)!), input);
}

function toTextOutput(
  filePath: string,
  text: string,
  { offset, search }: ReadComputerFileInput,
): ReadComputerFileOutput {
  const phrase = search?.trim();
  if (phrase) {
    return { path: filePath, length: text.length, search: phrase, ...findMatches(text, phrase) };
  }
  const page = readPage(text, offset ?? 0, PAGE_CHARS);
  return {
    path: filePath,
    content: page.text,
    length: text.length,
    offset: page.offset,
    nextOffset: page.nextOffset,
  };
}

/** The result as this model reads it, also when a chat goes on with another model. */
export async function toFileModelOutput(
  output: ReadComputerFileOutput,
  support: ModelFileSupport,
): Promise<ToolResultPart["output"]> {
  // Results from before files could be pictures have no url either.
  if (!("url" in output)) return { type: "json", value: output };
  const { mediaType } = output;
  const isPicture = isImageAttachment({ mediaType });
  if (isPicture ? !support.images : !support.pdf || mediaType !== PDF_MEDIA_TYPE) {
    return {
      type: "text",
      value: isPicture
        ? `${output.path} is a picture, and you can't see pictures opened this way. Tell the user; they can try adding it to a message.`
        : `${output.path} has no text in it, only pictures of pages, and you can't open those. Tell the user.`,
    };
  }
  const id = getAttachmentId(output.url);
  if (!id || !(await getStoredAttachment(id))) {
    return { type: "text", value: `${output.path} is no longer available.` };
  }
  const data = Buffer.from(await readAttachmentBytes(id)).toString("base64");
  return {
    type: "content",
    value: [
      { type: "text", text: output.path },
      {
        type: "file",
        mediaType,
        filename: path.basename(output.path),
        data: { type: "data", data },
      },
    ],
  };
}
