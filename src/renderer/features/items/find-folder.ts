import type { ChatTreeFolderNode } from "@shared/ipc";

export function findFolder(
  folders: readonly ChatTreeFolderNode[],
  id: string,
): ChatTreeFolderNode | null {
  for (const folder of folders) {
    const found = folder.id === id ? folder : findFolder(folder.folders, id);
    if (found) return found;
  }
  return null;
}
