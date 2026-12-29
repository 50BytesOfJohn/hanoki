import { StickyNote03Icon } from "@hugeicons/core-free-icons";
import { toast } from "@hanoki/ui/components/toast";
import type { ItemInfo } from "@shared/ipc";

import { chatTreeApi } from "@/api/chat-tree";
import { itemsApi } from "@/api/items";
import { findFolder } from "@/features/items/find-folder";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/queries/keys";
import { flushOpenMarkdownEditors } from "./markdown-session";

/** Says a note was made and offers to take it back, for as long as nothing has been put in it. */
export async function showNoteCreated(note: ItemInfo, remove: () => Promise<unknown>) {
  const folder = note.folderId ? await getFolderName(note.workspaceId, note.folderId) : null;
  const isUntouched = (item: ItemInfo | undefined) =>
    item?.type === "markdown" && item.title === note.title && !item.data.markdown.trim();
  const getCached = () => queryClient.getQueryData<ItemInfo>(queryKeys.items.byId(note.id));
  if (!isUntouched(getCached())) return;

  const undo = async () => {
    stopWatching();
    try {
      await flushOpenMarkdownEditors();
      if (!isUntouched(await itemsApi.get(note.id))) {
        throw new Error("Something was added to it in the meantime.");
      }
      await remove();
    } catch (error) {
      toast.dismiss(id);
      toast({
        type: "error",
        title: "The note wasn't removed",
        description: error instanceof Error ? error.message : undefined,
      });
      throw error;
    }
  };

  const id = toast({
    icon: StickyNote03Icon,
    title: "Note created",
    description: folder ? `In ${folder}` : undefined,
    action: { label: "Undo", onAction: undo, done: "Note removed" },
    onClose: () => stopWatching(),
  });
  const stopWatching = queryClient.getQueryCache().subscribe(({ query }) => {
    if (query.queryKey[2] === note.id && !isUntouched(getCached())) toast.dismiss(id);
  });
}

async function getFolderName(workspaceId: string, folderId: string): Promise<string | null> {
  try {
    const tree = await queryClient.ensureQueryData({
      queryKey: queryKeys.chatTree.snapshot(workspaceId),
      queryFn: () => chatTreeApi.getTree(workspaceId),
    });
    return findFolder(tree.rootFolders, folderId)?.name ?? null;
  } catch {
    return null;
  }
}
