import * as React from "react";
import { Button as HkButton } from "@hanoki/ui/components/button";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import { ThisChatSlots } from "./this-chat-sidebar";
import type { Editor } from "@tiptap/core";
import { useQuery } from "@tanstack/react-query";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useDebouncedCallback } from "@tanstack/react-pacer";
import { Add01Icon, ArrowDown01Icon, SentIcon, StopIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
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
import { createUuidV7 } from "@shared/uuidv7";
import {
  createEmptyTiptapDocument,
  createTiptapDocumentFromText,
  createTiptapMessageParts,
  parseTiptapDocument,
  type TiptapDocument,
} from "@shared/tiptap/document";
import { ChatMessageQueue } from "./chat-message-queue";
import { ChatMessageHotkeys } from "./chat-message-hotkeys";
import { useWorkspaceStore } from "../workspace/store";
import { Conversation } from "./conversation";
import { useSumiPromptActions } from "./sumi-prompt-action";
import { listWorkflowsQueryOptions } from "@/queries/workflows";
import { MentionItemsMenu } from "./mention-context";
import { ChatComposerEditor } from "./tiptap-editor";
import { ChatModelPicker } from "./model-picker/chat-model-picker";
import { useToolApprovalActions } from "./tool-approval-actions";
import { ChatWorkflowSidebar } from "../workflow/chat-workflow";
import { useChatWorkflowStatus } from "../workflow/workflow-model-availability";

const STOP_GENERATION_HOTKEY = { key: ".", mod: true } as const;
const STOP_GENERATION_SHORTCUT = "mod+.";
const MESSAGE_NAVIGATION_TOP_OFFSET = 24;
const MESSAGE_NAVIGATION_VISIBILITY_PADDING = 8;

export function ChatPage() {
  const currentChatId = useWorkspaceStore((s) => s.currentChatId);

  if (currentChatId) {
    return <ActiveChatView chatId={currentChatId} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-6">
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
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 py-6">
        <p className="text-sm text-muted-foreground">AI server starting…</p>
      </div>
    );
  }

  if (serverStatus === "error") {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 py-6">
        <p className="text-sm text-destructive">AI server failed to start: {serverError}</p>
      </div>
    );
  }

  if (!isReady || enabledModels.length === 0) {
    return (
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col px-6 py-6">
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
      <div className="flex-1 mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 py-6">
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
      <FocusedChatSlots />
    </ChatContextProvider>
  );
}

// Only the focused pane fills the window's This chat sidebar and status bar.
function FocusedChatSlots() {
  return useIsActiveChatPane() ? <ThisChatSlots /> : null;
}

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

  const promptStickyPosition = globalChatSettings?.promptStickyPosition ?? true;
  const submitBehavior = globalChatSettings?.formSubmitBehavior ?? "enter";
  const parsedInput = React.useMemo(() => parseTiptapDocument(input), [input]);
  const inputText = parsedInput.ok ? parsedInput.value.displayText : "";
  const inputIsTextOnly = parsedInput.ok && parsedInput.value.isTextOnly;
  const sumi = useSumiPromptActions({
    prompt: inputText,
    isDisabled: isInteractionLocked,
    canShorten: inputIsTextOnly,
    editorRef: composerEditorRef,
    onReplace: (text) => updateInput(createTiptapDocumentFromText(text)),
  });

  const stopGeneration = React.useCallback(() => {
    if (!canStop) {
      return;
    }

    void stopChat();
  }, [canStop, stopChat]);

  const focusComposer = React.useCallback(() => {
    requestAnimationFrame(() => composerEditorRef.current?.commands.focus("end"));
  }, []);

  const endQueueEdit = React.useCallback(() => {
    const edit = queueEditRef.current;
    if (!edit) {
      return;
    }
    queueEditRef.current = null;
    setQueueEdit(null);
    updateInput(edit.stash);
    updateChatQueue(chatId, (current) =>
      current.editingId === edit.id ? { ...current, editingId: null } : current,
    );
    focusComposer();
  }, [chatId, focusComposer, updateInput]);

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
      updateChatQueue(chatId, (current) => ({ ...current, editingId: id }));
      focusComposer();
    },
    [chatId, focusComposer, isEditingSentMessage, updateInput],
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
    const edit = queueEditRef.current;
    if (edit) {
      if (!parsedInput.ok) {
        return false;
      }
      const text = toQueuePreview(parsedInput.value.displayText);
      // Saving an emptied message drops it, just like the row's remove button.
      updateChatQueue(chatId, (current) =>
        text
          ? updateItem(current, edit.id, {
              document: parsedInput.value.document,
              preview: text,
            })
          : removeItem(current, edit.id),
      );
      endQueueEdit();
      return true;
    }

    if (
      !modelId ||
      !parsedInput.ok ||
      !parsedInput.value.displayText.trim() ||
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
          preview: toQueuePreview(parsedInput.value.displayText),
        }),
      );
      updateInput(createEmptyTiptapDocument());
      return true;
    }

    scrollToBottom();
    void sendMessage({
      parts: createTiptapMessageParts(parsedInput.value.document),
      metadata: {
        parentId: getMessages().at(-1)?.id ?? null,
      },
    });
    updateInput(createEmptyTiptapDocument());
    return true;
  }, [
    canStop,
    chatId,
    endQueueEdit,
    getMessages,
    isEditingSentMessage,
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
      {/* A container, so the workflow sidebar reacts to this pane's width, not the window's. */}
      <div className="@container/chat relative flex min-h-0 flex-1">
        <div
          ref={containerRef}
          role="region"
          aria-label="Conversation"
          data-chat-conversation=""
          className="min-w-0 flex-1 overflow-auto scrollbar"
        >
          <ChatMessageHotkeys />

          <div className="flex flex-col min-h-full justify-end">
            <React.Activity mode={isActiveTab ? "visible" : "hidden"}>
              <Conversation />
            </React.Activity>

            <div
              data-chat-composer-shell="true"
              className={cn(
                "mt-12 mx-auto w-full max-w-3xl px-6 mb-3",
                promptStickyPosition ? "sticky bottom-3" : null,
              )}
            >
              <ChatMessageQueue
                queue={queue}
                isBusy={canStop}
                blockReason={workflowBlockReason}
                onSendNow={sendQueuedNow}
                onEdit={startQueueEdit}
                onRemove={removeQueued}
                onResume={() => resumeChatQueue(chatId)}
              />

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitMessage();
                }}
              >
                {/* has-disabled overrides: InputGroup dims itself when ANY child is
                  disabled, and the Send button is disabled whenever the prompt is
                  empty — which made the sticky composer translucent over messages. */}
                <InputGroup className="flex-col gap-1.5 rounded-hk-sheet border-0 bg-hk-raise py-2 has-disabled:bg-hk-raise has-disabled:opacity-100 has-[[data-slot=input-group-control]:focus-visible]:ring-0 dark:bg-hk-raise dark:has-disabled:bg-hk-raise">
                  {queueEdit ? (
                    <div className="flex h-6 items-center gap-2 px-3 text-xs text-muted-foreground">
                      <span className="min-w-0 flex-1 truncate">Editing queued message</span>
                      <Button type="button" size="xs" variant="ghost" onClick={endQueueEdit}>
                        Cancel
                        <Kbd>Esc</Kbd>
                      </Button>
                    </div>
                  ) : null}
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
                          ? "Queue a follow-up…"
                          : undefined
                    }
                    onChange={updateInput}
                    onSubmit={submitMessage}
                    onKeyDown={handleComposerKeyDown}
                  />
                  <InputGroupAddon
                    align="block-end"
                    className="@container/composer-tools flex w-full min-w-0 items-center gap-1.5 px-2 py-0"
                  >
                    <ChatPlusMenu sumi={sumi} />
                    <ChatModelPicker />
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                      {!canStop && !queueEdit ? (
                        <ChatSendMenu
                          lastMessage={lastMessage}
                          disabled={!modelId || isInteractionLocked || isWorkflowBlocked}
                          onContinue={(messageId) => {
                            scrollToBottom();
                            void continueMessage(messageId);
                          }}
                          onReply={(messageId) => {
                            scrollToBottom();
                            void regenerateMessage({ messageId });
                          }}
                        />
                      ) : null}
                      {queueEdit ? (
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                      ) : canStop ? (
                        inputText.trim() ? (
                          <HkButton
                            type="submit"
                            variant="ghost"
                            icon={SentIcon}
                            disabled={!modelId || isEditingSentMessage || isWorkflowBlocked}
                          >
                            Queue
                          </HkButton>
                        ) : null
                      ) : (
                        <HkButton
                          type="submit"
                          variant="primary"
                          icon={SentIcon}
                          label={workflowBlockReason ?? "Send"}
                          focusableWhenDisabled
                          disabled={
                            !modelId ||
                            !inputText.trim() ||
                            isEditingSentMessage ||
                            isWorkflowBlocked
                          }
                        />
                      )}
                      {canStop ? (
                        <HkButton
                          type="button"
                          variant="primary"
                          icon={StopIcon}
                          label="Stop"
                          shortcut={STOP_GENERATION_SHORTCUT}
                          onClick={stopGeneration}
                        />
                      ) : null}
                    </div>
                  </InputGroupAddon>
                </InputGroup>
              </form>
            </div>

            {sumi.dialog}
            <div ref={anchorRef} aria-hidden="true" />
          </div>
        </div>
        <ChatWorkflowSidebar />
      </div>
    </ChatScrollToBottomProvider>
  );
}

// The + menu (DECISIONS.md, Composer): add a note, the chat's tools, a workflow, and Sumi's help
// with your wording. Adding files or photos comes with attachments.
function ChatPlusMenu({ sumi }: { sumi: ReturnType<typeof useSumiPromptActions> }) {
  const chatId = useChatId();
  const isInteractionLocked = useChatIsInteractionLocked();
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: chat } = useQuery(getChatQueryOptions(chatId));
  const { data: workflows = [] } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const updateChatSettings = useUpdateChatSettings();
  const approvalActions = useToolApprovalActions();
  const plusButtonRef = React.useRef<HTMLButtonElement>(null);
  const [mentionOpen, setMentionOpen] = React.useState(false);
  const settings = chat?.data.settings;
  const approvalMode = settings?.toolApprovalMode ?? "ask";
  const allowedTools = settings?.allowedTools ?? [];
  const isSaving = updateChatSettings.isPending || approvalActions.isSaving;
  const setSettings = (input: Parameters<typeof updateChatSettings.mutate>[0]["input"]) =>
    updateChatSettings.mutate({ id: chatId, input });

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <HkButton
              ref={plusButtonRef}
              type="button"
              icon={Add01Icon}
              label="Add"
              disabled={isInteractionLocked}
            />
          }
        />
        <MenuContent side="top" align="start">
          <MenuItem onSelect={() => window.setTimeout(() => setMentionOpen(true), 0)}>
            Add a note…
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger>Tools</MenuSubTrigger>
            <MenuSubContent>
              <MenuCheckboxItem
                value="web"
                checked={settings?.webEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => setSettings({ webEnabled: checked })}
              >
                Web
              </MenuCheckboxItem>
              <MenuCheckboxItem
                value="hanoki"
                checked={settings?.hanokiEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => setSettings({ hanokiEnabled: checked })}
              >
                Hanoki
              </MenuCheckboxItem>
              <MenuCheckboxItem
                value="terminal"
                checked={settings?.terminalEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => setSettings({ terminalEnabled: checked })}
              >
                Terminal
              </MenuCheckboxItem>
              <MenuSeparator />
              <MenuRadioGroup
                value={approvalMode}
                onValueChange={(next) => {
                  if (next === "allow-all") approvalActions.allowAllForChat();
                  else approvalActions.askBeforeActions();
                }}
              >
                <MenuGroupLabel>Approvals</MenuGroupLabel>
                <MenuRadioItem value="ask" disabled={isSaving}>
                  Ask before actions
                </MenuRadioItem>
                <MenuRadioItem value="allow-all" disabled={isSaving}>
                  Allow all actions
                </MenuRadioItem>
              </MenuRadioGroup>
              {approvalMode === "ask" && allowedTools.length > 0 ? (
                <MenuItem disabled={isSaving} onSelect={approvalActions.forgetAllowedTools}>
                  Ask again for everything
                </MenuItem>
              ) : null}
            </MenuSubContent>
          </MenuSub>
          <MenuSub>
            <MenuSubTrigger>Run a workflow</MenuSubTrigger>
            <MenuSubContent>
              <MenuRadioGroup
                value={settings?.workflowId ?? ""}
                onValueChange={(value) => setSettings({ workflowId: value || null })}
              >
                <MenuRadioItem value="">None</MenuRadioItem>
                {workflows.map((workflow) => (
                  <MenuRadioItem key={workflow.id} value={workflow.id}>
                    {workflow.title}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuSubContent>
          </MenuSub>
          {sumi.isAvailable ? (
            <MenuSub>
              <MenuSubTrigger disabled={!sumi.canRun}>Improve my wording</MenuSubTrigger>
              <MenuSubContent>
                <MenuItem onSelect={sumi.fixGrammar}>Fix language and grammar</MenuItem>
                <MenuItem disabled={!sumi.canShorten} onSelect={sumi.shorten}>
                  Shorten
                </MenuItem>
              </MenuSubContent>
            </MenuSub>
          ) : null}
        </MenuContent>
      </Menu>
      {approvalMode === "allow-all" ? (
        // Said in a word while it lasts: every action in this chat runs without asking.
        <HkButton
          type="button"
          variant="ghost"
          size="s"
          className="text-hk-warn"
          disabled={isSaving}
          onClick={approvalActions.askBeforeActions}
        >
          Auto-approve
        </HkButton>
      ) : null}
      <MentionItemsMenu
        anchorRef={plusButtonRef}
        open={mentionOpen}
        onOpenChange={setMentionOpen}
      />
    </>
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
        render={<HkButton type="button" icon={ArrowDown01Icon} label="More ways to send" />}
      />
      <MenuContent side="top" align="end">
        {lastMessage.role === "assistant" ? (
          <MenuItem disabled={disabled} onSelect={() => onContinue(lastMessage.id)}>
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
