import * as React from "react";
import { CatchBoundary } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";

import {
  useChatContinuingMessageId,
  useChatError,
  useChatHistoryError,
  useChatId,
  useChatIsBusy,
  useChatIsHistoryLoading,
  useChatIsInteractionLocked,
  useChatMessages,
  useChatModelId,
  useChatEditingMessageId,
  useChatRegenerateMessage,
} from "@/features/chat/chat-context";
import { Button } from "@hanoki/ui/components/button";
import { Stack } from "@hanoki/ui/components/stack";
import { cn } from "cn";

import { ChatMessage } from "./message";
import { ChatWelcome } from "./chat-welcome";

export function Conversation({
  isStarting = false,
}: {
  /** Its first message is on the way, so an empty chat has nothing to welcome. */
  isStarting?: boolean;
}) {
  const chatId = useChatId();
  const messages = useChatMessages();
  const modelId = useChatModelId();
  const editingMessageId = useChatEditingMessageId();
  const continuingMessageId = useChatContinuingMessageId();
  const isBusy = useChatIsBusy();
  const isInteractionLocked = useChatIsInteractionLocked();
  const isHistoryLoading = useChatIsHistoryLoading();
  const historyError = useChatHistoryError();
  const error = useChatError();
  const [dismissedError, setDismissedError] = React.useState<Error | null>(null);
  const lastMessage = messages.at(-1) ?? null;
  const animatingMessageId =
    continuingMessageId ?? (isBusy && lastMessage?.role === "assistant" ? lastMessage.id : null);

  return (
    <div
      role="log"
      aria-relevant="additions"
      aria-busy={isBusy}
      className={cn(
        "min-h-0 flex flex-col gap-8 w-full max-w-3xl mx-auto px-6 pt-8",
        messages.length === 0 && "flex-1",
      )}
    >
      {messages.length === 0 ? (
        // Saying the chat is empty while its history is on the way would flash on every open.
        isHistoryLoading || historyError || isStarting ? null : (
          <ChatWelcome />
        )
      ) : (
        messages.map((message, index) => (
          <React.Fragment key={message.id}>
            <DayBreak
              at={message.metadata?.createdAt}
              previous={messages[index - 1]?.metadata?.createdAt}
            />
            <MessageErrorBoundary
              key={message.id}
              messageId={message.id}
              resetKey={`${message.id}:${message.parts.length}`}
            >
              <ChatMessage
                chatId={chatId}
                isAnimating={animatingMessageId === message.id}
                isEditing={editingMessageId === message.id}
                isInteractionLocked={isInteractionLocked}
                message={message}
                modelId={modelId}
              />
            </MessageErrorBoundary>
          </React.Fragment>
        ))
      )}

      {historyError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
          {historyError}
        </div>
      ) : null}

      {error && error !== dismissedError ? (
        <ReplyError
          error={error}
          lastMessageId={lastMessage?.role === "assistant" ? lastMessage.id : null}
          onKeep={() => setDismissedError(error)}
        />
      ) : null}
    </div>
  );
}

interface MessageErrorBoundaryProps {
  children: React.ReactNode;
  messageId: string;
  resetKey: string;
}

/** A malformed message must not take down the whole chat route, only its own bubble. */
export const MessageErrorBoundary = React.memo(function MessageErrorBoundary({
  children,
  messageId,
  resetKey,
}: MessageErrorBoundaryProps) {
  const getResetKey = React.useCallback(() => resetKey, [resetKey]);
  const handleCatch = React.useCallback<
    NonNullable<React.ComponentProps<typeof CatchBoundary>["onCatch"]>
  >(
    (renderError) => {
      console.error(`[chat] Failed to render message "${messageId}".`, renderError);
    },
    [messageId],
  );

  return (
    <CatchBoundary
      getResetKey={getResetKey}
      errorComponent={MessageRenderError}
      onCatch={handleCatch}
    >
      {children}
    </CatchBoundary>
  );
});

function MessageRenderError({ error }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
      This message could not be displayed. {message}
    </div>
  );
}

// A day break (“Today, 09:12”) before the first message of each day, instead of a time on every
// message. The exact time is in Details.
function DayBreak({ at, previous }: { at?: number; previous?: number }) {
  if (!at || (previous && new Date(previous).toDateString() === new Date(at).toDateString())) {
    return null;
  }
  return <p className="text-center text-hk-label text-hk-muted select-none">{formatDay(at)}</p>;
}

function formatDay(at: number): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (date.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  const day = date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
  return `${day}, ${time}`;
}

// A failed reply says so plainly under what arrived, with the two ways on (DECISIONS.md, Chat
// window). Red is for this only.
function ReplyError({
  error,
  lastMessageId,
  onKeep,
}: {
  error: Error;
  lastMessageId: string | null;
  onKeep: () => void;
}) {
  const regenerate = useChatRegenerateMessage();
  return (
    <Stack gap="label" align="start">
      <p className="text-hk-message text-hk-danger">{error.message}</p>
      <Stack direction="row" gap="group">
        <Button
          size="s"
          onClick={() => void regenerate(lastMessageId ? { messageId: lastMessageId } : undefined)}
        >
          Try again
        </Button>
        {lastMessageId ? (
          <Button variant="ghost" size="s" onClick={onKeep}>
            Keep the partial reply
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}
