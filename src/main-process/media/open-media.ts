import { stat } from "node:fs/promises";
import path from "node:path";
import { shell } from "electron";

import { canOpenMediaFile } from "@shared/chat/media";
import { AppError } from "../ipc/core/errors";

/** Opens a shown file in the system's app for it, or shows it in its folder. */
export async function openMedia(filePath: string): Promise<void> {
  const { target, info } = await findFile(filePath);
  if (!info.isFile() || !canOpenMediaFile(target)) {
    shell.showItemInFolder(target);
    return;
  }
  const error = await shell.openPath(target);
  if (error) throw AppError.internal(error);
}

export async function showMediaInFolder(filePath: string): Promise<void> {
  const { target } = await findFile(filePath);
  shell.showItemInFolder(target);
}

async function findFile(filePath: string) {
  const target = path.normalize(filePath);
  const info = await stat(target).catch(() => null);
  if (!info) throw AppError.notFound("This file was moved or deleted.");
  return { target, info };
}
