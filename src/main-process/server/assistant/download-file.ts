import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, open, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { promisify } from "node:util";

const MAX_DOWNLOAD_BYTES = 1024 ** 3;
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000;

export interface DownloadResult {
  path: string;
  /** Where the file came from, after redirects. */
  url: string;
  bytes: number;
  mediaType: string | null;
}

/** Saves a file from the web under a new name. It never replaces a file that's already there. */
export async function downloadFile({
  url,
  filePath,
  abortSignal,
  maxBytes = MAX_DOWNLOAD_BYTES,
}: {
  url: string;
  filePath: string;
  abortSignal?: AbortSignal;
  maxBytes?: number;
}): Promise<DownloadResult> {
  const timeout = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const signal = abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout;
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`The download failed: the site answered with ${response.status}.`);
  }
  const tooLarge = () =>
    new Error(
      `This file is larger than ${Math.round(maxBytes / 1024 ** 2)} MB, so it wasn't saved.`,
    );
  if (Number(response.headers.get("content-length")) > maxBytes) {
    await response.body.cancel();
    throw tooLarge();
  }

  await mkdir(path.dirname(filePath), { recursive: true });
  // "wx" fails on anything that exists, links included, so there's no gap between check and write.
  const file = await open(filePath, "wx").catch(async (error: NodeJS.ErrnoException) => {
    await response.body?.cancel();
    if (error.code === "EEXIST") {
      throw new Error("A file with this name already exists. Choose another name.");
    }
    throw error;
  });

  let bytes = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      bytes += chunk.length;
      if (bytes > maxBytes) done(tooLarge());
      else done(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>),
      limit,
      createWriteStream(filePath, { fd: file }),
      { signal },
    );
  } catch (error) {
    await rm(filePath, { force: true });
    throw error;
  }
  await markAsDownloaded(filePath);

  return {
    path: filePath,
    url: response.url || url,
    bytes,
    mediaType: response.headers.get("content-type")?.split(";")[0]?.trim() || null,
  };
}

/** macOS checks apps and scripts from the web before they first open, but only if they're marked. */
async function markAsDownloaded(filePath: string): Promise<void> {
  if (process.platform !== "darwin") return;
  const time = Math.floor(Date.now() / 1000).toString(16);
  await promisify(execFile)("/usr/bin/xattr", [
    "-w",
    "com.apple.quarantine",
    `0081;${time};Hanoki;`,
    filePath,
  ]).catch((error: unknown) => {
    console.warn("[tools] Couldn't mark a download as coming from the web.", error);
  });
}
