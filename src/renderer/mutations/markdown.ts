import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MarkdownInfo } from "@shared/ipc";

import {
  formatNotesFolderExportSummary,
  formatNotesFolderImportSummary,
} from "@shared/markdown/folder-io";

import { markdownApi } from "../api/markdown";
import { toast } from "@hanoki/ui/components/toast";
import { notifyChatTreeChanged } from "../features/items/item-title-events";
import { showNoteCreated } from "../features/markdown/note-created-toast";
import { useWorkspaceStore } from "../features/workspace/store";
import { queryKeys } from "../queries/keys";
import { useDeleteChatTreeItems } from "./chat-tree";

export function useCreateMarkdown() {
  const queryClient = useQueryClient();
  const openTab = useWorkspaceStore((state) => state.openTab);
  const { mutateAsync: deleteItems } = useDeleteChatTreeItems();

  return useMutation({
    mutationFn: ({
      workspaceId,
      title,
      folderId,
    }: {
      workspaceId: string;
      title: string;
      folderId: string | null;
    }) => markdownApi.create(workspaceId, title, folderId),
    onSuccess: (item) => {
      queryClient.setQueryData(queryKeys.items.byId(item.id), item);
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
      openTab({ type: "markdown", itemId: item.id });
      void showNoteCreated(item, async () => {
        const { workspaceId, id } = item;
        await deleteItems({ workspaceId, items: [{ kind: "item", id }] });
        notifyChatTreeChanged(workspaceId);
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        title: "Markdown item could not be created",
        description: error.message,
      });
    },
  });
}

export function useFlushMarkdownContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }: { id: string }) => markdownApi.flushContent(id),
    onSuccess: (item) => {
      queryClient.setQueryData<MarkdownInfo>(queryKeys.items.byId(item.id), (current) =>
        current ? { ...item, title: current.title } : item,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
    },
  });
}

export function useExportMarkdownNotesFolder() {
  return useMutation({
    mutationFn: ({ workspaceId }: { workspaceId: string }) => markdownApi.exportFolder(workspaceId),
    onSuccess: (result) => {
      if (result.status !== "exported") return;
      const empty = result.noteCount === 0;
      toast({
        type: empty || result.skippedNonMarkdownCount > 0 ? "warning" : "success",
        title: empty ? "Nothing to export" : "Markdown notes exported",
        description: formatNotesFolderExportSummary(result),
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        title: "Markdown notes could not be exported",
        description: error.message,
      });
    },
  });
}

export function useImportMarkdownNotesFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ workspaceId }: { workspaceId: string }) => markdownApi.importFolder(workspaceId),
    onSuccess: (result) => {
      if (result.status !== "imported") return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.all });
      const hasSkips =
        result.skippedOversizedCount > 0 ||
        result.ignoredNonMarkdownCount > 0 ||
        result.ignoredDirectoryNames.length > 0 ||
        result.skippedCount > 0;
      toast({
        type: hasSkips ? "warning" : "success",
        title: "Markdown notes imported",
        description: formatNotesFolderImportSummary(result),
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        title: "Markdown notes could not be imported",
        description: error.message,
      });
    },
  });
}
