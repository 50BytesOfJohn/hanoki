import * as React from "react";
import { Button as HkButton } from "@hanoki/ui/components/button";
import { DropOverlay } from "@hanoki/ui/components/attachments";
import { Sheet, SheetBar, SheetControls } from "@hanoki/ui/components/sheet";
import { Spacer } from "@hanoki/ui/components/stack";
import { Glow } from "@hanoki/ui/components/glow";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hanoki/ui/components/menu";
import { ThisChatSlots } from "./this-chat-sidebar";
import type { Editor } from "@tiptap/core";
import { useQuery } from "@tanstack/react-query";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useDebouncedCallback } from "@tanstack/react-pacer";

import { ArrowDown01Icon, ArrowUp02Icon, StopIcon } from "@hugeicons/core-free-icons";
import { toastManager } from "@/components/ui/toast";
import {
  useChatCanStop,
  ChatContextProvider,
  useChatEditingMessageId,
  useChatContinueMessage,
  useChatRegenerateMessage,
  useChatIsInteractionLocked,
  useChatIsStreaming,
  useChatId,
  useChatGetMessages,
  useChatHistoryError,
  useChatIsHistoryLoading,
  useChatLastMessage,
  useChatModelId,
  useChatSendMessage,
  useChatStop,
  resolveModelId,
} from "@/features/chat/chat-context";
import { getChatQueryOptions } from "@/queries/chats";
import { useIsActiveChatPane, useIsActiveChatTab } from "@/features/chat/chat-pane-context";
import { ChatScrollToBottomProvider } from "@/features/chat/chat-scroll-context";
import { useChatScrollActions } from "@/features/chat/chat-scroll-actions-context";
import { useScrollToBottom } from "@/hooks/use-scroll-to-bottom";
import { useUpdateChatSettings } from "@/mutations/chats";
import { cn } from "cn";
import { listEnabledModelsQueryOptions } from "@/queries/models";
import { globalChatSettingsQueryOptions } from "@/queries/settings";
import { useSystemStore, selectAiServerPort, selectAiServerReady } from "@/stores/system-store";
import {
  enqueue,
  moveToFront,
  removeItem,
  EMPTY_CHAT_QUEUE,
  restoreItem,
  toQueuePreview,
  updateItem,
} from "@/stores/chat-queue";
import {
  getChatQueue,
  resumeChatQueue,
  setChatQueueHold,
  updateChatQueue,
  useChatQueue,
} from "@/stores/chat-queue-store";
import type { ChatAttachment } from "@shared/chat/attachments";
import { createComposerMessageParts } from "@shared/chat/composer-message";
import { createUuidV7 } from "@shared/uuidv7";
import {
  createEmptyTiptapDocument,
  createTiptapDocumentFromText,
  parseTiptapDocument,
  type TiptapDocument,
} from "@shared/tiptap/document";
import { ComposerAttachments } from "./attachments/composer-attachments";
import { useComposerAttachments } from "./attachments/use-composer-attachments";
import { useFileDrop } from "./attachments/use-file-drop";
import { ChatMessageQueue } from "./chat-message-queue";
import { ChatMessageHotkeys } from "./chat-message-hotkeys";
import { WORKS_IN_EDITOR } from "@/providers/hotkeys-provider";
import { useWorkspaceStore } from "../workspace/store";
import { Conversation } from "./conversation";
import { useAnswerMessageReveal } from "./message-reveal";
import { useSumiPromptActions } from "./sumi-prompt-action";
import { ComposerPlusMenu } from "./composer-plus-menu";
import { ChatComposerEditor } from "./tiptap-editor";
import { ChatModelPicker } from "./model-picker/chat-model-picker";
import { useChatModelSelection } from "./model-picker/use-chat-model-selection";
import { useToolApprovalActions } from "./tool-approval-actions";
import { useChatWorkflowStatus } from "../workflow/workflow-model-availability";

const STOP_GENERATION_HOTKEY = { key: ".", mod: true } as const;
const STOP_GENERATION_SHORTCUT = "mod+.";
// 24 px of air below the pane's floating head (36 px).
const MESSAGE_NAVIGATION_TOP_OFFSET = 24 + 36;
const MESSAGE_NAVIGATION_VISIBILITY_PADDING = 8;

export function ChatPage() {
  const currentChatId = useWorkspaceStore((s) => s.currentChatId);

  if (currentChatId) {
    return <ActiveChatView chatId={currentChatId} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 pt-15.5 pb-6">
      <p className="text-sm text-muted-foreground">
        No chat selected. Open a chat from the sidebar.
      </p>
    </div>
  );
}

export function ActiveChatView({ chatId }: { chatId: string }) {
  const serverStatus = useSystemStore((s) => s.aiServer.status);
  const serverError = useSystemStore((s) => s.aiServer.error);
  const port = useSystemStore(selectAiServerPort);
  const isReady = useSystemStore(selectAiServerReady);

  const { data: enabledModels = [], isPending: isModelsPending } = useQuery(
    listEnabledModelsQueryOptions,
  );
  const enabledModelIds = React.useMemo(
    () => enabledModels.map((model) => model.id),
    [enabledModels],
  );
  const apiUrl = port ? `http://127.0.0.1:${port}/api/chat` : "";

  const { data: chat, error: chatError } = useQuery(getChatQueryOptions(chatId));
  const initialModelId = React.useMemo(
    () => resolveModelId(enabledModelIds, chat?.data.settings.modelId ?? null),
    [chat?.data.settings.modelId, enabledModelIds],
  );
  const chatErrorMessage =
    chatError instanceof Error && chatError.message.trim() ? chatError.message : null;

  if (serverStatus === "starting" || serverStatus === "idle") {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 pt-15.5 pb-6">
        <p className="text-sm text-muted-foreground">AI server starting…</p>
      </div>
    );
  }

  if (serverStatus === "error") {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 pt-15.5 pb-6">
        <p className="text-sm text-destructive">AI server failed to start: {serverError}</p>
      </div>
    );
  }

  if (!isReady || enabledModels.length === 0) {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col px-6 pt-15.5 pb-6">
        <p className="text-sm text-muted-foreground">
          {!isModelsPending && enabledModels.length === 0
            ? "Enable a model in Settings to start chatting."
            : ""}
        </p>
      </div>
    );
  }

  if (chatErrorMessage) {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 pt-15.5 pb-6">
        <p className="text-sm text-destructive">{chatErrorMessage}</p>
      </div>
    );
  }

  // A local read that takes milliseconds: a "Loading…" line would only ever register as a flash.
  if (!chat) {
    return null;
  }

  return (
    <ChatContextProvider
      key={chatId}
      chatId={chatId}
      apiUrl={apiUrl}
      initialModelId={initialModelId}
      enabledModelIds={enabledModelIds}
    >
      <ActiveChatContent />
    </ChatContextProvider>
  );
}

// Only the focused pane fills the window's This chat sidebar and status bar.
// Memoized, so typing in the composer doesn't draw them again.
const FocusedChatSlots = React.memo(function FocusedChatSlots(
  props: React.ComponentProps<typeof ThisChatSlots>,
) {
  return useIsActiveChatPane() ? <ThisChatSlots {...props} /> : null;
});

function ActiveChatContent() {
  const chatId = useChatId();
  const [input, setInput] = React.useState<TiptapDocument>(() => {
    const draft = useWorkspaceStore.getState().chatDrafts[chatId];
    if (typeof draft === "string") {
      return createTiptapDocumentFromText(draft);
    }
    const parsed = parseTiptapDocument(draft);
    return parsed.ok ? parsed.value.document : createEmptyTiptapDocument();
  });
  const inputRef = React.useRef(input);
  const composerEditorRef = React.useRef<Editor | null>(null);
  // A queued message open in the composer. The draft it displaced waits in `stash` and comes
  // back on save or cancel, so editing a queued message never costs the user what they typed.
  const [queueEdit, setQueueEdit] = React.useState<{
    id: string;
    stash: TiptapDocument;
  } | null>(null);
  const queueEditRef = React.useRef(queueEdit);
  queueEditRef.current = queueEdit;
  const files = useComposerAttachments(chatId);
  const { setEdit: setEditedFiles, clear: clearFiles } = files;
  const isReadingFiles = files.pending.length > 0;
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const saveDraft = useDebouncedCallback(
    (document: TiptapDocument) => useWorkspaceStore.getState().setChatDraft(chatId, document),
    { wait: 500 },
  );
  const updateInput = React.useCallback(
    (document: TiptapDocument) => {
      inputRef.current = document;
      setInput(document);
      // While a queued message is open, the saved draft stays the stashed one.
      if (!queueEditRef.current) {
        saveDraft(document);
      }
      // Typing is engagement: a half-written prompt shouldn't vanish with its preview tab.
      useWorkspaceStore.getState().keepItem(chatId);
    },
    [chatId, saveDraft],
  );

  // Convert legacy string drafts on load and flush on unmount so fast chat switches keep edits.
  React.useEffect(() => {
    useWorkspaceStore.getState().setChatDraft(chatId, inputRef.current);
    return () => {
      const edit = queueEditRef.current;
      useWorkspaceStore.getState().setChatDraft(chatId, edit?.stash ?? inputRef.current);
      // Leaving mid-edit keeps the queued message as it was, and lets the queue move again.
      if (edit && getChatQueue(chatId).editingId === edit.id) {
        updateChatQueue(chatId, (queue) => ({ ...queue, editingId: null }));
      }
    };
  }, [chatId]);
  const modelId = useChatModelId();
  const getMessages = useChatGetMessages();
  const sendMessage = useChatSendMessage();
  const regenerateMessage = useChatRegenerateMessage();
  const stopChat = useChatStop();
  const canStop = useChatCanStop();
  const isInteractionLocked = useChatIsInteractionLocked();
  const isEditingSentMessage = useChatEditingMessageId() !== null;
  const queue = useChatQueue(chatId);
  // A workflow that can't run (deleted, unreadable, or a step's model gone)
  // would fail the request after the composer clears; fix it first.
  const workflowBlockReason = useChatWorkflowStatus(chatId).blockReason;
  const isWorkflowBlocked = workflowBlockReason !== null;

  React.useEffect(() => {
    setChatQueueHold(chatId, "workflow-blocked", isWorkflowBlocked);
    return () => setChatQueueHold(chatId, "workflow-blocked", false);
  }, [chatId, isWorkflowBlocked]);
  const isStreaming = useChatIsStreaming();
  const isActiveTab = useIsActiveChatTab();
  const isActivePane = useIsActiveChatPane();
  useAnswerMessageReveal(isActivePane);
  const { containerRef, anchorRef, scrollToBottom } = useScrollToBottom(
    chatId,
    isStreaming,
    isActiveTab,
  );
  const jumpToMessage = React.useCallback(
    (direction: "next" | "previous") => {
      const container = containerRef.current;

      if (!container) {
        return;
      }

      const messageElements = Array.from(
        container.querySelectorAll<HTMLElement>("[data-chat-message-id]"),
      );

      if (messageElements.length === 0) {
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const composer = container.querySelector<HTMLElement>("[data-chat-composer-shell='true']");
      const composerRect = composer?.getBoundingClientRect();
      const viewportTop = containerRect.top + MESSAGE_NAVIGATION_VISIBILITY_PADDING;
      const viewportBottom =
        composerRect &&
        composerRect.top < containerRect.bottom &&
        composerRect.bottom > containerRect.top
          ? Math.min(containerRect.bottom, composerRect.top) - MESSAGE_NAVIGATION_VISIBILITY_PADDING
          : containerRect.bottom - MESSAGE_NAVIGATION_VISIBILITY_PADDING;

      const visibleMessageIndexes: number[] = [];
      let lastMessageBeforeViewportIndex = -1;
      let firstMessageAfterViewportIndex = messageElements.length;

      for (let index = 0; index < messageElements.length; index += 1) {
        const rect = messageElements[index].getBoundingClientRect();

        if (rect.bottom > viewportTop && rect.top < viewportBottom) {
          visibleMessageIndexes.push(index);
        } else if (rect.bottom <= viewportTop) {
          lastMessageBeforeViewportIndex = index;
        } else if (
          firstMessageAfterViewportIndex === messageElements.length &&
          rect.top >= viewportBottom
        ) {
          firstMessageAfterViewportIndex = index;
        }
      }

      const currentIndex =
        direction === "next"
          ? (visibleMessageIndexes.at(-1) ?? lastMessageBeforeViewportIndex)
          : (visibleMessageIndexes.at(0) ?? firstMessageAfterViewportIndex);
      const targetIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1;
      const target = messageElements[targetIndex];

      if (!target) {
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const top =
        container.scrollTop + targetRect.top - containerRect.top - MESSAGE_NAVIGATION_TOP_OFFSET;

      container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    },
    [containerRef],
  );
  const scrollToTop = React.useCallback(() => {
    containerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [containerRef]);
  const { registerScrollActions } = useChatScrollActions();

  // Before paint, or the pane header's buttons pop in a frame after the chat does.
  React.useLayoutEffect(() => {
    registerScrollActions({ scrollToTop, scrollToBottom });
    return () => registerScrollActions(null);
  }, [registerScrollActions, scrollToTop, scrollToBottom]);
  const { data: globalChatSettings } = useQuery(globalChatSettingsQueryOptions);
  const lastMessage = useChatLastMessage();
  const continueMessage = useChatContinueMessage();
  const isHistoryLoading = useChatIsHistoryLoading();
  const historyError = useChatHistoryError();
  // A new tab's first message arrives through the queue. Until it goes out, a moment after the
  // chat mounts, the chat is neither empty nor waiting on anything worth a row.
  const isFirstMessageLeaving =
    !lastMessage && queue.items.length > 0 && queue.pausedBy === null && !isWorkflowBlocked;
  const isEmpty = !lastMessage && !isHistoryLoading && !historyError;

  const promptStickyPosition = globalChatSettings?.promptStickyPosition ?? true;
  const submitBehavior = globalChatSettings?.formSubmitBehavior ?? "enter";
  const parsedInput = React.useMemo(() => parseTiptapDocument(input), [input]);
  const inputText = parsedInput.ok ? parsedInput.value.displayText : "";
  const inputIsTextOnly = parsedInput.ok && parsedInput.value.isTextOnly;
  const { attachments } = files;
  const hasMessage = inputText.trim().length > 0 || attachments.length > 0;
  const { add } = files;
  const addFiles = React.useCallback(
    (added: File[]) => {
      void add(added);
      composerEditorRef.current?.commands.focus();
    },
    [add],
  );
  const { isDragging, dropProps } = useFileDrop({
    isActive: isActivePane,
    disabled: isEditingSentMessage,
    onFiles: addFiles,
  });
  const { model } = useChatModelSelection();
  const { data: chat } = useQuery(getChatQueryOptions(chatId));
  // A workflow's steps each read the files with their own model.
  const readingModel = chat?.data.settings.workflowId ? null : model;
  const sumi = useSumiPromptActions({
    prompt: inputText,
    isDisabled: isInteractionLocked,
    canShorten: inputIsTextOnly,
    editorRef: composerEditorRef,
    onReplace: (text) => updateInput(createTiptapDocumentFromText(text)),
  });

  const continueLastReply = React.useCallback(
    (messageId: string) => {
      scrollToBottom();
      void continueMessage(messageId);
    },
    [continueMessage, scrollToBottom],
  );

  const stopGeneration = React.useCallback(() => {
    if (!canStop) {
      return;
    }

    void stopChat();
  }, [canStop, stopChat]);

  const focusComposer = React.useCallback(() => {
    requestAnimationFrame(() => composerEditorRef.current?.commands.focus("end"));
  }, []);

  const { addStored } = files;
  const addStoredFile = React.useCallback(
    (file: ChatAttachment) => {
      void addStored(file);
      focusComposer();
    },
    [addStored, focusComposer],
  );

  const endQueueEdit = React.useCallback(() => {
    const edit = queueEditRef.current;
    if (!edit) {
      return;
    }
    queueEditRef.current = null;
    setQueueEdit(null);
    updateInput(edit.stash);
    setEditedFiles(null);
    updateChatQueue(chatId, (current) =>
      current.editingId === edit.id ? { ...current, editingId: null } : current,
    );
    focusComposer();
  }, [chatId, focusComposer, setEditedFiles, updateInput]);

  const startQueueEdit = React.useCallback(
    (id: string) => {
      const item = getChatQueue(chatId).items.find((candidate) => candidate.id === id);
      if (!item || isEditingSentMessage) {
        return;
      }
      // Switching straight to another queued message keeps the original draft stashed.
      const stash = queueEditRef.current?.stash ?? inputRef.current;
      const edit = { id, stash };
      queueEditRef.current = edit;
      setQueueEdit(edit);
      updateInput(item.document);
      setEditedFiles(item.attachments);
      updateChatQueue(chatId, (current) => ({ ...current, editingId: id }));
      focusComposer();
    },
    [chatId, focusComposer, isEditingSentMessage, setEditedFiles, updateInput],
  );

  // A queued message removed or sent from elsewhere ends its edit.
  React.useEffect(() => {
    if (queueEdit && !queue.items.some((item) => item.id === queueEdit.id)) {
      endQueueEdit();
    }
  }, [endQueueEdit, queue.items, queueEdit]);

  const removeQueued = React.useCallback(
    (id: string) => {
      const current = getChatQueue(chatId);
      const index = current.items.findIndex((item) => item.id === id);
      const item = current.items[index];
      if (!item) {
        return;
      }
      updateChatQueue(chatId, (latest) => removeItem(latest, id));
      toastManager.add({
        title: "Queued message removed",
        actionProps: {
          children: "Undo",
          onClick: () => updateChatQueue(chatId, (latest) => restoreItem(latest, item, index)),
        },
      });
    },
    [chatId],
  );

  const sendQueuedNow = React.useCallback(
    (id: string) => {
      // Order is the point of a queue: "send now" jumps this one ahead and lets it go at once.
      updateChatQueue(chatId, (current) => ({
        ...moveToFront(current, id),
        pausedBy: null,
      }));
      if (canStop) {
        void stopChat({ pauseQueue: false });
      }
    },
    [canStop, chatId, stopChat],
  );

  const submitMessage = React.useCallback(() => {
    // Files still being read would be left behind.
    if (isReadingFiles) {
      return false;
    }
    const edit = queueEditRef.current;
    if (edit) {
      if (!parsedInput.ok) {
        return false;
      }
      const preview = toQueuePreview(parsedInput.value.displayText, attachments);
      // Saving an emptied message drops it, just like the row's remove button.
      updateChatQueue(chatId, (current) =>
        preview
          ? updateItem(current, edit.id, {
              document: parsedInput.value.document,
              attachments: [...attachments],
              preview,
            })
          : removeItem(current, edit.id),
      );
      endQueueEdit();
      return true;
    }

    if (
      !modelId ||
      !parsedInput.ok ||
      (!parsedInput.value.displayText.trim() && attachments.length === 0) ||
      isEditingSentMessage ||
      isWorkflowBlocked
    ) {
      return false;
    }

    // While a reply generates, or earlier messages are still waiting their turn, new ones line
    // up behind them. A paused queue doesn't hold back what the user sends next.
    const current = getChatQueue(chatId);
    if (canStop || (current.items.length > 0 && current.pausedBy === null)) {
      updateChatQueue(chatId, (latest) =>
        enqueue(latest, {
          id: createUuidV7(),
          document: parsedInput.value.document,
          attachments: [...attachments],
          preview: toQueuePreview(parsedInput.value.displayText, attachments),
        }),
      );
      updateInput(createEmptyTiptapDocument());
      clearFiles();
      return true;
    }

    scrollToBottom();
    void sendMessage({
      parts: createComposerMessageParts(parsedInput.value.document, attachments),
      metadata: {
        parentId: getMessages().at(-1)?.id ?? null,
      },
    });
    updateInput(createEmptyTiptapDocument());
    clearFiles();
    return true;
  }, [
    attachments,
    canStop,
    chatId,
    clearFiles,
    endQueueEdit,
    getMessages,
    isEditingSentMessage,
    isReadingFiles,
    isWorkflowBlocked,
    modelId,
    parsedInput,
    scrollToBottom,
    sendMessage,
    updateInput,
  ]);

  const handleComposerKeyDown = React.useCallback(
    (event: KeyboardEvent, editor: { isEmpty: boolean }) => {
      if (event.key === "Escape" && queueEditRef.current) {
        endQueueEdit();
        return true;
      }
      // The terminal-agent convention: Up in an empty prompt reopens the last queued message.
      if (
        event.key === "ArrowUp" &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        editor.isEmpty &&
        !queueEditRef.current
      ) {
        const last = getChatQueue(chatId).items.at(-1);
        if (last) {
          startQueueEdit(last.id);
          return true;
        }
      }
      return false;
    },
    [chatId, endQueueEdit, startQueueEdit],
  );

  useHotkey(
    STOP_GENERATION_HOTKEY,
    (event) => {
      event.preventDefault();
      stopGeneration();
    },
    {
      enabled: canStop && isActivePane,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
    },
  );

  // ⌥↵: Continue the last reply, the chevron menu's shortcut.
  useHotkey(
    "Alt+Enter",
    (event) => {
      if (lastMessage?.role !== "assistant") return;
      event.preventDefault();
      continueLastReply(lastMessage.id);
    },
    {
      ...WORKS_IN_EDITOR,
      enabled: isActivePane && !canStop && !queueEdit && !isInteractionLocked,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
    },
  );

  useHotkey(
    "Alt+ArrowUp",
    (event) => {
      event.preventDefault();
      jumpToMessage("previous");
    },
    {
      enabled: isActivePane,
      conflictBehavior: "allow",
      ignoreInputs: true,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
    },
  );

  useHotkey(
    "Alt+ArrowDown",
    (event) => {
      event.preventDefault();
      jumpToMessage("next");
    },
    {
      enabled: isActivePane,
      conflictBehavior: "allow",
      ignoreInputs: true,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
    },
  );

  return (
    <ChatScrollToBottomProvider scrollToBottom={scrollToBottom}>
      <FocusedChatSlots onAddFile={addStoredFile} />
      {/* A container, so the workflow sidebar reacts to this pane's width, not the window's. */}
      <div className="@container/chat relative flex min-h-0 flex-1" {...dropProps}>
        {isDragging ? (
          <DropOverlay title="Drop to add to your message" detail="Photos, PDFs and documents" />
        ) : null}
        {isEmpty ? <Glow /> : null}
        <div
          ref={containerRef}
          role="region"
          aria-label="Conversation"
          data-chat-conversation=""
          className="hk-under-head relative min-w-0 flex-1 overflow-auto pt-(--hk-head-h)"
        >
          <ChatMessageHotkeys />

          <div className="flex flex-col min-h-full justify-end">
            <React.Activity mode={isActiveTab ? "visible" : "hidden"}>
              <Conversation isStarting={isFirstMessageLeaving} />
            </React.Activity>

            <div
              data-chat-composer-shell="true"
              className={cn(
                "mt-12 mx-auto w-full max-w-3xl px-6 mb-3",
                promptStickyPosition ? "sticky bottom-3" : null,
              )}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitMessage();
                }}
              >
                <Sheet>
                  <ChatMessageQueue
                    queue={isFirstMessageLeaving ? EMPTY_CHAT_QUEUE : queue}
                    isBusy={canStop}
                    blockReason={workflowBlockReason}
                    onSendNow={sendQueuedNow}
                    onEdit={startQueueEdit}
                    onRemove={removeQueued}
                    onResume={() => resumeChatQueue(chatId)}
                  />
                  <ComposerAttachments state={files} model={readingModel} />
                  <ChatComposerEditor
                    ref={composerEditorRef}
                    document={input}
                    disabled={isEditingSentMessage}
                    submitBehavior={submitBehavior}
                    workspaceId={workspaceId}
                    placeholder={
                      queueEdit
                        ? "Save it empty to remove it from the queue"
                        : canStop
                          ? "Write the next message. It waits for this reply"
                          : "Write a message"
                    }
                    onChange={updateInput}
                    onSubmit={submitMessage}
                    onKeyDown={handleComposerKeyDown}
                  />
                  <SheetBar>
                    <SheetControls>
                      <ChatPlusMenu
                        sumi={sumi}
                        isActive={isActivePane && !isEditingSentMessage}
                        onAddFiles={addFiles}
                      />
                      <ChatModelPicker />
                    </SheetControls>
                    <Spacer />
                    {queueEdit ? (
                      <>
                        <HkButton type="button" variant="ghost" size="s" onClick={endQueueEdit}>
                          Cancel
                        </HkButton>
                        <HkButton
                          type="submit"
                          variant="primary"
                          size="s"
                          disabled={isReadingFiles}
                        >
                          Save
                        </HkButton>
                      </>
                    ) : canStop ? (
                      <>
                        {hasMessage ? (
                          <HkButton
                            type="submit"
                            size="s"
                            disabled={
                              !modelId ||
                              isEditingSentMessage ||
                              isWorkflowBlocked ||
                              isReadingFiles
                            }
                          >
                            Queue
                          </HkButton>
                        ) : null}
                        <HkButton
                          type="button"
                          size="s"
                          icon={StopIcon}
                          shortcut={STOP_GENERATION_SHORTCUT}
                          onClick={stopGeneration}
                        >
                          Stop
                        </HkButton>
                      </>
                    ) : (
                      <>
                        <ChatSendMenu
                          lastMessage={lastMessage}
                          disabled={!modelId || isInteractionLocked || isWorkflowBlocked}
                          onContinue={continueLastReply}
                          onReply={(messageId) => {
                            scrollToBottom();
                            void regenerateMessage({ messageId });
                          }}
                        />
                        <HkButton
                          type="submit"
                          variant="send"
                          icon={ArrowUp02Icon}
                          label={
                            workflowBlockReason ?? (isReadingFiles ? "Reading files…" : "Send")
                          }
                          focusableWhenDisabled
                          disabled={
                            !modelId ||
                            !hasMessage ||
                            isEditingSentMessage ||
                            isWorkflowBlocked ||
                            isReadingFiles
                          }
                        />
                      </>
                    )}
                  </SheetBar>
                </Sheet>
              </form>
            </div>

            {sumi.dialog}
            <div ref={anchorRef} aria-hidden="true" />
          </div>
        </div>
      </div>
    </ChatScrollToBottomProvider>
  );
}

function ChatPlusMenu({
  sumi,
  isActive,
  onAddFiles,
}: Pick<React.ComponentProps<typeof ComposerPlusMenu>, "sumi" | "isActive" | "onAddFiles">) {
  const chatId = useChatId();
  const isInteractionLocked = useChatIsInteractionLocked();
  const { data: chat } = useQuery(getChatQueryOptions(chatId));
  const updateChatSettings = useUpdateChatSettings();
  const approvalActions = useToolApprovalActions();

  return (
    <ComposerPlusMenu
      sumi={sumi}
      settings={chat?.data.settings}
      disabled={isInteractionLocked}
      isActive={isActive}
      onAddFiles={onAddFiles}
      isSaving={updateChatSettings.isPending || approvalActions.isSaving}
      onChange={(input) => updateChatSettings.mutate({ id: chatId, input })}
      onAllowAll={approvalActions.allowAllForChat}
      onAskBeforeActions={approvalActions.askBeforeActions}
      onForgetAllowedTools={approvalActions.forgetAllowedTools}
    />
  );
}

// Beside Send: the other ways to go on without typing.
function ChatSendMenu({
  lastMessage,
  disabled,
  onContinue,
  onReply,
}: {
  lastMessage: Pick<HanokiUiMessage, "id" | "role"> | null;
  disabled: boolean;
  onContinue: (messageId: string) => void;
  onReply: (messageId: string) => void;
}) {
  if (!lastMessage) return null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <HkButton type="button" size="s" word icon={ArrowDown01Icon} label="More ways to send" />
        }
      />
      <MenuContent side="top" align="end">
        {lastMessage.role === "assistant" ? (
          <MenuItem
            disabled={disabled}
            shortcut="alt+enter"
            onSelect={() => onContinue(lastMessage.id)}
          >
            Continue the last reply
          </MenuItem>
        ) : (
          <MenuItem disabled={disabled} onSelect={() => onReply(lastMessage.id)}>
            Write a reply
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}
