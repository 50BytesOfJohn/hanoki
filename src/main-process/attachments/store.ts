import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";

import {
  isAttachmentId,
  MAX_ATTACHMENT_BYTES,
  toAttachmentUrl,
  type ChatAttachment,
} from "@shared/chat/attachments";
import { getAppDatabase } from "../db/database";
import { AppError } from "../ipc/core/errors";
import { getUserDataDirectory } from "../system/paths";
import { detectFile, type DetectedFile } from "./detect-type";
import type { ParsedDocument, ParseRequest } from "./parse-document";

/** What the store knows about a file, kept beside it as JSON. */
export interface StoredAttachment {
  id: string;
  mediaType: string;
  size: number;
  pages?: number;
  /** Length of the text read from it; absent for images, 0 when it has none. */
  textLength?: number;
}

export type ParseDocumentFn = (request: ParseRequest) => Promise<ParsedDocument>;

const UNUSED_FILE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

function getDirectory(): string {
  return path.join(getUserDataDirectory(), "attachments");
}

/** Ids come from messages, so they are checked here again before they become a path. */
function getPath(id: string, suffix = ""): string {
  if (!isAttachmentId(id)) throw AppError.badRequest("Invalid attachment.");
  return path.join(getDirectory(), `${id}${suffix}`);
}

/**
 * Stores a file once per content and reads its text, so sending never waits for parsing. Files
 * Hanoki can't read are refused here, where the user can still do something about it.
 */
export async function importAttachment(
  name: string,
  data: Uint8Array,
  parse: ParseDocumentFn,
): Promise<ChatAttachment> {
  const filename = toFilename(name);
  if (data.byteLength === 0) throw AppError.badRequest(`“${filename}” is empty.`);
  if (data.byteLength > MAX_ATTACHMENT_BYTES) {
    throw AppError.badRequest(
      `“${filename}” is larger than ${MAX_ATTACHMENT_BYTES / 1024 / 1024} MB.`,
    );
  }
  const detected = detectFile(filename, data);
  if (!detected) throw AppError.badRequest(getUnsupportedMessage(filename));

  const id = createHash("sha256")
    .update(detected.mediaType)
    .update("\0")
    .update(data)
    .digest("hex");
  const stored = (await touchStored(id)) ?? (await saveFile(id, filename, detected, data, parse));
  return toChatAttachment(stored, filename);
}

/** A stored file for another message. It counts as just used, as its first message may go. */
export async function reuseAttachment(id: string, name: string): Promise<ChatAttachment> {
  const filename = toFilename(name);
  const stored = await touchStored(id);
  if (!stored) throw AppError.notFound(`“${filename}” is no longer in Hanoki.`);
  return toChatAttachment(stored, filename);
}

function toChatAttachment(stored: StoredAttachment, filename: string): ChatAttachment {
  return {
    url: toAttachmentUrl(stored.id),
    mediaType: stored.mediaType,
    filename,
    ...(stored.textLength === 0 ? { hasNoText: true as const } : {}),
  };
}

async function saveFile(
  id: string,
  filename: string,
  detected: DetectedFile,
  data: Uint8Array,
  parse: ParseDocumentFn,
): Promise<StoredAttachment> {
  const parsed = await readText(filename, detected, data, parse);
  const stored: StoredAttachment = {
    id,
    mediaType: detected.mediaType,
    size: data.byteLength,
    ...(parsed ? { textLength: parsed.text.length } : {}),
    ...(parsed?.pages ? { pages: parsed.pages } : {}),
  };
  await mkdir(getDirectory(), { recursive: true });
  await writeWhole(getPath(id), data);
  if (parsed) await writeWhole(getPath(id, ".txt"), parsed.text);
  // Last, because a file counts as stored once this exists.
  await writeWhole(getPath(id, ".json"), JSON.stringify(stored));
  return stored;
}

async function readText(
  filename: string,
  detected: DetectedFile,
  data: Uint8Array,
  parse: ParseDocumentFn,
): Promise<ParsedDocument | null> {
  if (detected.kind === "image") return null;
  if (detected.kind === "text") {
    if (!detected.text.trim()) throw AppError.badRequest(`“${filename}” has no text in it.`);
    return { text: detected.text };
  }
  try {
    const parsed = await parse({
      format: detected.kind === "pdf" ? "pdf" : detected.format,
      data,
    });
    if (detected.kind === "document" && !parsed.text) {
      throw AppError.badRequest(`“${filename}” has no text in it.`);
    }
    return parsed;
  } catch (error) {
    if (error instanceof AppError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    console.warn("[attachments] Could not read a document.", { type: detected.mediaType, message });
    throw AppError.badRequest(
      /password|encrypt/i.test(message)
        ? `“${filename}” is protected with a password. Remove it and add the file again.`
        : `Hanoki couldn't read “${filename}”. The file may be damaged.`,
      { cause: error },
    );
  }
}

/** Written aside first, so a crash never leaves half a file under its final name. */
async function writeWhole(target: string, content: Uint8Array | string): Promise<void> {
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, content, { mode: 0o600 });
  await rename(temporary, target);
}

/** The stored file, marked as just used so the clean-up leaves it alone. */
async function touchStored(id: string): Promise<StoredAttachment | null> {
  const stored = await getStoredAttachment(id);
  if (!stored) return null;
  const now = new Date();
  await utimes(getPath(id, ".json"), now, now);
  return stored;
}

export async function getStoredAttachment(id: string): Promise<StoredAttachment | null> {
  try {
    const stored = JSON.parse(await readFile(getPath(id, ".json"), "utf8")) as StoredAttachment;
    return existsSync(getPath(id)) ? stored : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function readAttachmentBytes(id: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await readFile(getPath(id)));
}

export async function readAttachmentText(id: string): Promise<string> {
  return readFile(getPath(id, ".txt"), "utf8");
}

/**
 * Removes files no message or draft mentions any more. Recent ones stay: a message waiting in a
 * queue, or one whose deletion can still be undone, isn't saved anywhere yet.
 */
export async function deleteUnusedAttachments(now = Date.now()): Promise<number> {
  const directory = getDirectory();
  if (!existsSync(directory)) return 0;
  const used = listUsedIds();
  const expired = new Set<string>();
  const files = await readdir(directory);
  for (const file of files) {
    const id = file.slice(0, 64);
    if (!isAttachmentId(id) || used.has(id) || expired.has(id)) continue;
    const marker = files.includes(`${id}.json`) ? `${id}.json` : file;
    const { mtimeMs } = await stat(path.join(directory, marker));
    if (now - mtimeMs > UNUSED_FILE_GRACE_MS) expired.add(id);
  }
  for (const file of files) {
    if (expired.has(file.slice(0, 64))) await unlink(path.join(directory, file));
  }
  return expired.size;
}

function listUsedIds(): Set<string> {
  const rows = getAppDatabase().all<{ value: string }>(sql`
    select parts as value from messages where parts like '%hanoki-file:%'
    union all
    select settings as value from workspaces where settings like '%hanoki-file:%'
  `);
  const ids = new Set<string>();
  for (const { value } of rows) {
    for (const match of value.matchAll(/hanoki-file:\/\/attachment\/([a-f0-9]{64})/g)) {
      ids.add(match[1]!);
    }
  }
  return ids;
}

function toFilename(name: string): string {
  // Bidirectional and control characters could make a name read as something else.
  const clean = path
    .basename(name.replaceAll("\\", "/"))
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();
  if (clean.length <= 200) return clean || "Untitled file";
  const extension = path.extname(clean).slice(0, 20);
  return `${clean.slice(0, 200 - extension.length)}${extension}`;
}

function getUnsupportedMessage(filename: string): string {
  const extension = path.extname(filename).slice(1).toLowerCase();
  const newer: Record<string, string> = { doc: "docx", xls: "xlsx", ppt: "pptx" };
  if (newer[extension]) {
    return `Hanoki can't read old .${extension} files. Save “${filename}” as .${newer[extension]} and add it again.`;
  }
  if (extension === "heic" || extension === "heif") {
    return `Hanoki can't read HEIC photos. Save “${filename}” as JPEG and add it again.`;
  }
  return `Hanoki can't read “${filename}”. You can add photos, PDFs, documents and text files.`;
}
