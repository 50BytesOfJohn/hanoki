import * as React from "react";
import { useQuery } from "@tanstack/react-query";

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
import { getAllChatMessagesQueryOptions } from "@/queries/chats";
import { getItemQueryOptions } from "@/queries/items";
import { useChatId, useChatMessages } from "../../chat-context";
import { requestMessageReveal } from "../../message-reveal";
import { useChatMapOpen } from "./chat-map-store";

const LazyChatGraphCanvas = React.lazy(() =>
  import("./chat-graph-canvas").then((module) => ({ default: module.ChatGraphCanvas })),
);

/**
 * The chat's map (DECISIONS.md, Dialogs): a large dialog over the window, so the chat keeps its
 * scroll and draft. Clicking a message closes the map and brings the message onto the page,
 * switching to its branch if needed. The canvas is restyled on hk tokens; its own round may redraw it.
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
  const allMessages = useQuery(getAllChatMessagesQueryOptions(chatId));
  // The chat's own messages change with every streamed word; the map only follows which they are.
  const branchKey = useChatMessages()
    .map((message) => message.id)
    .join("\n");
  const branchIds = React.useMemo(() => branchKey.split("\n").filter(Boolean), [branchKey]);
  const activeMessageIds = React.useMemo(() => new Set(branchIds), [branchIds]);

  const openMessage = (messageId: string) => {
    onDone();
    requestMessageReveal({ chatId, messageId });
  };

  const { error } = allMessages;
  if (error) return <MapNote>The map couldn't load. {error.message}</MapNote>;
  if (allMessages.isLoading) return <MapNote busy />;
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
        selectedMessageId={branchIds.at(-1) ?? null}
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
