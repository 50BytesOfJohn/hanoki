import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Button } from "@hanoki/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import { Row, RowEnd, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import type { ChatInfo } from "@shared/ipc";

import { chatsApi } from "@/api/chats";
import { notifyChatTreeChanged } from "@/features/items/item-title-events";
import { ITEM_TYPE_ICONS } from "@/features/items/item-type-icon";
import { useWorkspaceStore } from "@/features/workspace/store";
import { useDeleteChatTreeItems } from "@/mutations/chat-tree";
import { queryKeys } from "@/queries/keys";
import { getChatQueue } from "@/stores/chat-queue-store";

/** One or two empty chats aren't worth a question. */
const WORTH_ASKING = 3;

const useAskedWorkspaces = create<{ ids: string[]; markAsked: (id: string) => void }>()(
  persist(
    (set) => ({
      ids: [],
      markAsked: (id) => set((state) => ({ ids: [...new Set([...state.ids, id])] })),
    }),
    { name: "empty-chats-asked", version: 1, partialize: ({ ids }) => ({ ids }) },
  ),
);

/** Whether text or files are waiting in the chat: unsent, or queued and about to go out. */
function hasWaitingText(chatId: string): boolean {
  return (
    Boolean(useWorkspaceStore.getState().chatDrafts[chatId]) ||
    Boolean(useWorkspaceStore.getState().chatDraftAttachments[chatId]) ||
    getChatQueue(chatId).items.length > 0
  );
}

async function findEmptyChats(workspaceId: string): Promise<ChatInfo[]> {
  const chats = await chatsApi.listEmpty(workspaceId);
  return chats.filter((chat) => !hasWaitingText(chat.id));
}

/**
 * New chats used to be saved the moment they were opened, so libraries filled up with empty ones.
 * This offers, once per workspace, to clear them out after showing which they are.
 */
export function EmptyChatsOffer({ workspaceId }: { workspaceId: string }) {
  const wasAsked = useAskedWorkspaces((state) => state.ids.includes(workspaceId));
  const markAsked = useAskedWorkspaces((state) => state.markAsked);
  const deleteItems = useDeleteChatTreeItems();
  const [isOpen, setIsOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const { data: chats = [], refetch } = useQuery({
    queryKey: queryKeys.chats.empty(workspaceId),
    queryFn: () => findEmptyChats(workspaceId),
    enabled: !wasAsked,
    // Chats fill up and empty out without this page knowing.
    staleTime: 0,
  });

  const review = async () => {
    // The list is what gets agreed to, so it is looked up again rather than shown from before.
    const { data } = await refetch();
    if (data && data.length >= WORTH_ASKING) setIsOpen(true);
  };

  if (wasAsked || chats.length < WORTH_ASKING) return null;

  const deleteAll = async () => {
    setError(null);
    try {
      // Only what was listed, and only if it is still empty: one may have been written in since.
      const stillEmpty = new Set((await findEmptyChats(workspaceId)).map((chat) => chat.id));
      const items = chats
        .filter((chat) => stillEmpty.has(chat.id))
        .map((chat) => ({ kind: "item" as const, id: chat.id }));
      if (items.length > 0) {
        await deleteItems.mutateAsync({ workspaceId, items });
        notifyChatTreeChanged(workspaceId);
      }
      markAsked(workspaceId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The chats could not be deleted.");
    }
  };

  return (
    <>
      <Button variant="quiet" size="s" onClick={() => void review()}>
        Clear out {chats.length} empty chats…
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {chats.length} empty chats?</DialogTitle>
            <DialogDescription>
              Nothing was ever written in them. They go for good.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="max-h-80 px-0">
            <div>
              {chats.map((chat) => (
                <Row key={chat.id}>
                  <RowIcon icon={ITEM_TYPE_ICONS.chat} />
                  <RowLabel>{chat.title}</RowLabel>
                  <RowEnd className="pe-2.5">
                    {new Date(chat.createdAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </RowEnd>
                </Row>
              ))}
            </div>
          </DialogBody>
          {error ? (
            <p role="alert" className="px-5 pt-3 text-hk-ui text-hk-danger">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="secondary" onClick={() => markAsked(workspaceId)}>
              Keep them
            </Button>
            <Button
              variant="confirm"
              disabled={deleteItems.isPending}
              onClick={() => void deleteAll()}
            >
              Delete {chats.length} chats
            </Button>
          </DialogFooter>
          <DialogCloseButton />
        </DialogContent>
      </Dialog>
    </>
  );
}
