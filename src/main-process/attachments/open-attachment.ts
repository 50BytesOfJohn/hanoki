import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, shell } from "electron";

import { DOCUMENT_MEDIA_TYPES, getAttachmentName } from "@shared/chat/attachments";
import { canOpenMediaFile } from "@shared/chat/media";
import { AppError } from "../ipc/core/errors";
import { getStoredAttachment, readAttachmentBytes } from "./store";

const EXTENSIONS: Record<string, readonly string[]> = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "application/pdf": ["pdf"],
  // Everything else that is text opens as .txt, so a script is never run by opening it.
  "text/plain": ["txt", "md", "markdown", "csv", "tsv", "log", "json"],
  ...Object.fromEntries(Object.entries(DOCUMENT_MEDIA_TYPES).map(([ext, type]) => [type, [ext]])),
};

/** The name a file opens under: always an extension that matches what is inside. */
export function getSafeOpenName(filename: string, mediaType: string): string {
  const allowed = EXTENSIONS[mediaType] ?? ["txt"];
  const clean = toSafeName(filename);
  const extension = path.extname(clean).slice(1).toLowerCase();
  return allowed.includes(extension) ? clean : `${clean}.${allowed[0]}`;
}

function toSafeName(filename: string): string {
  return getAttachmentName({ filename: path.basename(filename) }).replace(
    /[<>:"/\\|?*\p{Cc}\p{Cf}]/gu,
    "_",
  );
}

/** Opens a copy in the system's app for it; the stored file itself is never handed out. */
export async function openAttachment(id: string, filename: string): Promise<void> {
  const stored = await getStoredAttachment(id);
  if (!stored) throw AppError.notFound("This file is no longer in Hanoki.");
  const isKnown = Object.hasOwn(EXTENSIONS, stored.mediaType);
  const directory = path.join(app.getPath("temp"), "hanoki-attachments", id.slice(0, 16));
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const target = path.join(
    directory,
    isKnown ? getSafeOpenName(filename, stored.mediaType) : toSafeName(filename),
  );
  await writeFile(target, await readAttachmentBytes(id), { mode: 0o600 });
  // A note can keep any file. One that could be an app or a script is only shown in its folder.
  const isPlayable = /^(?:video|audio)\//.test(stored.mediaType) && canOpenMediaFile(target);
  if (!isKnown && !isPlayable) {
    shell.showItemInFolder(target);
    return;
  }
  const error = await shell.openPath(target);
  if (error) throw AppError.internal(error);
}
