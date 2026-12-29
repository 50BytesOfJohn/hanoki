import { openAsBlob } from "node:fs";
import { fileTypeFromBlob, fileTypeFromBuffer, type FileTypeResult } from "file-type";

import type { ShownMediaKind } from "@shared/chat/media";

/** Enough of a file to tell what it is, and usually how large a picture is. */
export const HEAD_BYTES = 256 * 1024;

/** Pictures the app can draw. Others, such as HEIC, need converting first. */
const DRAWABLE = new Set([
  "image/png",
  "image/apng",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
  "image/x-icon",
  "image/svg+xml",
]);

export function isDrawable(mediaType: string): boolean {
  return DRAWABLE.has(mediaType);
}

export function getMediaKind(mediaType: string | undefined): ShownMediaKind {
  if (mediaType?.startsWith("image/")) return "image";
  if (mediaType?.startsWith("video/")) return "video";
  if (mediaType?.startsWith("audio/")) return "audio";
  return "file";
}

/** What a file is, from its content: names and servers are often wrong. */
export async function detectFileMediaType(
  filePath: string,
  head: Uint8Array,
): Promise<string | undefined> {
  if (isSvg(head)) return "image/svg+xml";
  // Not `fileTypeFromFile`: it loads `strtok3` by an import Vite can't see, so the packaged app,
  // which has no `node_modules`, fails on every file.
  return normalize(await fileTypeFromBlob(await openAsBlob(filePath)));
}

export async function detectMediaType(head: Uint8Array): Promise<string | undefined> {
  return isSvg(head) ? "image/svg+xml" : normalize(await fileTypeFromBuffer(head));
}

function normalize(type: FileTypeResult | undefined): string | undefined {
  // `; codecs=opus` and the like say nothing the player needs.
  return type?.mime.split(";")[0];
}

function isSvg(head: Uint8Array): boolean {
  const start = new TextDecoder().decode(head.subarray(0, 4096));
  return /^\uFEFF?\s*(?:<\?xml[^>]*>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>]*>\s*)*<svg[\s>]/i.test(
    start,
  );
}
