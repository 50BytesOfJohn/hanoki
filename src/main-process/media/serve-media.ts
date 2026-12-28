import { createReadStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import { Readable } from "node:stream";

import { detectFileMediaType, getMediaKind } from "./media-type";

/**
 * A picture, video or sound on this computer, for the app to draw or play. Answers with the part
 * asked for, which seeking needs. Null for any other kind of file.
 */
export async function serveMediaFile(
  filePath: string,
  range: string | null,
): Promise<Response | null> {
  const info = await stat(filePath).catch(() => null);
  if (!info?.isFile()) return null;
  const mediaType = await readMediaType(filePath).catch(() => undefined);
  if (!mediaType || getMediaKind(mediaType) === "file") return null;

  const headers = new Headers({
    "accept-ranges": "bytes",
    "cache-control": "no-cache",
    "content-type": mediaType,
    "x-content-type-options": "nosniff",
  });
  const part = parseRange(range, info.size);
  if (part === "invalid") {
    headers.set("content-range", `bytes */${info.size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = part ?? { start: 0, end: info.size - 1 };
  headers.set("content-length", String(end - start + 1));
  if (part) headers.set("content-range", `bytes ${start}-${end}/${info.size}`);
  const stream = createReadStream(filePath, { start, end });
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    status: part ? 206 : 200,
    headers,
  });
}

async function readMediaType(filePath: string): Promise<string | undefined> {
  const file = await open(filePath);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(4096), 0, 4096, 0);
    return await detectFileMediaType(filePath, buffer.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}

/** One `bytes=` range, which is all a player asks for. Anything else gets the whole file. */
export function parseRange(
  range: string | null,
  size: number,
): { start: number; end: number } | "invalid" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range?.trim() ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}
