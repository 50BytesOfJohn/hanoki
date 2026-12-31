import { useEffect } from "react";
import { CircleArrowUp01Icon } from "@hugeicons/core-free-icons";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/queries/keys";
import { scheduleBalanceRefresh } from "@/queries/providers";
import { updatesApi } from "@/api/updates";
import { toast } from "@hanoki/ui/components/toast";
import {
  applyItemTitleUpdate,
  notifyChatTreeChanged,
  notifyMarkdownBodiesRewritten,
} from "@/features/items/item-title-events";
import {
  applyChatCostUpdate,
  notifyChatMessagesChanged,
  startRequestedChatGeneration,
} from "@/features/chat/chat-messages-events";
import { flushOpenMarkdownEditors } from "@/features/markdown/markdown-session";
import { useSystemStore } from "../stores/system-store";

export function SystemEventListener() {
  const handleSystemEvent = useSystemStore((s) => s.handleSystemEvent);
  const syncState = useSystemStore((s) => s.syncState);

  useEffect(() => {
    return window.electronAPI.onFlushMarkdownEditors((requestId) => {
      void flushOpenMarkdownEditors().finally(() => {
        window.electronAPI.ackMarkdownEditorsFlushed(requestId);
      });
    });
  }, []);

  useEffect(() => {
    void window.electronAPI.getSystemState().then(syncState);
    return window.electronAPI.onSystemEvent((event) => {
      handleSystemEvent(event);

      if (event.type === "item:title-updated") {
        applyItemTitleUpdate(event);
        return;
      }

      if (event.type === "markdown:bodies-rewritten") {
        notifyMarkdownBodiesRewritten(event.itemIds);
        return;
      }

      if (event.type === "chat-tree:changed") {
        notifyChatTreeChanged(event.workspaceId);
        return;
      }

      if (event.type === "chat:messages-changed") {
        notifyChatMessagesChanged(event.chatId);
        return;
      }

      if (event.type === "chat:cost-updated") {
        applyChatCostUpdate(event);
        scheduleBalanceRefresh();
        return;
      }

      if (event.type === "chat:generation-requested") {
        startRequestedChatGeneration(event.chatId, event.modelId);
        return;
      }

      if (event.type === "mcp-servers:changed") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.mcpServers.list() });
        return;
      }

      if (event.type === "settings:global-chat-updated") {
        queryClient.setQueryData(queryKeys.settings.globalChat(), event.settings);
        return;
      }

      if (event.type === "update:state") {
        // The main process stops checking once an update is staged, so `ready`
        // is broadcast exactly once per download — no toast de-duping needed.
        if (event.update.status === "ready") {
          toast({
            icon: CircleArrowUp01Icon,
            title: `${event.update.readyVersion ?? "A new version"} is ready`,
            description: "Restart Hanoki to finish updating.",
            action: { label: "Restart", onAction: () => void updatesApi.install() },
            cancel: { label: "Later" },
          });
        }
        return;
      }

      if (event.type !== "providers:model-sync:completed") {
        return;
      }

      void Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.providers.models(event.providerId),
          exact: true,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.models.list(),
          exact: true,
        }),
      ]);
    });
  }, [handleSystemEvent, syncState]);

  return null;
}
