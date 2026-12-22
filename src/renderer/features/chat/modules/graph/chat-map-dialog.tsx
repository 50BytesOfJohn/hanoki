import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { LeafIcon, UserIcon } from "@hugeicons/core-free-icons";

import {
  Dialog,
  DialogBar,
  DialogBarContext,
  DialogContent,
  DialogFill,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import { Empty } from "@hanoki/ui/components/empty";
import { Spinner } from "@hanoki/ui/components/spinner";
import { messagesApi } from "@/api/messages";
import { useChatStore } from "@/stores/chat-store";
import {
  CURRENT_BRANCH_QUERY_KEY,
  getAllChatMessagesQueryOptions,
  getChatMessagesQueryOptions,
} from "@/queries/chats";
import { getItemQueryOptions } from "@/queries/items";
import { queryKeys } from "@/queries/keys";
import { useChatId } from "../../chat-context";
import { jumpToMessage } from "../../jump-to-message";
import { useChatMapOpen } from "./chat-map-store";

const LazyChatGraphCanvas = React.lazy(() =>
  import("./chat-graph-canvas").then((module) => ({ default: module.ChatGraphCanvas })),
);

/**
 * The chat's map (DECISIONS.md, Dialogs): a large dialog over the window, so the chat keeps its
 * scroll and draft. Clicking a message switches to its branch if needed, closes the map and brings
 * the message onto the page. The canvas is restyled on hk tokens; its own round may redraw it.
 */
export function ChatMapDialog() {
  const chatId = useChatId();
  const open = useChatMapOpen((state) => state.openChatId === chatId);
  const setOpenChatId = useChatMapOpen((state) => state.setOpenChatId);
  const { data: item } = useQuery(getItemQueryOptions(chatId));

  return (
    <Dialog open={open} onOpenChange={(next) => setOpenChatId(next ? chatId : null)}>
      <DialogContent size="l">
        <DialogBar closeLabel="Close the map">
          <DialogTitle>Map</DialogTitle>
          {item ? <DialogBarContext>{item.title}</DialogBarContext> : null}
        </DialogBar>
        <DialogFill>
          {open ? <ChatMap chatId={chatId} onDone={() => setOpenChatId(null)} /> : null}
        </DialogFill>
      </DialogContent>
    </Dialog>
  );
}

function ChatMap({ chatId, onDone }: { chatId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const allMessages = useQuery(getAllChatMessagesQueryOptions(chatId));
  const branch = useQuery(getChatMessagesQueryOptions(chatId, null));
  const branchMessages = branch.data ?? [];
  const activeMessageIds = React.useMemo(
    () => new Set(branchMessages.map((message) => message.id)),
    [branchMessages],
  );

  const switchBranch = useMutation({
    mutationFn: (messageId: string) => messagesApi.switchBranch(chatId, messageId),
    onSuccess: (messages) => {
      queryClient.setQueryData(
        queryKeys.chats.messages(chatId, CURRENT_BRANCH_QUERY_KEY),
        messages,
      );
      const chatSession = useChatStore.getState().chatEntries.get(chatId);
      if (chatSession) chatSession.messages = messages;
    },
  });

  const openMessage = (messageId: string) => {
    if (activeMessageIds.has(messageId)) {
      onDone();
      jumpWhenShown(messageId);
      return;
    }
    switchBranch.mutate(messageId, {
      onSuccess: () => {
        onDone();
        jumpWhenShown(messageId);
      },
    });
  };

  const error = allMessages.error ?? branch.error ?? switchBranch.error;
  if (error) return <MapNote>The map couldn't load. {error.message}</MapNote>;
  if (allMessages.isLoading || branch.isLoading) return <MapNote busy />;
  if (!allMessages.data?.length) {
    return (
      <div className="grid h-full p-6">
        <Empty size="page" icons={[UserIcon, LeafIcon]} title="No map yet">
          Each message and every branch you take is drawn here.
        </Empty>
      </div>
    );
  }

  return (
    <React.Suspense fallback={<MapNote busy />}>
      <LazyChatGraphCanvas
        activeMessageIds={activeMessageIds}
        focusMessageId={null}
        messages={allMessages.data}
        onSelectBranch={openMessage}
        selectedMessageId={branchMessages.at(-1)?.id ?? null}
      />
    </React.Suspense>
  );
}

function MapNote({ busy, children }: { busy?: boolean; children?: React.ReactNode }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center text-hk-muted">
      {busy ? <Spinner /> : children}
    </div>
  );
}

// The branch the map switched to renders a moment later; look for the message for a few frames.
function jumpWhenShown(messageId: string, frames = 30) {
  requestAnimationFrame(() => {
    const shown = document.querySelector(`[data-chat-message-id="${CSS.escape(messageId)}"]`);
    if (shown) jumpToMessage(messageId);
    else if (frames > 0) jumpWhenShown(messageId, frames - 1);
  });
}
