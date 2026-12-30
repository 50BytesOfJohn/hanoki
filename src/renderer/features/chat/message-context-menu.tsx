import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Copy01Icon,
  Delete02Icon,
  PencilEdit01Icon,
  PinIcon,
  Refresh04Icon,
} from "@hugeicons/core-free-icons";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@hanoki/ui/components/menu";
import {
  SelectionMenuItems,
  TextEditingMenuItems,
  useTextContextMenu,
} from "@/components/text-context-menu";
import { collapseTrace, collapseTraces, findOpenTrace, hasOpenTraces } from "@/components/ui/trace";
import { messagesApi } from "@/api/messages";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { getMessageMarkdown, getTiptapMessageDisplayText } from "@shared/tiptap/extensions";
import {
  useChatDeleteMessage,
  useChatRegenerateMessage,
  useChatRegenerateWithWorkflow,
  useChatRevisionComposer,
  useChatStartEditingMessage,
} from "@/features/chat/chat-context";
import { useChatScrollToBottom } from "@/features/chat/chat-scroll-context";
import { useWorkspaceStore } from "@/features/workspace/store";
import { queryKeys } from "@/queries/keys";
import { CURRENT_BRANCH_QUERY_KEY, getChatQueryOptions } from "@/queries/chats";
import { listWorkflowsQueryOptions } from "@/queries/workflows";
import {
  useChatWorkflowStatus,
  useWorkflowBlockReason,
} from "@/features/workflow/workflow-model-availability";
import { useChatStore } from "@/stores/chat-store";
import {
  TranslateMenuSub,
  type MessageTranslationController,
} from "./translation/message-translation";

export function usePinMessage(chatId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, pinned }: { messageId: string; pinned: boolean }) =>
      messagesApi.setMessagePinned(messageId, pinned),
    onSuccess: (_result, { messageId, pinned }) => {
      // Update the AI SDK Chat instance so the rendered messages reflect the new pin state
      const chatSession = useChatStore.getState().chatEntries.get(chatId);
      if (chatSession) {
        chatSession.messages = chatSession.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                metadata: {
                  parentId: m.metadata?.parentId ?? null,
                  ...m.metadata,
                  pinned,
                },
              }
            : m,
        );
      }
      // Keep the TanStack Query cache in sync too
      queryClient.setQueryData<HanokiUiMessage[]>(
        queryKeys.chats.messages(chatId, CURRENT_BRANCH_QUERY_KEY),
        (prev) =>
          prev?.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  metadata: {
                    parentId: m.metadata?.parentId ?? null,
                    ...m.metadata,
                    pinned,
                  },
                }
              : m,
          ),
      );
      // Invalidate the pinned branches list
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chats.pinnedBranches(),
      });
    },
  });
}

interface DeleteMessageDialogProps {
  message: HanokiUiMessage;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteMessageDialog({ message, open, onOpenChange }: DeleteMessageDialogProps) {
  const deleteMessage = useChatDeleteMessage();
  const queryClient = useQueryClient();
  const [deleteAllVersions, setDeleteAllVersions] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const siblingCount = message.metadata?.siblings?.length ?? 0;
  const hasSiblings = siblingCount > 1;

  const handleOpenChange = (nextOpen: boolean) => {
    if (isDeleting) {
      return;
    }
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setDeleteAllVersions(false);
    }
  };

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await deleteMessage(message.id, deleteAllVersions ? "branch" : "message");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chats.pinnedBranches(),
      });
      onOpenChange(false);
      setDeleteAllVersions(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="sm:max-w-[420px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete message?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes this message and every reply that follows it in this branch.
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {hasSiblings && (
          <label className="flex items-start gap-2.5 rounded-lg bg-surface-secondary px-3 py-2.5">
            <Checkbox
              checked={deleteAllVersions}
              onCheckedChange={(checked) => setDeleteAllVersions(checked === true)}
              disabled={isDeleting}
              className="mt-0.5"
            />
            <span className="flex flex-col gap-0.5 text-sm">
              <span className="font-medium">Delete all {siblingCount} versions</span>
              <span className="text-xs text-muted-foreground">
                Also removes the other branches of this message and all of their replies.
              </span>
            </span>
          </label>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
          >
            {deleteAllVersions ? "Delete all versions" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// The items below mount only while the menu is open, so a long chat doesn't
// keep a workflow query per message.

function WriteAgainMenuItem({
  chatId,
  disabled,
  onWriteAgain,
}: {
  chatId: string;
  disabled: boolean;
  onWriteAgain: () => void;
}) {
  const { blockReason } = useChatWorkflowStatus(chatId);
  return (
    <MenuItem
      icon={Refresh04Icon}
      label="Write again"
      disabled={disabled || blockReason !== null}
      description={blockReason ?? undefined}
      onSelect={onWriteAgain}
    >
      Write again
    </MenuItem>
  );
}

function WriteAgainWithWorkflowMenu({
  chatId,
  disabled,
  onWriteAgain,
}: {
  chatId: string;
  disabled: boolean;
  /** Null writes again without a workflow. */
  onWriteAgain: (workflowId: string | null) => void;
}) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: chat } = useQuery(getChatQueryOptions(chatId));
  const { data: workflows = [] } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const activeWorkflowId = chat?.data.settings.workflowId ?? null;
  if (workflows.length === 0 && !activeWorkflowId) return null;

  return (
    <MenuSub>
      <MenuSubTrigger disabled={disabled}>Write again with a workflow</MenuSubTrigger>
      <MenuSubContent aria-label="Workflows">
        {workflows.map((workflow) => (
          <WriteAgainWithWorkflowItem
            key={workflow.id}
            chatId={chatId}
            workflowId={workflow.id}
            title={workflow.title}
            onWriteAgain={() => onWriteAgain(workflow.id)}
          />
        ))}
        {activeWorkflowId ? (
          <>
            {workflows.length > 0 ? <MenuSeparator /> : null}
            <MenuItem onSelect={() => onWriteAgain(null)}>Without a workflow</MenuItem>
          </>
        ) : null}
      </MenuSubContent>
    </MenuSub>
  );
}

/** Checks the workflow it names, not the chat's own. */
function WriteAgainWithWorkflowItem({
  chatId,
  workflowId,
  title,
  onWriteAgain,
}: {
  chatId: string;
  workflowId: string;
  title: string;
  onWriteAgain: () => void;
}) {
  const blockReason = useWorkflowBlockReason(chatId, workflowId);
  return (
    <MenuItem
      label={title}
      disabled={blockReason !== null}
      description={blockReason ?? undefined}
      onSelect={onWriteAgain}
    >
      {title}
    </MenuItem>
  );
}

interface TraceTarget {
  target: EventTarget | null;
  /** The conversation it was in, for "Collapse all". */
  conversation: Element | null;
  inOpenTrace: boolean;
  anyOpen: boolean;
}

/**
 * A message's right-click menu (DECISIONS.md, Context menus). On selected text it's the
 * selection menu, in a message being edited the editing menu, and otherwise the message's own
 * actions: key actions carry their icon, Delete… is alone and last.
 */
export function MessageContextMenu({
  children,
  chatId,
  isInteractionLocked,
  message,
  translation,
  onShowDetails,
}: {
  children: React.ReactElement;
  chatId: string;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
  /** Absent where a message can't be translated. */
  translation?: MessageTranslationController;
  /** Opens the message's details; absent where there are none. */
  onShowDetails?: () => void;
}) {
  const regenerate = useChatRegenerateMessage();
  const regenerateWithWorkflow = useChatRegenerateWithWorkflow();
  const revisionComposer = useChatRevisionComposer(message.id);
  const startEditingMessage = useChatStartEditingMessage();
  const scrollToBottom = useChatScrollToBottom();
  const pinMutation = usePinMessage(chatId);
  const textMenu = useTextContextMenu();
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [traceTarget, setTraceTarget] = React.useState<TraceTarget | null>(null);

  const isAssistant = message.role === "assistant";
  const isPinned = Boolean(message.metadata?.pinned);
  const { menuState } = textMenu;
  // Read as the menu opens, not on every render of a long chat.
  const [messageText, setMessageText] = React.useState("");
  const copyText =
    translation?.displayText != null && !translation.isStreaming
      ? translation.displayText
      : messageText;

  const selectWholeMessage = () => {
    const area = textMenu.triggerRef.current;
    const selection = window.getSelection();
    if (!area || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(area);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const messageItems = (
    <>
      <MenuItem
        icon={Copy01Icon}
        disabled={copyText.length === 0}
        onSelect={() => void navigator.clipboard.writeText(copyText)}
      >
        Copy
      </MenuItem>
      {isAssistant ? (
        <MenuItem
          disabled={messageText.length === 0}
          onSelect={() => void navigator.clipboard.writeText(messageText)}
        >
          Copy as Markdown
        </MenuItem>
      ) : null}
      {translation ? <TranslateMenuSub translation={translation} /> : null}
      <MenuSeparator />
      {isAssistant ? (
        <>
          <WriteAgainMenuItem
            chatId={chatId}
            disabled={isInteractionLocked}
            onWriteAgain={() => {
              scrollToBottom();
              void regenerate({ messageId: message.id });
            }}
          />
          <MenuItem
            disabled={isInteractionLocked || messageText.trim().length === 0}
            onSelect={() => {
              // Open after the menu has closed and restored focus, or the
              // focus change would dismiss the popover straight away.
              requestAnimationFrame(() => revisionComposer.open(message.id));
            }}
          >
            Write again with a note…
          </MenuItem>
          <WriteAgainWithWorkflowMenu
            chatId={chatId}
            disabled={isInteractionLocked}
            onWriteAgain={(workflowId) => {
              scrollToBottom();
              void regenerateWithWorkflow(message.id, workflowId);
            }}
          />
        </>
      ) : null}
      <MenuItem
        icon={PencilEdit01Icon}
        disabled={isInteractionLocked}
        onSelect={() => startEditingMessage(message.id)}
      >
        Edit
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        icon={PinIcon}
        accent={isPinned}
        onSelect={() => pinMutation.mutate({ messageId: message.id, pinned: !isPinned })}
      >
        {isPinned ? "Unpin" : "Pin"}
      </MenuItem>
      {onShowDetails ? (
        <MenuItem onSelect={() => requestAnimationFrame(onShowDetails)}>Details</MenuItem>
      ) : null}
      {traceTarget?.anyOpen ? (
        <>
          <MenuSeparator />
          {traceTarget.inOpenTrace ? (
            <MenuItem onSelect={() => collapseTrace(traceTarget.target)}>Collapse</MenuItem>
          ) : null}
          <MenuItem
            onSelect={() => {
              if (traceTarget.conversation) collapseTraces(traceTarget.conversation);
            }}
          >
            Collapse all
          </MenuItem>
        </>
      ) : null}
      <MenuSeparator />
      <MenuItem
        icon={Delete02Icon}
        destructive
        disabled={isInteractionLocked}
        onSelect={() => requestAnimationFrame(() => setIsDeleteOpen(true))}
      >
        Delete…
      </MenuItem>
    </>
  );

  return (
    <>
      <Menu
        onOpenChange={(open, details) => {
          if (!open) return;
          const target = details.event?.target ?? null;
          const conversation =
            target instanceof Element ? target.closest("[data-chat-conversation]") : null;
          textMenu.prepare(target);
          setMessageText(
            isAssistant ? getMessageMarkdown(message) : getTiptapMessageDisplayText(message),
          );
          setTraceTarget({
            target,
            conversation,
            inOpenTrace: findOpenTrace(target) !== null,
            anyOpen: conversation ? hasOpenTraces(conversation) : false,
          });
        }}
      >
        <MenuContextTrigger
          ref={textMenu.triggerRef}
          render={children}
          onPointerDownCapture={textMenu.onPointerDownCapture}
        />
        <MenuContent aria-label={isAssistant ? "Reply" : "Your message"}>
          {menuState.isEditable ? (
            <TextEditingMenuItems menu={textMenu} />
          ) : menuState.hasSelection ? (
            <SelectionMenuItems menu={textMenu}>
              <MenuItem onSelect={selectWholeMessage}>
                {isAssistant ? "Select the whole reply" : "Select the whole message"}
              </MenuItem>
            </SelectionMenuItems>
          ) : (
            messageItems
          )}
        </MenuContent>
      </Menu>

      {isDeleteOpen ? (
        <DeleteMessageDialog message={message} open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
      ) : null}
    </>
  );
}
