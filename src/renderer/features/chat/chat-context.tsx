import * as React from "react";
import { type Chat } from "@ai-sdk/react";
import { readUIMessageStream } from "ai";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";

import { messagesApi } from "@/api/messages";
import { toastManager } from "@/components/ui/toast";
import { getChatRequestWorkflowBlockReason } from "@/features/workflow/workflow-model-availability";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/queries/keys";

import {
  createChatTransport,
  loadChatHistory,
  stopChatWorkflowRun,
  useChatStore,
} from "@/stores/chat-store";
import {
  pauseChatQueue,
  registerChatQueueSender,
  setChatQueueHold,
  setChatQueueModelId,
} from "@/stores/chat-queue-store";
import {
  getBranchCost,
  getLatestContextUsage,
  type BranchCost,
  type LatestContextUsage,
} from "@shared/chat/context-usage";
import { getAttachmentId, getAttachmentParts } from "@shared/chat/attachments";
import { createComposerMessageParts } from "@shared/chat/composer-message";
import { appendContinuationParts, getContinuationParts } from "@shared/chat/continuation";
import { normalizeChatMessageMetadata, type HanokiUiMessage } from "@shared/chat/message-metadata";
import type { ChatRevisionRequest } from "@shared/chat/revision";
import type { DeleteMessageScope, EditMessageBehavior } from "@shared/ipc";
import { parseTiptapDocument, type TiptapDocument } from "@shared/tiptap/document";

type ChatSendMessage = Chat<HanokiUiMessage>["sendMessage"];
type ChatRegenerate = Chat<HanokiUiMessage>["regenerate"];

type RevisionComposerState = { messageId: string; note: string };

type ChatContextState = {
  chatId: string;
  modelId: string | null;
  isHistoryLoading: boolean;
  historyError: string | null;
  editingMessageId: string | null;
  continuingMessageId: string | null;
  continuationError: string | null;
  revisionComposer: RevisionComposerState | null;
  isRevisionComposerOpen: boolean;
  setModelId: (modelId: string | null) => void;
  sendMessage: ChatSendMessage;
  respondToToolApproval: (input: { id: string; approved: boolean; reason?: string }) => void;
  /** Stops the reply. Queued messages pause unless `pauseQueue` is false. */
  stopGeneration: (options?: { pauseQueue?: boolean }) => Promise<void>;
  regenerateMessage: (options?: Parameters<ChatRegenerate>[0]) => ReturnType<ChatRegenerate>;
  continueMessage: (messageId: string) => Promise<void>;
  openRevisionComposer: (messageId: string) => void;
  setRevisionComposerNote: (note: string) => void;
  closeRevisionComposer: () => void;
  regenerateWithNote: (input: {
    messageId: string;
    sourceMessageId: string;
    note: string;
  }) => Promise<void>;
  /** Regenerates through `workflowId`, or without any workflow when it is null. */
  regenerateWithWorkflow: (messageId: string, workflowId: string | null) => Promise<void>;
  /** Reruns a workflow message from `nodeId`, keeping the steps before it. */
  rerunWorkflowFrom: (messageId: string, nodeId: string) => Promise<void>;
  /** Adds a new version of the message with `nodeId`'s output as its text. */
  applyWorkflowStep: (messageId: string, nodeId: string, iteration?: number) => Promise<void>;
  switchBranch: (branchId: string) => Promise<void>;
  startEditingMessage: (messageId: string) => void;
  stopEditingMessage: () => void;
  submitEditedMessage: (
    messageId: string,
    document: TiptapDocument,
    behavior: EditMessageBehavior,
  ) => Promise<void>;
  deleteMessage: (messageId: string, scope: DeleteMessageScope) => Promise<void>;
};

type ChatApprovalResponder = Chat<HanokiUiMessage>["addToolApprovalResponse"];

type ChatTransportRefs = {
  sendMessage: ChatSendMessage | null;
  addToolApprovalResponse: ChatApprovalResponder | null;
  regenerate: ChatRegenerate | null;
  stopChat: (() => Promise<void>) | null;
  stopContinuation: (() => void) | null;
  getMessages: (() => HanokiUiMessage[]) | null;
  getStatus: (() => Chat<HanokiUiMessage>["status"]) | null;
  setMessages:
    | ((messages: HanokiUiMessage[] | ((messages: HanokiUiMessage[]) => HanokiUiMessage[])) => void)
    | null;
  markTabTouched: (() => void) | null;
  markStopped: (() => void) | null;
};

type ChatContextStoreApi = StoreApi<ChatContextState>;

const ChatContext = React.createContext<ChatContextStoreApi | null>(null);
const ChatSessionContext = React.createContext<Chat<HanokiUiMessage> | null>(null);
const CHAT_STREAM_THROTTLE_MS = 50;

type ChatContextProviderProps = {
  chatId: string;
  apiUrl: string;
  initialModelId: string | null;
  enabledModelIds: readonly string[];
  children: React.ReactNode;
};

function createChatContextStore({
  apiUrl,
  chatId,
  initialModelId,
  isHistoryLoading,
  transportRefs,
}: {
  apiUrl: string;
  chatId: string;
  initialModelId: string | null;
  isHistoryLoading: boolean;
  transportRefs: ChatTransportRefs;
}): ChatContextStoreApi {
  return createStore<ChatContextState>()((set, get) => ({
    chatId,
    modelId: initialModelId,
    isHistoryLoading,
    historyError: null,
    editingMessageId: null,
    continuingMessageId: null,
    continuationError: null,
    revisionComposer: null,
    isRevisionComposerOpen: false,
    setModelId: (modelId) =>
      set((current) => {
        if (current.modelId === modelId) {
          return current;
        }

        return { ...current, modelId };
      }),
    stopGeneration: async (options) => {
      const { continuingMessageId } = get();

      // Stopping takes control back: queued messages wait until the user resumes them.
      if (options?.pauseQueue !== false) {
        pauseChatQueue(chatId, "stopped");
      }

      if (continuingMessageId !== null) {
        transportRefs.stopContinuation?.();
        return;
      }

      // A workflow run is stopped on the server, which keeps finished steps and
      // writes the message from them; the stream then ends on its own.
      const status = transportRefs.getStatus?.();
      if (
        (status === "streaming" || status === "submitted") &&
        (await stopChatWorkflowRun(apiUrl, chatId))
      ) {
        return;
      }

      transportRefs.markStopped?.();
      await transportRefs.stopChat?.();
    },
    sendMessage: (message, options) => {
      const {
        editingMessageId,
        continuingMessageId,
        modelId: currentModelId,
        continuationError,
      } = get();
      if (editingMessageId !== null) {
        return Promise.resolve();
      }

      if (continuingMessageId !== null) {
        return Promise.resolve();
      }

      if (!transportRefs.sendMessage || !currentModelId) {
        return Promise.resolve();
      }

      if (continuationError !== null) {
        set((current) => ({ ...current, continuationError: null }));
      }

      get().closeRevisionComposer();
      transportRefs.markTabTouched?.();

      return transportRefs.sendMessage(message, {
        ...options,
        body: { ...options?.body, modelId: currentModelId },
      });
    },
    respondToToolApproval: ({ id, approved, reason }) => {
      const { modelId: currentModelId } = get();
      if (!transportRefs.addToolApprovalResponse || !currentModelId) {
        return;
      }

      transportRefs.markTabTouched?.();

      // `sendAutomaticallyWhen` resumes the generation as soon as the last
      // approval is answered, so the model id has to ride along with it.
      void transportRefs.addToolApprovalResponse({
        id,
        approved,
        ...(reason ? { reason } : {}),
        options: { body: { modelId: currentModelId } },
      });
    },
    regenerateMessage: async (options) => {
      const { editingMessageId, continuingMessageId, modelId: currentModelId } = get();
      if (editingMessageId !== null) {
        return;
      }

      if (continuingMessageId !== null) {
        return;
      }

      if (!transportRefs.regenerate || !currentModelId) {
        return;
      }

      // Regenerating removes the old reply before the server answers, so a
      // workflow that can't run is caught here, with the reason, first.
      const workflowBlockReason = await getChatRequestWorkflowBlockReason({
        chatId,
        body: options?.body as Record<string, unknown> | undefined,
        messages: transportRefs.getMessages?.() ?? [],
      });
      if (workflowBlockReason) {
        toastManager.add({
          type: "error",
          title: "The workflow can't run",
          description: workflowBlockReason,
        });
        return;
      }

      if (get().continuationError !== null) {
        set((current) => ({ ...current, continuationError: null }));
      }

      // The regenerated message is replaced, so its note draft goes with it.
      set((current) => ({
        ...current,
        isRevisionComposerOpen: false,
        revisionComposer:
          current.revisionComposer?.messageId === options?.messageId
            ? null
            : current.revisionComposer,
      }));
      transportRefs.markTabTouched?.();

      return transportRefs.regenerate({
        ...options,
        body: { ...options?.body, modelId: currentModelId },
      });
    },
    openRevisionComposer: (messageId) => {
      const { editingMessageId, continuingMessageId, revisionComposer } = get();
      const status = transportRefs.getStatus?.() ?? "ready";
      if (
        editingMessageId !== null ||
        continuingMessageId !== null ||
        status === "streaming" ||
        status === "submitted"
      ) {
        return;
      }

      // The draft survives closing the popover, but only for its own message.
      set((current) => ({
        ...current,
        isRevisionComposerOpen: true,
        revisionComposer:
          revisionComposer?.messageId === messageId ? revisionComposer : { messageId, note: "" },
      }));
    },
    setRevisionComposerNote: (note) =>
      set((current) =>
        current.revisionComposer
          ? {
              ...current,
              revisionComposer: { ...current.revisionComposer, note },
            }
          : current,
      ),
    closeRevisionComposer: () =>
      set((current) =>
        current.isRevisionComposerOpen ? { ...current, isRevisionComposerOpen: false } : current,
      ),
    regenerateWithNote: async ({ messageId, sourceMessageId, note }) => {
      const trimmedNote = note.trim();
      if (trimmedNote.length === 0) {
        return;
      }

      // `regenerateMessage` clears the composer once the generation starts, so
      // the note survives if it bails.
      const revision: ChatRevisionRequest = {
        sourceMessageId,
        note: trimmedNote,
      };
      await get().regenerateMessage({ messageId, body: { revision } });
    },
    regenerateWithWorkflow: async (messageId, workflowId) => {
      await get().regenerateMessage({
        messageId,
        body: workflowId ? { workflow: { workflowId } } : { noWorkflow: true },
      });
    },
    rerunWorkflowFrom: async (messageId, nodeId) => {
      await get().regenerateMessage({
        messageId,
        body: { workflow: { rerun: { sourceMessageId: messageId, nodeId } } },
      });
    },
    applyWorkflowStep: async (messageId, nodeId, iteration) => {
      const { editingMessageId, continuingMessageId } = get();
      const status = transportRefs.getStatus?.() ?? "ready";
      if (
        editingMessageId !== null ||
        continuingMessageId !== null ||
        status === "streaming" ||
        status === "submitted" ||
        !transportRefs.setMessages
      ) {
        return;
      }
      transportRefs.markTabTouched?.();
      transportRefs.setMessages(
        await messagesApi.applyWorkflowStepAsMessage(messageId, nodeId, iteration),
      );
    },
    continueMessage: async (messageId) => {
      const {
        editingMessageId,
        continuingMessageId,
        modelId: currentModelId,
        continuationError,
      } = get();
      const status = transportRefs.getStatus?.() ?? "ready";
      const isBusy = status === "streaming" || status === "submitted";

      if (editingMessageId !== null || continuingMessageId !== null || isBusy) {
        return;
      }

      if (!currentModelId || !transportRefs.getMessages || !transportRefs.setMessages) {
        return;
      }

      const currentMessages = transportRefs.getMessages();
      const baselineMessages = structuredClone(currentMessages) as HanokiUiMessage[];
      const messageIndex = baselineMessages.findIndex((message) => message.id === messageId);

      if (messageIndex === -1) {
        set((current) => ({
          ...current,
          continuationError: `Message "${messageId}" is not available for continuation.`,
        }));
        return;
      }

      const targetMessage = baselineMessages[messageIndex];
      if (!targetMessage || targetMessage.role !== "assistant") {
        set((current) => ({
          ...current,
          continuationError: `Message "${messageId}" is not available for continuation.`,
        }));
        return;
      }

      if (continuationError !== null) {
        set((current) => ({ ...current, continuationError: null }));
      }

      set((current) => ({
        ...current,
        continuingMessageId: messageId,
        continuationError: null,
        isRevisionComposerOpen: false,
      }));

      transportRefs.markTabTouched?.();

      const requestMessages = baselineMessages.slice(0, messageIndex + 1);
      const continuationTransport = createChatTransport(apiUrl, chatId);
      const continuationAbortController = new AbortController();
      let lastStreamedContinuationMessage: HanokiUiMessage | null = null;
      let didStreamFinish = false;

      transportRefs.stopContinuation = () => {
        continuationAbortController.abort();
      };

      try {
        const stream = await continuationTransport.sendMessages({
          abortSignal: continuationAbortController.signal,
          body: {
            mode: "continue-message",
            modelId: currentModelId,
            targetMessageId: messageId,
          },
          chatId,
          messageId: undefined,
          messages: requestMessages,
          trigger: "submit-message",
        });

        const CONTINUATION_THROTTLE_MS = 50;
        let lastPublishedAt = 0;
        let flushTimer: ReturnType<typeof setTimeout> | null = null;
        const clearFlushTimer = () => {
          if (flushTimer !== null) {
            clearTimeout(flushTimer);
            flushTimer = null;
          }
        };
        const publishLatest = () => {
          clearFlushTimer();
          if (!lastStreamedContinuationMessage) return;
          lastPublishedAt = Date.now();
          const snapshot = lastStreamedContinuationMessage;
          React.startTransition(() => {
            transportRefs.setMessages?.(replaceMessageById(baselineMessages, messageId, snapshot));
          });
        };

        try {
          for await (const streamedMessage of readUIMessageStream<HanokiUiMessage>({
            message: structuredClone(targetMessage) as HanokiUiMessage,
            stream,
            // The server reports failures as an `error` chunk. Without this the
            // SDK hands it to `onError` and keeps going, so the loop ends as if
            // the continuation succeeded and the failure is never shown.
            terminateOnError: true,
          })) {
            const mergedMessage = mergeContinuationMessage(targetMessage, streamedMessage);
            lastStreamedContinuationMessage = structuredClone(mergedMessage) as HanokiUiMessage;

            const elapsed = Date.now() - lastPublishedAt;
            if (elapsed >= CONTINUATION_THROTTLE_MS) {
              publishLatest();
            } else if (flushTimer === null) {
              flushTimer = setTimeout(publishLatest, CONTINUATION_THROTTLE_MS - elapsed);
            }
          }
        } finally {
          clearFlushTimer();
        }

        didStreamFinish = true;

        const persistedMessages = await messagesApi.listMessages(chatId);
        React.startTransition(() => {
          transportRefs.setMessages?.(persistedMessages);
        });

        set((current) => ({
          ...current,
          continuingMessageId: null,
          continuationError: null,
        }));
      } catch (error) {
        // Stopping is not a failure: the user keeps whatever streamed so far.
        // The signal is checked directly because an aborted read can surface as
        // a DOMException, a wrapped cause, or a plain fetch error.
        if (continuationAbortController.signal.aborted || isAbortError(error)) {
          const optimisticMessages = lastStreamedContinuationMessage
            ? replaceMessageById(
                baselineMessages,
                messageId,
                structuredClone(lastStreamedContinuationMessage) as HanokiUiMessage,
              )
            : baselineMessages;

          React.startTransition(() => {
            transportRefs.setMessages?.(optimisticMessages);
          });

          set((current) => ({
            ...current,
            continuingMessageId: null,
            continuationError: null,
          }));

          return;
        }

        if (!didStreamFinish) {
          React.startTransition(() => {
            transportRefs.setMessages?.(baselineMessages);
          });
        }

        set((current) => ({
          ...current,
          continuingMessageId: null,
          continuationError: getErrorMessage(error, "Failed to continue the message."),
        }));
      } finally {
        transportRefs.stopContinuation = null;
      }
    },
    switchBranch: async (branchId) => {
      const { editingMessageId, continuingMessageId } = get();
      if (editingMessageId !== null || continuingMessageId !== null) {
        return;
      }

      if (!transportRefs.setMessages) return;
      get().closeRevisionComposer();
      const newMessages = await messagesApi.switchBranch(chatId, branchId);
      transportRefs.setMessages(newMessages);
    },
    startEditingMessage: (messageId) =>
      set((current) => {
        const status = transportRefs.getStatus?.() ?? "ready";
        const isBusy = status === "streaming" || status === "submitted";

        if (
          isBusy ||
          current.continuingMessageId !== null ||
          (current.editingMessageId !== null && current.editingMessageId !== messageId)
        ) {
          return current;
        }

        if (current.editingMessageId === messageId) {
          return current;
        }

        return {
          ...current,
          editingMessageId: messageId,
          isRevisionComposerOpen: false,
        };
      }),
    stopEditingMessage: () =>
      set((current) => {
        if (current.editingMessageId === null) {
          return current;
        }

        return {
          ...current,
          editingMessageId: null,
        };
      }),
    submitEditedMessage: async (messageId, document, behavior) => {
      const parsedDocument = parseTiptapDocument(document);
      if (
        !parsedDocument.ok ||
        !parsedDocument.value.displayText.trim() ||
        !transportRefs.setMessages
      ) {
        return;
      }

      const currentMessages = transportRefs.getMessages?.() ?? [];
      const messageIndex = currentMessages.findIndex((message) => message.id === messageId);

      if (messageIndex === -1) {
        throw new Error(`Message "${messageId}" is not available for editing.`);
      }

      const message = currentMessages[messageIndex];
      if (!message || (message.role !== "user" && message.role !== "assistant")) {
        throw new Error(`Message "${messageId}" is not available for editing.`);
      }

      const currentModelId = get().modelId;
      if (message.role === "user" && !currentModelId) {
        return;
      }

      set((current) => ({
        ...current,
        editingMessageId: null,
      }));

      const persistedMessages = await messagesApi.editMessage(messageId, document, behavior);
      transportRefs.setMessages(persistedMessages);

      if (message.role === "assistant" || behavior !== "branch") {
        return;
      }

      await get().regenerateMessage();
    },
    deleteMessage: async (messageId, scope) => {
      const { editingMessageId, continuingMessageId } = get();
      if (editingMessageId !== null || continuingMessageId !== null) {
        return;
      }

      if (!transportRefs.setMessages) return;
      get().closeRevisionComposer();
      const newMessages = await messagesApi.deleteMessage(messageId, scope);
      transportRefs.setMessages(newMessages);
    },
  }));
}

export function ChatContextProvider({
  chatId,
  apiUrl,
  initialModelId,
  enabledModelIds,
  children,
}: ChatContextProviderProps) {
  const chat = useChatStore((state) => state.chatEntries.get(chatId) ?? null);
  const getOrCreateChat = useChatStore((state) => state.getOrCreateChat);

  // Before paint: the `null` render below must never reach the screen as an empty pane.
  React.useLayoutEffect(() => {
    getOrCreateChat(chatId, apiUrl);
  }, [apiUrl, chatId, getOrCreateChat]);

  if (!chat) {
    return null;
  }

  return (
    <InitializedChatContextProvider
      chat={chat}
      chatId={chatId}
      apiUrl={apiUrl}
      initialModelId={initialModelId}
      enabledModelIds={enabledModelIds}
    >
      {children}
    </InitializedChatContextProvider>
  );
}

function InitializedChatContextProvider({
  chat,
  chatId,
  apiUrl,
  initialModelId,
  enabledModelIds,
  children,
}: ChatContextProviderProps & { chat: Chat<HanokiUiMessage> }) {
  // const { markTabTouched } = useChatTabsState();
  const wasStoppedRef = React.useRef(false);
  const transportRefs = React.useRef<ChatTransportRefs>({
    sendMessage: null,
    addToolApprovalResponse: null,
    regenerate: null,
    stopChat: null,
    stopContinuation: null,
    getMessages: null,
    getStatus: null,
    setMessages: null,
    markTabTouched: null,
    markStopped: null,
  });
  const storeRef = React.useRef<ChatContextStoreApi | null>(null);

  if (!storeRef.current) {
    storeRef.current = createChatContextStore({
      chatId,
      apiUrl,
      initialModelId: resolveModelId(enabledModelIds, initialModelId),
      isHistoryLoading: chat.messages.length === 0,
      transportRefs: transportRefs.current,
    });
  }

  const store = storeRef.current;
  transportRefs.current.sendMessage = chat.sendMessage;
  transportRefs.current.addToolApprovalResponse = chat.addToolApprovalResponse;
  transportRefs.current.regenerate = chat.regenerate;
  transportRefs.current.stopChat = chat.stop;
  transportRefs.current.getMessages = () => chat.messages;
  transportRefs.current.getStatus = () => chat.status;
  transportRefs.current.setMessages = (messagesParam) => {
    const nextMessages =
      typeof messagesParam === "function" ? messagesParam(chat.messages) : messagesParam;
    const reconciledMessages = reconcileMessages(chat.messages, nextMessages);

    if (reconciledMessages === chat.messages) {
      return;
    }

    chat.messages = reconciledMessages;
  };
  transportRefs.current.markTabTouched = () => {
    // FIXME: placeholder
  };
  transportRefs.current.markStopped = () => {
    wasStoppedRef.current = true;
  };

  React.useEffect(() => {
    const nextModelId = resolveModelId(enabledModelIds, initialModelId);

    if (store.getState().modelId !== nextModelId) {
      store.getState().setModelId(nextModelId);
    }
  }, [enabledModelIds, initialModelId, store]);

  // The queue drains even after this view unmounts, so it keeps the model and the send path of
  // the last mounted view, and waits whenever this view is mid-edit or mid-continuation.
  React.useEffect(() => {
    const sync = (state: ChatContextState) => {
      setChatQueueModelId(chatId, state.modelId);
      setChatQueueHold(chatId, "editing-message", state.editingMessageId !== null);
      setChatQueueHold(chatId, "continuing-message", state.continuingMessageId !== null);
    };
    sync(store.getState());
    const unsubscribe = store.subscribe(sync);
    const unregister = registerChatQueueSender(chatId, ({ document, attachments }) => {
      void store.getState().sendMessage({
        parts: createComposerMessageParts(document, attachments),
        metadata: { parentId: chat.messages.at(-1)?.id ?? null },
      });
    });

    return () => {
      unsubscribe();
      unregister();
      setChatQueueHold(chatId, "editing-message", false);
      setChatQueueHold(chatId, "continuing-message", false);
    };
  }, [chat, chatId, store]);

  React.useEffect(() => {
    let isDisposed = false;
    let prevStatus = chat.status;
    const unsubscribe = chat["~registerStatusCallback"](() => {
      const nextStatus = chat.status;
      const didFinishStreaming =
        (prevStatus === "streaming" || prevStatus === "submitted") && nextStatus === "ready";
      // The server records the model + effort once it accepts the request.
      const didLeaveSubmitted = prevStatus === "submitted" && nextStatus !== "submitted";
      prevStatus = nextStatus;

      if (didLeaveSubmitted) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.models.recent(),
          exact: true,
        });
      }

      if (!didFinishStreaming) {
        return;
      }

      if (wasStoppedRef.current) {
        wasStoppedRef.current = false;
        // Generation was stopped explicitly — the UI already has the streamed
        // content, so leave it as-is rather than reloading stale DB data.
        return;
      }

      // A queued message waits for the saved history, so it chains onto the persisted reply.
      setChatQueueHold(chatId, "history-reload", true);
      void messagesApi
        .listMessages(chatId)
        .then((persistedMessages) => {
          // A newer request already took over; its messages are ahead of what was read.
          if (isDisposed || chat.status !== "ready") {
            return;
          }

          transportRefs.current.setMessages?.(persistedMessages);
        })
        .finally(() => setChatQueueHold(chatId, "history-reload", false));
    });

    return () => {
      isDisposed = true;
      unsubscribe();
      setChatQueueHold(chatId, "history-reload", false);
    };
  }, [chat, chatId, wasStoppedRef]);

  React.useEffect(() => {
    let isDisposed = false;

    // If the Chat already has messages (e.g. returning to a tab that was
    // already loaded), skip re-loading so we don't lose streaming state.
    if (chat.messages.length > 0) {
      setChatQueueHold(chatId, "history-loading", false);
      store.setState((current) =>
        current.isHistoryLoading ? { ...current, isHistoryLoading: false } : current,
      );
      return;
    }

    store.setState((current) => {
      if (current.historyError === null) {
        return current;
      }

      return { ...current, historyError: null };
    });

    // A new tab's first message is queued before its chat mounts; letting go of it sends it.
    setChatQueueHold(chatId, "history-loading", true);

    void loadChatHistory(chat)
      .then(() => {
        if (isDisposed) {
          return;
        }

        store.setState((current) => ({ ...current, isHistoryLoading: false }));
      })
      .catch((loadError) => {
        if (isDisposed) {
          return;
        }

        const message =
          loadError instanceof Error && loadError.message.trim()
            ? loadError.message
            : "Failed to load chat messages.";

        store.setState((current) => ({
          ...current,
          isHistoryLoading: false,
          historyError: message,
        }));
      })
      .finally(() => {
        if (!isDisposed) setChatQueueHold(chatId, "history-loading", false);
      });

    return () => {
      isDisposed = true;
      setChatQueueHold(chatId, "history-loading", false);
    };
  }, [chat, chatId, store]);

  return (
    <ChatSessionContext.Provider value={chat}>
      <ChatContext.Provider value={store}>{children}</ChatContext.Provider>
    </ChatSessionContext.Provider>
  );
}

export function useChatContext<T>(selector: (state: ChatContextState) => T): T {
  const context = React.useContext(ChatContext);

  if (!context) {
    throw new Error("ChatContext is not available");
  }

  return useStore(context, selector);
}

function useChatSession() {
  const chat = React.useContext(ChatSessionContext);

  if (!chat) {
    throw new Error("Chat session is not available");
  }

  return chat;
}

function useChatSnapshot<T>(
  subscribe: (onStoreChange: () => void) => () => void,
  getSnapshot: () => T,
): T {
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function useChatStatusValue() {
  const chat = useChatSession();
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => chat["~registerStatusCallback"](onStoreChange),
    [chat],
  );
  const getSnapshot = React.useCallback(() => chat.status, [chat]);

  return useChatSnapshot(subscribe, getSnapshot);
}

export function useChatId() {
  return useChatContext((state) => state.chatId);
}

export function useChatModelId() {
  return useChatContext((state) => state.modelId);
}

export function useSetChatModelId() {
  return useChatContext((state) => state.setModelId);
}

export function useChatMessages() {
  const chat = useChatSession();
  const subscribe = React.useCallback(
    (onStoreChange: () => void) =>
      chat["~registerMessagesCallback"](onStoreChange, CHAT_STREAM_THROTTLE_MS),
    [chat],
  );
  const getSnapshot = React.useCallback(() => chat.messages, [chat]);

  return useChatSnapshot(subscribe, getSnapshot);
}

/**
 * Snapshot of the trailing message that only changes identity when the message
 * itself changes — so consumers do not re-render on every streamed chunk.
 */
export function useChatLastMessage(): {
  id: string;
  role: HanokiUiMessage["role"];
} | null {
  const chat = useChatSession();
  const cacheRef = React.useRef<{
    id: string;
    role: HanokiUiMessage["role"];
  } | null>(null);
  const subscribe = React.useCallback(
    (onStoreChange: () => void) =>
      chat["~registerMessagesCallback"](onStoreChange, CHAT_STREAM_THROTTLE_MS),
    [chat],
  );
  const getSnapshot = React.useCallback(() => {
    const last = chat.messages.at(-1);
    const cached = cacheRef.current;

    if (!last) {
      cacheRef.current = null;
      return null;
    }

    if (cached && cached.id === last.id && cached.role === last.role) {
      return cached;
    }

    cacheRef.current = { id: last.id, role: last.role };
    return cacheRef.current;
  }, [chat]);

  return useChatSnapshot(subscribe, getSnapshot);
}

interface ChatContextUsage {
  latest: LatestContextUsage;
  cost: BranchCost | null;
}

/**
 * Context-window usage and running cost of the current branch. Re-derived on
 * each throttled stream tick, but keeps its identity until the result changes.
 */
export function useChatContextUsage(): ChatContextUsage {
  const chat = useChatSession();
  const cacheRef = React.useRef<{
    key: string;
    value: ChatContextUsage;
  } | null>(null);
  const subscribe = React.useCallback(
    (onStoreChange: () => void) =>
      chat["~registerMessagesCallback"](onStoreChange, CHAT_STREAM_THROTTLE_MS),
    [chat],
  );
  const getSnapshot = React.useCallback(() => {
    const value = {
      latest: getLatestContextUsage(chat.messages),
      cost: getBranchCost(chat.messages),
    };
    const key = JSON.stringify(value);

    if (cacheRef.current?.key !== key) {
      cacheRef.current = { key, value };
    }

    return cacheRef.current.value;
  }, [chat]);

  return useChatSnapshot(subscribe, getSnapshot);
}

interface ChatFileMessages {
  /** Changes with the branch's messages and files, not with the words of a reply. */
  key: string;
  messages: HanokiUiMessage[];
}

/** The current branch's messages that carry files. Keeps its identity while a reply streams. */
export function useChatFileMessages(): ChatFileMessages {
  const chat = useChatSession();
  const cacheRef = React.useRef<ChatFileMessages | null>(null);
  const subscribe = React.useCallback(
    (onStoreChange: () => void) =>
      chat["~registerMessagesCallback"](onStoreChange, CHAT_STREAM_THROTTLE_MS),
    [chat],
  );
  const getSnapshot = React.useCallback(() => {
    let key = "";
    for (let i = 0; i < chat.messages.length; i += 1) {
      const message = chat.messages[i]!;
      if (i > 0) key += "\n";
      key += message.id;
      for (const part of message.parts) {
        if (part.type === "file" && getAttachmentId(part.url) !== null) {
          key += ` ${part.url}`;
        }
      }
    }

    if (cacheRef.current?.key !== key) {
      cacheRef.current = {
        key,
        messages: chat.messages.filter((message) => getAttachmentParts(message).length > 0),
      };
    }

    return cacheRef.current;
  }, [chat]);

  return useChatSnapshot(subscribe, getSnapshot);
}

/** Reads the current messages on demand, without subscribing to them. */
export function useChatGetMessages() {
  const chat = useChatSession();
  return React.useCallback(() => chat.messages, [chat]);
}

export function useChatSendMessage() {
  return useChatContext((state) => state.sendMessage);
}

export function useChatStop() {
  return useChatContext((state) => state.stopGeneration);
}

export function useChatRespondToToolApproval() {
  return useChatContext((state) => state.respondToToolApproval);
}

export function useChatRegenerateMessage() {
  return useChatContext((state) => state.regenerateMessage);
}

export function useChatRegenerateWithNote() {
  return useChatContext((state) => state.regenerateWithNote);
}

/** The open "Regenerate with note" composer for `messageId`, or null. */
export function useChatRevisionComposer(messageId: string) {
  const note = useChatContext((state) =>
    state.isRevisionComposerOpen && state.revisionComposer?.messageId === messageId
      ? state.revisionComposer.note
      : null,
  );
  const open = useChatContext((state) => state.openRevisionComposer);
  const setNote = useChatContext((state) => state.setRevisionComposerNote);
  const close = useChatContext((state) => state.closeRevisionComposer);

  return React.useMemo(
    () => ({ isOpen: note !== null, note: note ?? "", open, setNote, close }),
    [note, open, setNote, close],
  );
}

export function useChatIsRevisionComposerOpen() {
  return useChatContext((state) => state.isRevisionComposerOpen);
}

export function useChatRegenerateWithWorkflow() {
  return useChatContext((state) => state.regenerateWithWorkflow);
}

export function useChatRerunWorkflowFrom() {
  return useChatContext((state) => state.rerunWorkflowFrom);
}

export function useChatApplyWorkflowStep() {
  return useChatContext((state) => state.applyWorkflowStep);
}

export function useChatContinueMessage() {
  return useChatContext((state) => state.continueMessage);
}

function useChatTransportBusy() {
  const status = useChatStatusValue();
  return status === "streaming" || status === "submitted";
}

export function useChatIsStreaming() {
  return useChatStatusValue() === "streaming";
}

export function useChatCanStop() {
  const isTransportBusy = useChatTransportBusy();
  const continuingMessageId = useChatContext((state) => state.continuingMessageId);

  return isTransportBusy || continuingMessageId !== null;
}

export function useChatIsBusy() {
  const isTransportBusy = useChatTransportBusy();
  const continuingMessageId = useChatContext((state) => state.continuingMessageId);

  return isTransportBusy || continuingMessageId !== null;
}

export function useChatIsSaveMode() {
  return useChatContext((state) => state.editingMessageId !== null);
}

export function useChatIsInteractionLocked() {
  const isBusy = useChatIsBusy();
  const editingMessageId = useChatEditingMessageId();

  return isBusy || editingMessageId !== null;
}

export function useChatError() {
  const chat = useChatSession();
  const continuationError = useChatContext((state) => state.continuationError);
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => chat["~registerErrorCallback"](onStoreChange),
    [chat],
  );
  const getSnapshot = React.useCallback(() => chat.error, [chat]);
  const chatError = useChatSnapshot(subscribe, getSnapshot);

  return React.useMemo(() => {
    if (continuationError) {
      return new Error(continuationError);
    }

    return chatError;
  }, [chatError, continuationError]);
}

export function useChatIsHistoryLoading() {
  return useChatContext((state) => state.isHistoryLoading);
}

export function useChatHistoryError() {
  return useChatContext((state) => state.historyError);
}

export function useChatSwitchBranch() {
  return useChatContext((state) => state.switchBranch);
}

export function useChatEditingMessageId() {
  return useChatContext((state) => state.editingMessageId);
}

export function useChatContinuingMessageId() {
  return useChatContext((state) => state.continuingMessageId);
}

export function useChatStartEditingMessage() {
  return useChatContext((state) => state.startEditingMessage);
}

export function useChatStopEditingMessage() {
  return useChatContext((state) => state.stopEditingMessage);
}

export function useChatSubmitEditedMessage() {
  return useChatContext((state) => state.submitEditedMessage);
}

export function useChatDeleteMessage() {
  return useChatContext((state) => state.deleteMessage);
}

export function resolveModelId(enabledModelIds: readonly string[], currentModelId: string | null) {
  if (currentModelId && enabledModelIds.includes(currentModelId)) {
    return currentModelId;
  }

  return enabledModelIds[0] ?? null;
}

function replaceMessageById(
  messages: readonly HanokiUiMessage[],
  messageId: string,
  nextMessage: HanokiUiMessage,
) {
  return messages.map((message) => (message.id === messageId ? nextMessage : message));
}

function reconcileMessages(currentMessages: HanokiUiMessage[], nextMessages: HanokiUiMessage[]) {
  if (currentMessages.length === 0) {
    return [...nextMessages];
  }

  let didChange = currentMessages.length !== nextMessages.length;
  const reconciledMessages = nextMessages.map((nextMessage, index) => {
    const currentMessage = currentMessages[index];

    if (currentMessage && areMessagesEquivalent(currentMessage, nextMessage)) {
      return currentMessage;
    }

    didChange = true;
    return nextMessage;
  });

  return didChange ? reconciledMessages : currentMessages;
}

function areMessagesEquivalent(currentMessage: HanokiUiMessage, nextMessage: HanokiUiMessage) {
  if (currentMessage === nextMessage) {
    return true;
  }

  if (
    currentMessage.id !== nextMessage.id ||
    currentMessage.role !== nextMessage.role ||
    currentMessage.parts.length !== nextMessage.parts.length
  ) {
    return false;
  }

  const partsEqual =
    currentMessage.parts === nextMessage.parts ||
    JSON.stringify(currentMessage.parts) === JSON.stringify(nextMessage.parts);
  if (!partsEqual) {
    return false;
  }

  return (
    currentMessage.metadata === nextMessage.metadata ||
    JSON.stringify(currentMessage.metadata ?? null) === JSON.stringify(nextMessage.metadata ?? null)
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

function mergeContinuationMessage(
  originalMessage: HanokiUiMessage,
  streamedMessage: HanokiUiMessage,
): HanokiUiMessage {
  const mergedMetadata = normalizeChatMessageMetadata(
    {
      ...originalMessage.metadata,
      ...streamedMessage.metadata,
    },
    originalMessage.metadata?.parentId ?? null,
  );

  return {
    ...streamedMessage,
    parts: appendContinuationParts(
      originalMessage.parts,
      getContinuationParts(originalMessage.parts, streamedMessage.parts),
    ),
    metadata: mergedMetadata,
  };
}
