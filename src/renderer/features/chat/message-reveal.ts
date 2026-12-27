import * as React from "react";
import { create } from "zustand";

import { toastManager } from "@/components/ui/toast";
import {
  useChatGetMessages,
  useChatId,
  useChatIsHistoryLoading,
  useChatIsInteractionLocked,
  useChatSwitchBranch,
} from "./chat-context";
import { playMessageGlow } from "./message-glow";

// Half a second at 60 Hz for a message to be drawn and the page around it to settle.
const MAX_FRAMES = 30;
// Of the page's height: the header and the composer cover the rest.
const TALL_SHARE = 0.7;

interface MessageReveal {
  chatId: string;
  messageId: string;
  /** A word in it to show, as it is written there: a long reply can hide it. */
  word?: string;
  /** "instant" for a chat that may only be opening: there is nowhere to travel from. */
  behavior?: ScrollBehavior;
  /** Called once the message is in view, with a way back to where the reader was. */
  onShown?: (goBack: () => void) => void;
}

const useMessageReveal = create<{ request: MessageReveal | null }>(() => ({ request: null }));
let currentReveal = 0;
let pendingFrame = 0;

/**
 * The one way to go to a message: brings it into view and lights it, on whichever branch it is.
 * The chat may be open or about to open.
 */
export function requestMessageReveal(request: MessageReveal): void {
  currentReveal += 1;
  cancelAnimationFrame(pendingFrame);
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
    useMessageReveal.setState({ request: null });
    const token = currentReveal;
    const { messageId } = request;
    // Switching resolves to the newest leaf under a message, so for one already on the branch it
    // could take the reader off it.
    if (getMessages().some((message) => message.id === messageId)) {
      showWhenSettled(request, token);
    } else if (isLocked) {
      // A reply being written stays in view; its branch can't be left halfway.
      toastManager.add({
        title: "That message is on another branch",
        description: "Go to it once the reply or your edit is finished.",
      });
    } else {
      switchBranch(messageId).then(
        () => {
          if (token === currentReveal) showWhenSettled({ ...request, behavior: "instant" }, token);
        },
        (error: unknown) => {
          if (token !== currentReveal) return;
          toastManager.add({
            type: "error",
            title: "Couldn't switch to that branch",
            description: error instanceof Error ? error.message : undefined,
          });
        },
      );
    }
  }, [getMessages, isActive, isHistoryLoading, isLocked, request, switchBranch]);
}

/**
 * Waits for the message to be drawn and the page to stop growing. While it grows, the chat puts
 * back its own scroll position (`useScrollToBottom`), which would undo the jump.
 */
function showWhenSettled(
  reveal: MessageReveal,
  token: number,
  frames = MAX_FRAMES,
  lastHeight = -1,
): void {
  pendingFrame = requestAnimationFrame(() => {
    if (token !== currentReveal) return;
    const target = document.querySelector<HTMLElement>(
      `[data-chat-message-id="${CSS.escape(reveal.messageId)}"]`,
    );
    const height = target ? (scrollParent(target)?.scrollHeight ?? 0) : -1;
    if (target && (height === lastHeight || frames <= 0)) show(target, reveal);
    else if (frames > 0) showWhenSettled(reveal, token, frames - 1, height);
  });
}

function show(target: HTMLElement, { word, behavior = "smooth", onShown }: MessageReveal): void {
  const scroller = scrollParent(target);
  const top = scroller?.scrollTop ?? 0;
  const place = (word && findElementWithText(target, word)) || target;
  // Centring a message taller than the page would open it in the middle, past its first line.
  const isTall = place.offsetHeight > (scroller?.clientHeight ?? 0) * TALL_SHARE;
  place.scrollIntoView({ block: isTall ? "start" : "center", behavior });
  playMessageGlow(target);
  onShown?.(() => scroller?.scrollTo({ top, behavior: "smooth" }));
}

function findElementWithText(root: HTMLElement, text: string): HTMLElement | null {
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const { textContent, parentElement } = nodes.currentNode;
    if (textContent?.includes(text)) return parentElement;
  }
  return null;
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}
