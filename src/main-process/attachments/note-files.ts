import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { clipboard, ClipboardItem, nativeImage } from "electron";

import type { StoredNoteFile } from "@shared/chat/attachments";
import { convertImage } from "../media/convert-image";
import { detectMediaType } from "../media/media-type";
import { resolveMedia } from "../media/resolve-media";
import { AppError } from "../ipc/core/errors";
import { importNoteFile, readAttachmentBytes } from "./store";

export function addNoteFile(name: string, data: Uint8Array): Promise<StoredNoteFile> {
  return importNoteFile(name, data, { detectMediaType, convertImage: convertPicture });
}

/** Copies a picture from the web, so a note keeps it when the page is gone or its link expires. */
export async function addNotePicture(url: string): Promise<StoredNoteFile | null> {
  let stored: StoredNoteFile | null = null;
  await resolveMedia(
    [url],
    {
      store: async (name, data) => {
        stored = await addNoteFile(name, data);
        return stored.url;
      },
      convertImage: async () => null,
    },
    { allowFiles: false },
  );
  return stored;
}

export async function copyPicture(id: string, html: string): Promise<void> {
  const image = nativeImage.createFromBuffer(Buffer.from(await readAttachmentBytes(id)));
  if (image.isEmpty()) throw AppError.badRequest("This picture can't be copied.");
  await clipboard.write([
    new ClipboardItem({
      "image/png": new Blob([new Uint8Array(image.toPNG())], { type: "image/png" }),
      "text/html": html,
    }),
  ]);
}

/** The system converts pictures by path, so it gets a copy to read. */
async function convertPicture(name: string, data: Uint8Array): Promise<Uint8Array | null> {
  const directory = await mkdtemp(path.join(tmpdir(), "hanoki-picture-"));
  try {
    const filePath = path.join(directory, `picture${path.extname(path.basename(name))}`);
    await writeFile(filePath, data, { mode: 0o600 });
    return await convertImage(filePath);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
