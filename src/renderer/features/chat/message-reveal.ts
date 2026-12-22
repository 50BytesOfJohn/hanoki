import * as React from "react";
import { create } from "zustand";

import {
  useChatGetMessages,
  useChatId,
  useChatIsHistoryLoading,
  useChatIsInteractionLocked,
  useChatSwitchBranch,
} from "./chat-context";
import { jumpWhenShown } from "./jump-to-message";

interface MessageReveal {
  chatId: string;
  messageId: string;
  /** A word in it to show, as it is written there. */
  word?: string;
}

const useMessageReveal = create<{ request: MessageReveal | null }>(() => ({ request: null }));

/** Asks a chat, open or about to open, to bring one of its messages into view. */
export function requestMessageReveal(request: MessageReveal): void {
  useMessageReveal.setState({ request });
}

/** Answers requests for this chat once its messages are in, switching to the message's branch. */
export function useAnswerMessageReveal(isActive: boolean): void {
  const chatId = useChatId();
  const request = useMessageReveal((state) =>
    state.request?.chatId === chatId ? state.request : null,
  );
  const isHistoryLoading = useChatIsHistoryLoading();
  const isLocked = useChatIsInteractionLocked();
  const getMessages = useChatGetMessages();
  const switchBranch = useChatSwitchBranch();

  React.useEffect(() => {
    if (!request || !isActive || isHistoryLoading) return;
    const { messageId, word } = request;
    const jump = () => jumpWhenShown(messageId, { word, behavior: "instant" });
    useMessageReveal.setState({ request: null });
    if (getMessages().some((message) => message.id === messageId)) jump();
    // A reply being written stays in view; its branch can't be left halfway.
    else if (!isLocked) void switchBranch(messageId).then(jump);
  }, [getMessages, isActive, isHistoryLoading, isLocked, request, switchBranch]);
}
