import * as React from "react";
import type { Editor } from "@tiptap/core";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { DropOverlay } from "@hanoki/ui/components/attachments";
import { Button } from "@hanoki/ui/components/button";
import { Glow } from "@hanoki/ui/components/glow";
import { PanelLabel } from "@hanoki/ui/components/panel";
import { Row, RowEnd, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { Sheet, SheetBar, SheetControls } from "@hanoki/ui/components/sheet";
import { Spacer } from "@hanoki/ui/components/stack";
import type { ChatTreeFolderNode, ItemType } from "@shared/ipc";
import { DEFAULT_MARKDOWN_TITLE } from "@shared/markdown/title-source";
import {
  createEmptyTiptapDocument,
  createTiptapDocumentFromText,
  parseTiptapDocument,
  type TiptapDocument,
} from "@shared/tiptap/document";
import { createUuidV7 } from "@shared/uuidv7";
import { DEFAULT_WORKFLOW_TITLE } from "@shared/workflow/graph";

import markUrl from "@/assets/hanoki-mark.png";
import { chatTreeApi } from "@/api/chat-tree";
import { formatAge, flattenSnapshotItems } from "@/features/chat/chat-sidebar-tree";
import { useIsActiveChatPane } from "@/features/chat/chat-pane-context";
import { ComposerAttachments } from "@/features/chat/attachments/composer-attachments";
import { useComposerAttachments } from "@/features/chat/attachments/use-composer-attachments";
import { useFileDrop } from "@/features/chat/attachments/use-file-drop";
import { ComposerPlusMenu } from "@/features/chat/composer-plus-menu";
import { ModelPicker } from "@/features/chat/model-picker/chat-model-picker";
import { useSumiPromptActions } from "@/features/chat/sumi-prompt-action";
import { ChatComposerEditor } from "@/features/chat/tiptap-editor";
import { notifyChatTreeChanged } from "@/features/items/item-title-events";
import { ITEM_TYPE_ICONS } from "@/features/items/item-type-icon";
import { useWorkspaceStore } from "@/features/workspace/store";
import { useCreateChat } from "@/mutations/chats";
import { useCreateMarkdown } from "@/mutations/markdown";
import { useCreateTerminal } from "@/mutations/terminals";
import { useCreateWorkflow } from "@/mutations/workflows";
import { queryKeys } from "@/queries/keys";
import { globalChatSettingsQueryOptions } from "@/queries/settings";
import { enqueue, toQueuePreview } from "@/stores/chat-queue";
import { updateChatQueue } from "@/stores/chat-queue-store";
import { EmptyChatsOffer } from "./empty-chats-offer";
import { useNewTabSettings } from "./new-tab-settings";
import { NewTabSidebar } from "./new-tab-sidebar";

const RECENT_LIMIT = 5;

/**
 * Where everything new starts (DECISIONS.md, New tab). Writing makes a chat when it is sent;
 * the buttons make the other types. Until then nothing is in the library, however many times the
 * page is opened. What was made takes this tab's place.
 */
export function NewTabPage({
  newTabId,
  folderId = null,
}: {
  newTabId: string;
  folderId?: string | null;
}) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const openItem = useWorkspaceStore((state) => state.openItem);
  const { data: snapshot } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId ?? ""),
    queryFn: () => chatTreeApi.getTree(workspaceId ?? ""),
    enabled: workspaceId !== null,
  });
  const recents = React.useMemo(
    () => (snapshot ? flattenSnapshotItems(snapshot).slice(0, RECENT_LIMIT) : []),
    [snapshot],
  );
  const folder = folderId && snapshot ? findFolder(snapshot.rootFolders, folderId) : null;
  // A folder deleted since the page was opened from it: the top of the library instead.
  const targetFolderId = snapshot ? (folder?.id ?? null) : folderId;

  const [input, setInput] = React.useState<TiptapDocument>(() => readDraft(newTabId));
  const updateInput = React.useCallback(
    (document: TiptapDocument) => {
      setInput(document);
      // Straight away, not debounced: whether this tab may be reused depends on it.
      useWorkspaceStore.getState().setChatDraft(newTabId, document);
    },
    [newTabId],
  );
  const parsedInput = React.useMemo(() => parseTiptapDocument(input), [input]);
  const inputText = parsedInput.ok ? parsedInput.value.displayText : "";

  const settings = useNewTabSettings(newTabId);
  const isActivePane = useIsActiveChatPane();
  const { data: globalChatSettings } = useQuery(globalChatSettingsQueryOptions);
  const promptStickyPosition = globalChatSettings?.promptStickyPosition ?? true;
  const createChat = useCreateChat();
  const createMarkdown = useCreateMarkdown();
  const createTerminal = useCreateTerminal();
  const createWorkflow = useCreateWorkflow();
  const [isCreating, setIsCreating] = React.useState(false);
  const isCreatingRef = React.useRef(false);
  const editorRef = React.useRef<Editor | null>(null);
  const files = useComposerAttachments(newTabId);
  const { attachments } = files;
  const isReadingFiles = files.pending.length > 0;
  const { add } = files;
  const addFiles = React.useCallback(
    (added: File[]) => {
      void add(added);
      editorRef.current?.commands.focus();
    },
    [add],
  );
  const { isDragging, dropProps } = useFileDrop({
    isActive: isActivePane,
    disabled: isCreating,
    onFiles: addFiles,
  });
  const sumi = useSumiPromptActions({
    prompt: inputText,
    isDisabled: isCreating,
    canShorten: parsedInput.ok && parsedInput.value.isTextOnly,
    editorRef,
    onReplace: (text) => updateInput(createTiptapDocumentFromText(text)),
  });

  /** One thing at a time: a second Enter or click while the first is being made does nothing. */
  const make = (run: (workspaceId: string) => Promise<unknown>) => {
    if (!workspaceId || isCreatingRef.current) return false;
    isCreatingRef.current = true;
    setIsCreating(true);
    void run(workspaceId)
      // Each mutation says what went wrong itself; the page stays as it was, text included.
      .catch(() => {})
      .finally(() => {
        isCreatingRef.current = false;
        setIsCreating(false);
      });
    return true;
  };

  const makeChat = (send: boolean) =>
    make(async (workspace) => {
      const chat = await createChat.mutateAsync({
        workspaceId: workspace,
        folderId: targetFolderId,
        settings: settings.toChatSettings(),
      });
      if (send) {
        // Its chat sends this as soon as it is ready.
        updateChatQueue(chat.id, (queue) =>
          enqueue(queue, {
            id: createUuidV7(),
            document: input,
            attachments: [...attachments],
            preview: toQueuePreview(inputText, attachments),
          }),
        );
      } else {
        useWorkspaceStore.getState().setChatDraft(chat.id, input);
        useWorkspaceStore.getState().setChatDraftAttachments(chat.id, attachments);
      }
      useWorkspaceStore.getState().fillNewTab(newTabId, { type: "chat", itemId: chat.id });
      settings.forget();
    });

  // These open in this tab, or beside it if there is text here that would otherwise be lost.
  const makeItem = (type: Exclude<ItemType, "chat">) =>
    make(async (workspace) => {
      const target = { workspaceId: workspace, folderId: targetFolderId };
      if (type === "markdown") {
        await createMarkdown.mutateAsync({ ...target, title: DEFAULT_MARKDOWN_TITLE });
      } else {
        const item =
          type === "terminal"
            ? await createTerminal.mutateAsync({ ...target, title: "New terminal" })
            : await createWorkflow.mutateAsync({ ...target, title: DEFAULT_WORKFLOW_TITLE });
        useWorkspaceStore.getState().openTab({ type, itemId: item.id });
      }
      notifyChatTreeChanged(workspace);
    });

  const canSend = Boolean(
    settings.selection.model &&
    (inputText.trim() || attachments.length > 0) &&
    !isCreating &&
    !isReadingFiles,
  );
  const submit = () => canSend && makeChat(true);

  return (
    <div className="relative flex min-h-0 flex-1" {...dropProps}>
      <Glow />
      {isDragging ? (
        <DropOverlay title="Drop to add to your message" detail="Photos, PDFs and documents" />
      ) : null}
      {isActivePane ? <NewTabSidebar newTabId={newTabId} settings={settings} /> : null}
      <div className="hk-under-head relative min-w-0 flex-1 overflow-auto pt-(--hk-head-h)">
        <div className="flex min-h-full flex-col justify-end">
          <img
            src={markUrl}
            alt=""
            width={64}
            height={64}
            draggable={false}
            className="m-auto size-16 shrink-0 select-none"
          />

          <div className="mx-auto w-full max-w-3xl px-6">
            {recents.length > 0 ? (
              <section aria-label="Recent" className="mb-4">
                <div className="flex flex-wrap items-end justify-between pe-2.5">
                  <PanelLabel>Recent</PanelLabel>
                  {workspaceId ? (
                    <EmptyChatsOffer key={workspaceId} workspaceId={workspaceId} />
                  ) : null}
                </div>
                {recents.map((item) => (
                  <Row
                    key={item.id}
                    render={<button type="button" onClick={() => openItem(item.id, item.type)} />}
                  >
                    <RowIcon icon={ITEM_TYPE_ICONS[item.type]} />
                    <RowLabel>{item.title}</RowLabel>
                    <RowEnd className="pe-2.5">{formatAge(item.updatedAt)}</RowEnd>
                  </Row>
                ))}
              </section>
            ) : null}

            <div
              role="group"
              aria-label="Start something else"
              className="flex flex-wrap items-center gap-1 ps-2.5"
            >
              <Button
                variant="ghost"
                icon={ITEM_TYPE_ICONS.markdown}
                disabled={isCreating}
                onClick={() => makeItem("markdown")}
              >
                Note
              </Button>
              <Button
                variant="ghost"
                icon={ITEM_TYPE_ICONS.terminal}
                disabled={isCreating}
                onClick={() => makeItem("terminal")}
              >
                Terminal
              </Button>
              <Button
                variant="ghost"
                icon={ITEM_TYPE_ICONS.workflow}
                disabled={isCreating}
                onClick={() => makeItem("workflow")}
              >
                Workflow
              </Button>
              <Button
                variant="ghost"
                icon={ITEM_TYPE_ICONS.chat}
                disabled={isCreating || isReadingFiles}
                onClick={() => makeChat(false)}
              >
                Empty chat
              </Button>
            </div>

            {folder || settings.hasNoModels ? (
              <p className="mt-2 px-2.5 text-hk-ui text-hk-muted">
                {settings.hasNoModels
                  ? "Enable a model in Settings to start chatting."
                  : `Goes into “${folder?.name}”`}
              </p>
            ) : null}
          </div>

          {/* The same place as in a chat, so the prompt stays put when the first message goes. */}
          <div
            data-chat-composer-shell="true"
            className={cn(
              "mx-auto mt-3 mb-3 w-full max-w-3xl px-6",
              promptStickyPosition ? "sticky bottom-3" : null,
            )}
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Sheet>
                <ComposerAttachments
                  state={files}
                  model={settings.chosen?.workflowId ? null : settings.selection.model}
                />
                <ChatComposerEditor
                  ref={editorRef}
                  document={input}
                  disabled={isCreating}
                  submitBehavior={globalChatSettings?.formSubmitBehavior ?? "enter"}
                  workspaceId={workspaceId}
                  placeholder="Write a message"
                  onChange={updateInput}
                  onSubmit={submit}
                />
                <SheetBar>
                  <SheetControls>
                    <ComposerPlusMenu
                      sumi={sumi}
                      settings={settings.chosen}
                      disabled={isCreating}
                      isActive={isActivePane && !isCreating}
                      onAddFiles={addFiles}
                      onChange={settings.update}
                      onAllowAll={() => settings.update({ toolApprovalMode: "allow-all" })}
                      onAskBeforeActions={() => settings.update({ toolApprovalMode: "ask" })}
                    />
                    <ModelPicker selection={settings.selection} pickerId={newTabId} />
                  </SheetControls>
                  <Spacer />
                  <Button
                    type="submit"
                    variant="send"
                    icon={ArrowUp02Icon}
                    label={isReadingFiles ? "Reading files…" : "Send"}
                    focusableWhenDisabled
                    disabled={!canSend}
                  />
                </SheetBar>
              </Sheet>
            </form>
          </div>
          {sumi.dialog}
        </div>
      </div>
    </div>
  );
}

function readDraft(newTabId: string): TiptapDocument {
  const parsed = parseTiptapDocument(useWorkspaceStore.getState().chatDrafts[newTabId]);
  return parsed.ok ? parsed.value.document : createEmptyTiptapDocument();
}

function findFolder(folders: readonly ChatTreeFolderNode[], id: string): ChatTreeFolderNode | null {
  for (const folder of folders) {
    const found = folder.id === id ? folder : findFolder(folder.folders, id);
    if (found) return found;
  }
  return null;
}
