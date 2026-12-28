import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  isWorkspaceAvatarImageId,
  MAX_WORKSPACE_AVATAR_BYTES,
} from "@shared/workspace/workspace-avatar";
import { detectFile } from "../attachments/detect-type";
import { AppError } from "../ipc/core/errors";
import { ensureWorkspaceFilesystem, getWorkspacePaths } from "./filesystem";

const AVATAR_FILE = /^avatar-([a-f0-9]{64})$/;

/** Saves Hanoki's own copy among the workspace's assets and returns its id. */
export async function saveAvatarImage(workspaceId: string, data: Uint8Array): Promise<string> {
  if (data.byteLength > MAX_WORKSPACE_AVATAR_BYTES) {
    throw AppError.badRequest("That image is too large.");
  }
  if (detectFile("avatar", data)?.kind !== "image") {
    throw AppError.badRequest("Hanoki couldn't read that image.");
  }
  const imageId = createHash("sha256").update(data).digest("hex");
  const { assetsDir } = ensureWorkspaceFilesystem(workspaceId);
  const target = join(assetsDir, `avatar-${imageId}`);
  // Written aside first, so a crash never leaves half a picture under its final name.
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, data, { mode: 0o600 });
  await rename(temporary, target);
  return imageId;
}

/** Removes the workspace's earlier pictures, once the new one is recorded. */
export async function deleteOtherAvatarImages(workspaceId: string, keepId: string): Promise<void> {
  const { assetsDir } = getWorkspacePaths(workspaceId);
  for (const file of await readdir(assetsDir)) {
    const id = AVATAR_FILE.exec(file)?.[1];
    if (id && id !== keepId) await unlink(join(assetsDir, file));
  }
}

export async function readAvatarImage(
  workspaceId: string,
  imageId: string,
): Promise<{ data: Uint8Array<ArrayBuffer>; mediaType: string } | null> {
  if (!isWorkspaceAvatarImageId(imageId)) return null;
  try {
    const path = join(getWorkspacePaths(workspaceId).assetsDir, `avatar-${imageId}`);
    const data = new Uint8Array(await readFile(path));
    const detected = detectFile("avatar", data);
    return detected?.kind === "image" ? { data, mediaType: detected.mediaType } : null;
  } catch {
    // An invalid workspace id, or a file that is gone: there is no picture to show.
    return null;
  }
}
