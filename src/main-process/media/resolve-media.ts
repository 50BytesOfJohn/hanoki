import { open, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MAX_ATTACHMENT_BYTES } from "@shared/chat/attachments";
import {
  isWebLink,
  toLocalMediaUrl,
  type ShowMediaOutput,
  type ShownMedia,
} from "@shared/chat/media";
import { readImageSize, readPlayableDetails } from "./media-details";
import {
  detectFileMediaType,
  detectMediaType,
  getMediaKind,
  HEAD_BYTES,
  isDrawable,
} from "./media-type";

const CONCURRENCY = 6;
const FETCH_TIMEOUT_MS = 20_000;
/** Pictures the attachment store takes, so the chat keeps its own copy. */
const STORABLE = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export interface MediaDeps {
  /** Keeps a copy of a picture and gives back its URL. */
  store: (name: string, data: Uint8Array) => Promise<string>;
  /** A picture the app can't draw as one it can, or null when this system can't convert it. */
  convertImage: (filePath: string) => Promise<Uint8Array | null>;
}

/** Works out what each path or link is. One that can't be shown doesn't hold up the others. */
export async function resolveMedia(
  sources: readonly string[],
  deps: MediaDeps,
  { allowFiles, abortSignal }: { allowFiles: boolean; abortSignal?: AbortSignal },
): Promise<ShowMediaOutput> {
  const unique = [...new Set(sources.map((source) => source.trim()).filter(Boolean))];
  const results: (ShownMedia | { source: string; error: string })[] = [];
  let next = 0;
  const work = async () => {
    while (next < unique.length) {
      abortSignal?.throwIfAborted();
      const index = next++;
      const source = unique[index]!;
      results[index] = await resolveOne(source, deps, allowFiles, abortSignal).catch((error) => ({
        source,
        error: describeError(error),
      }));
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, unique.length) }, work));
  abortSignal?.throwIfAborted();

  const output: ShowMediaOutput = { items: [], failed: [] };
  for (const result of results) {
    if ("error" in result) output.failed.push(result);
    else output.items.push(result);
  }
  return output;
}

async function resolveOne(
  source: string,
  deps: MediaDeps,
  allowFiles: boolean,
  abortSignal: AbortSignal | undefined,
): Promise<ShownMedia> {
  if (isWebLink(source)) return resolveLink(source, deps, abortSignal);
  if (!allowFiles) throw new Error("Files are turned off in this chat. Only web links work.");
  return resolveFile(toFullPath(source), deps);
}

function toFullPath(source: string): string {
  if (/^file:/i.test(source)) return fileURLToPath(source);
  const expanded = source.startsWith("~") ? path.join(homedir(), source.slice(1)) : source;
  if (!path.isAbsolute(expanded)) {
    throw new Error("Give a full path, starting with / or ~, or a web link.");
  }
  return path.normalize(expanded);
}

async function resolveFile(filePath: string, deps: MediaDeps): Promise<ShownMedia> {
  const info = await stat(filePath);
  if (!info.isFile()) throw new Error("This is a folder. Give the files in it.");
  const head = await readHead(filePath);
  const mediaType = await detectFileMediaType(filePath, head);
  const kind = getMediaKind(mediaType);
  const item: ShownMedia = {
    kind,
    source: filePath,
    name: path.basename(filePath),
    mediaType,
    bytes: info.size,
  };

  if (kind === "image") {
    if (!isDrawable(mediaType!)) {
      const converted = await deps.convertImage(filePath).catch(() => null);
      if (!converted) return { ...item, kind: "file" };
      const url = await deps.store(item.name, converted);
      return { ...item, url, ...readImageSize(converted) };
    }
    if (STORABLE.has(mediaType!) && info.size <= MAX_ATTACHMENT_BYTES) {
      const data = await readFile(filePath);
      return { ...item, url: await deps.store(item.name, data), ...readImageSize(data) };
    }
    return { ...item, url: toLocalMediaUrl(filePath), ...readImageSize(head) };
  }
  return kind === "video" || kind === "audio"
    ? addPlayableDetails({ ...item, kind, url: toLocalMediaUrl(filePath) }, deps)
    : item;
}

async function readHead(filePath: string): Promise<Uint8Array> {
  const file = await open(filePath);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

async function resolveLink(
  source: string,
  deps: MediaDeps,
  abortSignal: AbortSignal | undefined,
): Promise<ShownMedia> {
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const response = await fetch(source, {
    headers: {
      // Formats the store takes come first, for sites that choose by what a client accepts.
      accept: "image/webp,image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.8",
      // Some sites, Wikimedia among them, refuse Node's own name.
      "user-agent": "Mozilla/5.0 (compatible; Hanoki)",
    },
    signal: abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout,
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`The site answered with ${response.status}.`);
  }

  const reader = response.body.getReader();
  try {
    const head = await readUpTo(reader, HEAD_BYTES);
    const declared = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const isPage = declared === "text/html" || declared === "application/xhtml+xml";
    const mediaType = (await detectMediaType(head.data)) ?? declared;
    const kind = isPage ? "page" : getMediaKind(mediaType);
    const item: ShownMedia = {
      kind,
      source,
      name: getLinkName(source),
      mediaType,
      bytes: Number(response.headers.get("content-length")) || undefined,
    };

    if (kind === "image") {
      if (!isDrawable(mediaType!)) return { ...item, kind: "file" };
      const rest = STORABLE.has(mediaType!)
        ? await readUpTo(reader, MAX_ATTACHMENT_BYTES - head.data.byteLength + 1)
        : null;
      if (!rest?.done) return { ...item, url: source, ...readImageSize(head.data) };
      const data = Buffer.concat([head.data, rest.data]);
      return {
        ...item,
        bytes: data.byteLength,
        url: await deps.store(item.name, data),
        ...readImageSize(data),
      };
    }
    return kind === "video" || kind === "audio"
      ? await addPlayableDetails({ ...item, kind, url: source }, deps)
      : item;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Reads at least `limit` bytes, or everything there is. */
async function readUpTo(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  limit: number,
): Promise<{ data: Uint8Array; done: boolean }> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (length < limit) {
    const { value, done } = await reader.read();
    if (done) return { data: Buffer.concat(chunks), done: true };
    chunks.push(value);
    length += value.byteLength;
  }
  return { data: Buffer.concat(chunks), done: false };
}

function getLinkName(link: string): string {
  const url = new URL(link);
  const last = url.pathname.split("/").filter(Boolean).at(-1);
  if (!last) return url.hostname;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

async function addPlayableDetails(
  item: ShownMedia & { kind: "video" | "audio" },
  deps: MediaDeps,
): Promise<ShownMedia> {
  const { coverData, ...details } = await readPlayableDetails(item.kind, item.source);
  const cover = coverData ? await deps.store("Cover", coverData).catch(() => undefined) : undefined;
  return { ...item, ...details, cover };
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "This couldn't be shown.";
  const code = (error as NodeJS.ErrnoException).code;
  if (code === "ENOENT" || code === "ENOTDIR") return "There is no file at this path.";
  if (code === "EACCES" || code === "EPERM") return "Hanoki isn't allowed to open this file.";
  if (error.name === "TimeoutError") return "The site took too long to answer.";
  if (error.message === "fetch failed") return "The site couldn't be reached.";
  return error.message;
}
