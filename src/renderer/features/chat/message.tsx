import * as React from "react";
import { createCodePlugin } from "@streamdown/code";
import { useQuery } from "@tanstack/react-query";
import { Streamdown } from "streamdown";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PreviewCard, PreviewCardPopup, PreviewCardTrigger } from "@/components/ui/preview-card";
import { Separator } from "@/components/ui/separator";

import type { ChatMessageMetadata, HanokiUiMessage } from "@shared/chat/message-metadata";
import type { EditMessageBehavior } from "@shared/ipc";
import {
  useChatContinueMessage,
  useChatRegenerateMessage,
  useChatRevisionComposer,
  useChatStartEditingMessage,
  useChatStopEditingMessage,
  useChatSubmitEditedMessage,
  useChatSwitchBranch,
} from "@/features/chat/chat-context";
import { useChatScrollToBottom } from "@/features/chat/chat-scroll-context";
import { listProviderModelsQueryOptions, listProvidersQueryOptions } from "@/queries/providers";

import "streamdown/styles.css";
import {
  AiBrain01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Copy01Icon,
  Delete02Icon,
  Edit01Icon,
  InformationCircleIcon,
  PinIcon,
  PinOffIcon,
  Refresh04Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "cn";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { isToolUIPart, ToolCallMarker } from "@/features/chat/tool-call-marker";
import { Spinner } from "@/components/ui/spinner";
import {
  createTiptapDocumentFromText,
  parseTiptapDocument,
  type TiptapDocument,
} from "@shared/tiptap/document";
import {
  getTiptapMessageDisplayText,
  parseMarkdownToTiptap,
  serializeTiptapToMarkdown,
} from "@shared/tiptap/extensions";
import { hanokiCodeTheme } from "./code-theme";
import { groupTraceParts } from "./group-trace-parts";
import { MessageTiptapEditor } from "./tiptap-editor";
import { TiptapMessageContent } from "./tiptap-message-content";
import { DeleteMessageDialog, MessageContextMenu, usePinMessage } from "./message-context-menu";
import { MessageRevisionBadge, RegenerateWithNotePopover } from "./message-revision";
import {
  MessageTranslationBar,
  TranslateMessageButton,
  TranslationModelPicker,
  useMessageTranslation,
  type MessageTranslationController,
} from "./translation/message-translation";
import { getStreamingWorkflowText, WorkflowRunTrace } from "../workflow/workflow-run-view";

// Hanoki is dark-only, so one theme fills both the light and dark slots.
const STREAMDOWN_PLUGINS = {
  code: createCodePlugin({ themes: [hanokiCodeTheme, hanokiCodeTheme] }),
};
const USER_MESSAGE_CARD_CLASS_NAME =
  "max-w-[85%] rounded-xl bg-surface-secondary px-4 py-3 text-sm";
const ASSISTANT_MESSAGE_CARD_CLASS_NAME = "w-full max-w-full text-sm";
/* Quiet toolbar buttons: ghost variant with muted text until hovered */
const TOOLBAR_BUTTON_CLASS = "text-muted-foreground";

// --- Text parts ---

interface UserMessageTextPartProps {
  document: TiptapDocument;
}

const UserMessageTextPart = React.memo(function UserMessageTextPart({
  document,
}: UserMessageTextPartProps) {
  return <TiptapMessageContent document={document} className="leading-[1.65]" />;
});

const UserMessagePlainTextPart = React.memo(function UserMessagePlainTextPart({
  text,
}: {
  text: string;
}) {
  const document = React.useMemo(() => createTiptapDocumentFromText(text), [text]);
  return <UserMessageTextPart document={document} />;
});

/** A translated user message: Markdown from the model, shown like the user's own text. */
const UserMessageMarkdownPart = React.memo(function UserMessageMarkdownPart({
  text,
}: {
  text: string;
}) {
  const document = React.useMemo(() => parseMarkdownToTiptap(text), [text]);
  return <UserMessageTextPart document={document} />;
});

interface AssistantMessageTextPartProps {
  isAnimating: boolean;
  text: string;
}

const AssistantMessageTextPart = React.memo(function AssistantMessageTextPart({
  isAnimating,
  text,
}: AssistantMessageTextPartProps) {
  return (
    <Streamdown
      mode={isAnimating ? "streaming" : "static"}
      plugins={STREAMDOWN_PLUGINS}
      isAnimating={isAnimating}
      className="text-[0.9375rem] leading-[1.7] text-foreground/90"
    >
      {text}
    </Streamdown>
  );
});

function ThinkingLine() {
  return (
    <TraceLine role="status" status="running">
      <TraceIcon>
        <Spinner />
      </TraceIcon>
      <TraceTitle>Thinking…</TraceTitle>
    </TraceLine>
  );
}

const ReasoningRow = React.memo(function ReasoningRow({
  running,
  text,
}: {
  running: boolean;
  text: string;
}) {
  // Follows the stream (open while thinking, closed after) until the user toggles it.
  const [open, setOpen] = React.useState<boolean>();

  if (text.length === 0) {
    return <ThinkingLine />;
  }

  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : undefined}>
          <TraceIcon>{running ? <Spinner /> : <HugeiconsIcon icon={AiBrain01Icon} />}</TraceIcon>
          <TraceTitle>{running ? "Thinking…" : "Thought"}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="text-xs whitespace-pre-wrap">
        {text}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
});

type AssistantPart = HanokiUiMessage["parts"][number];
type AssistantRun = { kind: "trace" | "content"; startIndex: number; parts: AssistantPart[] };

function isTracePart(part: AssistantPart): boolean {
  return part.type === "reasoning" || isToolUIPart(part);
}

/** Groups neighbouring steps into one Trace, with reply text between the lists. */
function groupAssistantParts(parts: AssistantPart[], isAnimating: boolean): AssistantRun[] {
  const runs: AssistantRun[] = [];

  parts.forEach((part, index) => {
    const isReply = part.type === "text" || part.type === "data-tiptap";
    if (!isReply && !isTracePart(part)) return;
    // Providers can emit redacted reasoning: nothing to show once it has finished.
    if (
      part.type === "reasoning" &&
      part.text.length === 0 &&
      !(isAnimating && part.state === "streaming")
    ) {
      return;
    }

    const kind = isReply ? "content" : "trace";
    const last = runs.at(-1);
    if (last?.kind === kind) {
      last.parts.push(part);
    } else {
      runs.push({ kind, startIndex: index, parts: [part] });
    }
  });

  return runs;
}

// --- Role-specific tools components ---
interface MessageToolsProps extends React.ComponentProps<"div"> {
  forceVisible?: boolean;
}

const MessageTools = React.memo(function MessageTools({
  className,
  forceVisible = false,
  children,
  ...props
}: MessageToolsProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 transition-opacity duration-150",
        forceVisible ? "opacity-100" : "opacity-0 group-hover/message:opacity-100",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
});

function MessageButtonGroup({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

interface CopyMessageButtonProps {
  text: string;
}

const CopyMessageButton = React.memo(function CopyMessageButton({ text }: CopyMessageButtonProps) {
  const [isCopied, setIsCopied] = React.useState(false);

  React.useEffect(() => {
    if (!isCopied) {
      return;
    }

    const timeoutId = window.setTimeout(() => setIsCopied(false), 1200);
    return () => window.clearTimeout(timeoutId);
  }, [isCopied]);

  return (
    <Button
      aria-label={isCopied ? "Copied message" : "Copy message"}
      variant="ghost"
      size="icon-sm"
      className={TOOLBAR_BUTTON_CLASS}
      disabled={text.length === 0}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setIsCopied(true));
      }}
    >
      <HugeiconsIcon icon={Copy01Icon} />
    </Button>
  );
});

interface DeleteMessageButtonProps {
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
}

const DeleteMessageButton = React.memo(function DeleteMessageButton({
  isInteractionLocked,
  message,
}: DeleteMessageButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <>
      <Button
        size="icon-sm"
        variant="ghost"
        className={cn(TOOLBAR_BUTTON_CLASS, "hover:text-destructive")}
        aria-label="Delete message"
        disabled={isInteractionLocked}
        onClick={() => setIsOpen(true)}
      >
        <HugeiconsIcon icon={Delete02Icon} />
      </Button>

      {isOpen ? (
        <DeleteMessageDialog message={message} open={isOpen} onOpenChange={setIsOpen} />
      ) : null}
    </>
  );
});

interface AssistantMessageInfoButtonProps {
  message: HanokiUiMessage;
}

function useMessageInfoNames(message: HanokiUiMessage): MessageInfoNames {
  const modelId = message.metadata?.model;
  const providerId = message.metadata?.provider;
  const { data: providers = [] } = useQuery({
    ...listProvidersQueryOptions,
    enabled: Boolean(providerId),
  });
  // ponytail: metadata.provider stores the catalog id, not the provider row id
  const providerRecord = providers.find(
    (item) => item.catalogId === providerId || item.id === providerId,
  );
  const { data: providerModels = [] } = useQuery({
    ...listProviderModelsQueryOptions(providerRecord?.id ?? ""),
    enabled: Boolean(modelId && providerRecord),
  });
  return React.useMemo<MessageInfoNames>(() => {
    const modelRecord = providerModels.find((item) => item.id === modelId);
    return {
      modelName: modelRecord
        ? formatKnownValue(modelRecord.displayName ?? modelRecord.providerModelId)
        : formatKnownValue(modelId),
      modelApiId: formatKnownValue(modelRecord?.providerModelId),
      providerName: providerRecord?.displayName ?? formatKnownValue(providerId),
    };
  }, [providerModels, modelId, providerRecord, providerId]);
}

// Keep queries, model lookups, Intl formatting, and JSON serialization out of the
// closed message path — a long chat renders dozens of assistant rows at once.
const AssistantMessageInfoButton = React.memo(function AssistantMessageInfoButton({
  message,
}: AssistantMessageInfoButtonProps) {
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);

  return (
    <>
      <PreviewCard open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <PreviewCardTrigger
          render={
            <Button
              aria-label="Show assistant message information"
              size="icon-sm"
              variant="ghost"
              className={TOOLBAR_BUTTON_CLASS}
              onClick={() => setIsDialogOpen(true)}
            />
          }
        >
          <HugeiconsIcon icon={InformationCircleIcon} />
        </PreviewCardTrigger>
        <PreviewCardPopup sideOffset={10} className="w-auto p-3">
          {isPreviewOpen ? <AssistantMessageInfoTooltip message={message} /> : null}
        </PreviewCardPopup>
      </PreviewCard>

      {isDialogOpen ? (
        <AssistantMessageInfoDialog
          message={message}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
        />
      ) : null}
    </>
  );
});

interface AssistantMessageInfoDialogProps {
  message: HanokiUiMessage;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function AssistantMessageInfoDialog({
  message,
  open,
  onOpenChange,
}: AssistantMessageInfoDialogProps) {
  const names = useMessageInfoNames(message);
  const details = React.useMemo(() => getMessageInfoDetails(message, names), [message, names]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Message Information</DialogTitle>
          <DialogDescription>
            Stored metadata and message payload for this assistant response.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto scrollbar">
          <div className="grid gap-3 sm:grid-cols-2">
            {details.primary.map((item) => (
              <MessageInfoField key={item.label} label={item.label} value={item.value} />
            ))}
          </div>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-3">
            {details.tokens.map((item) => (
              <MessageInfoField key={item.label} label={item.label} value={item.value} />
            ))}
          </div>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-2">
            {details.branch.map((item) => (
              <MessageInfoField key={item.label} label={item.label} value={item.value} />
            ))}
          </div>

          <MessageInfoJson title="Metadata" value={message.metadata ?? null} />
          <MessageInfoJson title="Parts" value={message.parts} />
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AssistantMessageInfoTooltipProps {
  message: HanokiUiMessage;
}

function AssistantMessageInfoTooltip({ message }: AssistantMessageInfoTooltipProps) {
  const names = useMessageInfoNames(message);
  const summary = React.useMemo(() => getMessageInfoSummary(message, names), [message, names]);

  return (
    <div className="flex w-72 flex-col gap-3 p-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{summary.model}</p>
          <p className="truncate text-xs text-muted-foreground">
            {summary.provider} · {summary.modelApiId}
          </p>
        </div>
        <Badge variant="secondary">{summary.totalTokens}</Badge>
      </div>

      <Separator />

      <div className="grid grid-cols-2 gap-2">
        <MessageInfoField label="Created" value={summary.createdAt} />
        <MessageInfoField label="Generation" value={summary.generationTime} />
        <MessageInfoField label="Input" value={summary.inputTokens} />
        <MessageInfoField label="Output" value={summary.outputTokens} />
        <MessageInfoField label="Cost" value={summary.cost} />
      </div>
    </div>
  );
}

interface MessageInfoFieldProps {
  label: string;
  value: string;
}

function MessageInfoField({ label, value }: MessageInfoFieldProps) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-secondary px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="truncate text-sm text-foreground" title={value}>
        {value}
      </p>
    </div>
  );
}

interface MessageInfoJsonProps {
  title: string;
  value: unknown;
}

function MessageInfoJson({ title, value }: MessageInfoJsonProps) {
  return (
    <Card size="sm" className="gap-3 bg-surface-secondary">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <pre className="max-h-64 overflow-auto rounded-lg bg-surface px-3 py-2 text-xs leading-5 text-muted-foreground">
          {JSON.stringify(value, null, 2)}
        </pre>
      </CardContent>
    </Card>
  );
}

interface BranchSwitcherButtonGroupProps {
  isInteractionLocked: boolean;
  nextSiblingId: string | undefined;
  prevSiblingId: string | undefined;
  siblingIndex: number;
  siblingTotal: number;
}

function BranchSwitcherButtonGroup({
  isInteractionLocked,
  nextSiblingId,
  prevSiblingId,
  siblingIndex,
  siblingTotal,
}: BranchSwitcherButtonGroupProps) {
  const switchBranch = useChatSwitchBranch();

  return (
    <MessageButtonGroup>
      <Button
        size="icon-sm"
        variant="ghost"
        className={TOOLBAR_BUTTON_CLASS}
        aria-label="Previous branch"
        disabled={isInteractionLocked || !prevSiblingId}
        onClick={() => prevSiblingId && void switchBranch(prevSiblingId)}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} />
      </Button>
      <span className="px-0.5 text-xs tabular-nums text-muted-foreground select-none">
        {siblingIndex + 1}/{siblingTotal}
      </span>
      <Button
        size="icon-sm"
        variant="ghost"
        className={TOOLBAR_BUTTON_CLASS}
        aria-label="Next branch"
        disabled={isInteractionLocked || !nextSiblingId}
        onClick={() => nextSiblingId && void switchBranch(nextSiblingId)}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} />
      </Button>
    </MessageButtonGroup>
  );
}

interface AssistantMessageToolsProps {
  translation: MessageTranslationController;
  chatId: string;
  draft: TiptapDocument | null;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
  messageDocument: TiptapDocument | null;
  messageText: string;
  onDraftChange: (value: TiptapDocument) => void;
  startEditingMessage: (messageId: string) => void;
  stopEditingMessage: () => void;
  submitEditedMessage: (
    messageId: string,
    document: TiptapDocument,
    behavior: EditMessageBehavior,
  ) => Promise<void>;
}

const AssistantMessageTools = React.memo(function AssistantMessageTools({
  chatId,
  draft,
  isEditing,
  isInteractionLocked,
  message,
  messageDocument,
  messageText,
  onDraftChange,
  startEditingMessage,
  stopEditingMessage,
  submitEditedMessage,
  translation,
}: AssistantMessageToolsProps) {
  const continueMessage = useChatContinueMessage();
  const regenerate = useChatRegenerateMessage();
  const revisionComposer = useChatRevisionComposer(message.id);
  const scrollToBottom = useChatScrollToBottom();
  const pinMutation = usePinMessage(chatId);
  const regenerateButtonRef = React.useRef<HTMLButtonElement>(null);
  const canRevise = messageText.trim().length > 0;

  const siblings = message.metadata?.siblings ?? [];
  const siblingIndex = message.metadata?.siblingIndex ?? 0;
  const prevSiblingId = siblings[siblingIndex - 1];
  const nextSiblingId = siblings[siblingIndex + 1];
  const hasSiblings = siblings.length > 1;

  if (isEditing && draft && messageDocument) {
    return (
      <EditableMessageTools
        canSave={hasDocumentText(draft)}
        draft={draft}
        messageId={message.id}
        originalDocument={messageDocument}
        onDraftChange={onDraftChange}
        stopEditingMessage={stopEditingMessage}
        submitEditedMessage={submitEditedMessage}
      />
    );
  }

  return (
    // The toolbar only shows on hover; keep it up while its composer is open.
    <MessageTools forceVisible={revisionComposer.isOpen}>
      <AssistantMessageInfoButton message={message} />

      <MessageButtonGroup>
        <Button
          size="sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          disabled={isInteractionLocked}
          onClick={() => {
            scrollToBottom();
            void continueMessage(message.id);
          }}
        >
          Continue
        </Button>

        <Button
          size="icon-sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          ref={regenerateButtonRef}
          aria-label="Regenerate message (Shift-click to regenerate with a note)"
          title="Regenerate · Shift-click to add a note"
          disabled={isInteractionLocked}
          onClick={(event) => {
            if (event.shiftKey) {
              if (canRevise) revisionComposer.open(message.id);
              return;
            }
            scrollToBottom();
            regenerate({ messageId: message.id });
          }}
        >
          <HugeiconsIcon icon={Refresh04Icon} />
        </Button>

        <RegenerateWithNotePopover
          anchor={regenerateButtonRef}
          isInteractionLocked={isInteractionLocked}
          message={message}
        />

        <Button
          size="icon-sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          aria-label="Edit message"
          disabled={isInteractionLocked}
          onClick={() => startEditingMessage(message.id)}
        >
          <HugeiconsIcon icon={Edit01Icon} />
        </Button>

        <CopyMessageButton text={getCopyText(messageText, translation)} />

        <TranslateMessageButton className={TOOLBAR_BUTTON_CLASS} translation={translation} />

        <Button
          size="icon-sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          aria-label={message.metadata?.pinned ? "Unpin message" : "Pin message"}
          onClick={() =>
            pinMutation.mutate({
              messageId: message.id,
              pinned: !message.metadata?.pinned,
            })
          }
        >
          <HugeiconsIcon icon={message.metadata?.pinned ? PinOffIcon : PinIcon} />
        </Button>

        <DeleteMessageButton isInteractionLocked={isInteractionLocked} message={message} />
      </MessageButtonGroup>

      {hasSiblings && (
        <BranchSwitcherButtonGroup
          isInteractionLocked={isInteractionLocked}
          nextSiblingId={nextSiblingId}
          prevSiblingId={prevSiblingId}
          siblingIndex={siblingIndex}
          siblingTotal={siblings.length}
        />
      )}
    </MessageTools>
  );
});

interface EditableMessageToolsProps {
  canSave: boolean;
  draft: TiptapDocument;
  messageId: string;
  originalDocument: TiptapDocument;
  onDraftChange: (value: TiptapDocument) => void;
  stopEditingMessage: () => void;
  submitEditedMessage: (
    messageId: string,
    document: TiptapDocument,
    behavior: EditMessageBehavior,
  ) => Promise<void>;
}

const EditableMessageTools = React.memo(function EditableMessageTools({
  canSave,
  draft,
  messageId,
  originalDocument,
  onDraftChange,
  stopEditingMessage,
  submitEditedMessage,
}: EditableMessageToolsProps) {
  const scrollToBottom = useChatScrollToBottom();

  return (
    <MessageTools forceVisible>
      <MessageButtonGroup>
        <Button
          size="sm"
          disabled={!canSave}
          onClick={() => {
            void submitEditedMessage(messageId, draft, "overwrite");
          }}
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          disabled={!canSave}
          onClick={() => {
            // A branch regenerates the reply, so the reader follows it like any other send.
            scrollToBottom();
            void submitEditedMessage(messageId, draft, "branch");
          }}
        >
          Save as new branch
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          onClick={() => {
            onDraftChange(originalDocument);
            stopEditingMessage();
          }}
        >
          Cancel
        </Button>
      </MessageButtonGroup>
    </MessageTools>
  );
});

interface UserMessageToolsProps {
  translation: MessageTranslationController;
  chatId: string;
  draft: TiptapDocument | null;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
  messageDocument: TiptapDocument | null;
  messageText: string;
  modelId: string | null;
  onDraftChange: (value: TiptapDocument) => void;
  startEditingMessage: (messageId: string) => void;
  stopEditingMessage: () => void;
  submitEditedMessage: (
    messageId: string,
    document: TiptapDocument,
    behavior: EditMessageBehavior,
  ) => Promise<void>;
}

const UserMessageTools = React.memo(function UserMessageTools({
  chatId,
  draft,
  isEditing,
  isInteractionLocked,
  message,
  messageDocument,
  messageText,
  modelId,
  onDraftChange,
  startEditingMessage,
  stopEditingMessage,
  submitEditedMessage,
  translation,
}: UserMessageToolsProps) {
  const pinMutation = usePinMessage(chatId);

  const siblings = message.metadata?.siblings ?? [];
  const siblingIndex = message.metadata?.siblingIndex ?? 0;
  const prevSiblingId = siblings[siblingIndex - 1];
  const nextSiblingId = siblings[siblingIndex + 1];
  const hasSiblings = siblings.length > 1;

  if (isEditing && draft && messageDocument) {
    return (
      <EditableMessageTools
        canSave={Boolean(modelId) && hasDocumentText(draft)}
        draft={draft}
        messageId={message.id}
        originalDocument={messageDocument}
        onDraftChange={onDraftChange}
        stopEditingMessage={stopEditingMessage}
        submitEditedMessage={submitEditedMessage}
      />
    );
  }

  return (
    <MessageTools>
      {hasSiblings && (
        <BranchSwitcherButtonGroup
          isInteractionLocked={isInteractionLocked}
          nextSiblingId={nextSiblingId}
          prevSiblingId={prevSiblingId}
          siblingIndex={siblingIndex}
          siblingTotal={siblings.length}
        />
      )}

      <MessageButtonGroup>
        <Button
          size="icon-sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          aria-label="Edit message"
          disabled={isInteractionLocked}
          onClick={() => startEditingMessage(message.id)}
        >
          <HugeiconsIcon icon={Edit01Icon} />
        </Button>

        <CopyMessageButton text={getCopyText(messageText, translation)} />

        <TranslateMessageButton className={TOOLBAR_BUTTON_CLASS} translation={translation} />

        <Button
          size="icon-sm"
          variant="ghost"
          className={TOOLBAR_BUTTON_CLASS}
          aria-label={message.metadata?.pinned ? "Unpin message" : "Pin message"}
          onClick={() =>
            pinMutation.mutate({
              messageId: message.id,
              pinned: !message.metadata?.pinned,
            })
          }
        >
          <HugeiconsIcon icon={message.metadata?.pinned ? PinOffIcon : PinIcon} />
        </Button>

        <DeleteMessageButton isInteractionLocked={isInteractionLocked} message={message} />
      </MessageButtonGroup>
    </MessageTools>
  );
});

/** Copy what's on screen: the translation while one is shown. */
function getCopyText(messageText: string, translation: MessageTranslationController): string {
  return translation.displayText !== null && !translation.isStreaming
    ? translation.displayText
    : messageText;
}

// --- Editing state ---

/**
 * Keeps the editable Tiptap document out of the streaming path: deriving it
 * eagerly re-parses the whole (growing) message markdown on every chunk.
 */
function useMessageDraft(message: HanokiUiMessage, isEditing: boolean) {
  const [draft, setDraft] = React.useState<TiptapDocument | null>(null);
  const messageDocument = React.useMemo(
    () => (isEditing ? getEditableMessageDocument(message) : null),
    [isEditing, message],
  );

  React.useEffect(() => {
    if (!isEditing) {
      setDraft(null);
    }
  }, [isEditing]);

  return {
    draft: isEditing ? (draft ?? messageDocument) : null,
    messageDocument,
    setDraft,
  };
}

// --- Role-specific message components ---

interface UserMessageProps {
  chatId: string;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
  modelId: string | null;
}

const UserMessage = React.memo(function UserMessage({
  chatId,
  isEditing,
  isInteractionLocked,
  message,
  modelId,
}: UserMessageProps) {
  const startEditingMessage = useChatStartEditingMessage();
  const stopEditingMessage = useChatStopEditingMessage();
  const submitEditedMessage = useChatSubmitEditedMessage();
  const messageText = React.useMemo(() => getTiptapMessageDisplayText(message), [message]);
  const { draft, messageDocument, setDraft } = useMessageDraft(message, isEditing);
  const translation = useMessageTranslation(chatId, message, false);

  return (
    <div className="group/message flex flex-col items-end gap-2" data-chat-message-id={message.id}>
      <MessageContextMenu
        chatId={chatId}
        isInteractionLocked={isInteractionLocked}
        message={message}
        translation={translation}
      >
        <div className={USER_MESSAGE_CARD_CLASS_NAME}>
          {isEditing && draft ? (
            <MessageTiptapEditor
              className="text-[0.9375rem] leading-[1.6]"
              document={draft}
              onChange={setDraft}
            />
          ) : (
            <>
              <MessageTranslationBar translation={translation} />
              {translation.displayText !== null ? (
                <UserMessageMarkdownPart text={translation.displayText} />
              ) : (
                <UserMessageOriginalParts message={message} />
              )}
            </>
          )}
        </div>
      </MessageContextMenu>

      <UserMessageTools
        chatId={chatId}
        draft={draft}
        isEditing={isEditing}
        isInteractionLocked={isInteractionLocked}
        message={message}
        messageDocument={messageDocument}
        messageText={messageText}
        modelId={modelId}
        onDraftChange={setDraft}
        startEditingMessage={startEditingMessage}
        stopEditingMessage={stopEditingMessage}
        submitEditedMessage={submitEditedMessage}
        translation={translation}
      />
      <TranslationModelPicker translation={translation} />
    </div>
  );
});

function UserMessageOriginalParts({ message }: { message: HanokiUiMessage }) {
  return message.parts.map((part, i) =>
    part.type === "text" ? (
      <UserMessagePlainTextPart key={i} text={part.text} />
    ) : part.type === "data-tiptap" ? (
      <UserMessageTextPart key={i} document={part.data} />
    ) : null,
  );
}

interface AssistantMessageProps {
  chatId: string;
  isAnimating: boolean;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
}

const AssistantMessage = React.memo(function AssistantMessage({
  chatId,
  isAnimating,
  isEditing,
  isInteractionLocked,
  message,
}: AssistantMessageProps) {
  const startEditingMessage = useChatStartEditingMessage();
  const stopEditingMessage = useChatStopEditingMessage();
  const submitEditedMessage = useChatSubmitEditedMessage();
  // While animating the display text is only needed for the toolbar copy button,
  // and computing it re-parses the streamed markdown every chunk.
  const messageText = React.useMemo(
    () => (isAnimating ? "" : getTiptapMessageDisplayText(message)),
    [isAnimating, message],
  );
  const runs = React.useMemo(
    () => groupAssistantParts(message.parts, isAnimating),
    [message.parts, isAnimating],
  );
  const hasWorkflowRun = message.parts.some((part) => part.type === "data-workflowRun");
  const streamingWorkflowText =
    hasWorkflowRun && isAnimating && runs.length === 0 ? getStreamingWorkflowText(message) : null;
  const isThinking = isAnimating && runs.length === 0 && !hasWorkflowRun;
  const { draft, messageDocument, setDraft } = useMessageDraft(message, isEditing);
  const translation = useMessageTranslation(chatId, message, isAnimating);
  const translatedText = isEditing ? null : translation.displayText;
  // A translation covers all of the reply's text, so it takes the place of the first text run.
  const firstReplyRunIndex = runs.findIndex((run) => run.kind !== "trace");

  return (
    <div
      className="group/message flex flex-col items-start gap-2"
      data-chat-message-id={message.id}
    >
      <MessageContextMenu
        chatId={chatId}
        isInteractionLocked={isInteractionLocked}
        message={message}
        translation={translation}
      >
        <div className={ASSISTANT_MESSAGE_CARD_CLASS_NAME}>
          {message.metadata?.revision && !isEditing ? (
            <div className="mb-2">
              <MessageRevisionBadge isInteractionLocked={isInteractionLocked} message={message} />
            </div>
          ) : null}
          {!isEditing && !isAnimating ? <MessageTranslationBar translation={translation} /> : null}
          {isEditing && draft ? (
            <MessageTiptapEditor
              className="text-[0.9375rem] leading-[1.7] text-foreground/90"
              document={draft}
              onChange={setDraft}
            />
          ) : (
            <>
              {hasWorkflowRun ? (
                <WorkflowRunTrace message={message} isInteractionLocked={isInteractionLocked} />
              ) : null}
              {streamingWorkflowText ? (
                <AssistantMessageTextPart text={streamingWorkflowText} isAnimating />
              ) : null}
              {runs.map((run, runIndex) =>
                run.kind === "trace" ? (
                  <Trace key={run.startIndex} className="my-2 first:mt-0 last:mb-0">
                    {groupTraceParts(run.parts, isAnimating).map((entry) =>
                      entry.kind === "reasoning" ? (
                        <ReasoningRow key={entry.key} running={entry.running} text={entry.text} />
                      ) : (
                        <ToolCallMarker
                          key={entry.key}
                          isAnimating={isAnimating}
                          parts={entry.parts}
                          toolName={entry.toolName}
                        />
                      ),
                    )}
                  </Trace>
                ) : translatedText !== null ? (
                  runIndex === firstReplyRunIndex ? (
                    <AssistantMessageTextPart
                      key={run.startIndex}
                      text={translatedText}
                      isAnimating={translation.isStreaming}
                    />
                  ) : null
                ) : (
                  run.parts.map((part, i) => {
                    const key = run.startIndex + i;
                    if (part.type === "text") {
                      return (
                        <AssistantMessageTextPart
                          key={key}
                          text={part.text}
                          isAnimating={isAnimating}
                        />
                      );
                    }
                    return part.type === "data-tiptap" ? (
                      <AssistantMessageTextPart
                        key={key}
                        text={serializeTiptapToMarkdown(part.data)}
                        isAnimating={isAnimating}
                      />
                    ) : null;
                  })
                ),
              )}
              {isThinking ? (
                <Trace>
                  <ThinkingLine />
                </Trace>
              ) : null}
            </>
          )}
        </div>
      </MessageContextMenu>

      {!isAnimating ? (
        <AssistantMessageTools
          chatId={chatId}
          draft={draft}
          isEditing={isEditing}
          isInteractionLocked={isInteractionLocked}
          message={message}
          messageDocument={messageDocument}
          messageText={messageText}
          onDraftChange={setDraft}
          startEditingMessage={startEditingMessage}
          stopEditingMessage={stopEditingMessage}
          submitEditedMessage={submitEditedMessage}
          translation={translation}
        />
      ) : null}
      <TranslationModelPicker translation={translation} />
    </div>
  );
});

// --- Message dispatcher ---

interface ChatMessageProps {
  chatId: string;
  isAnimating: boolean;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
  modelId: string | null;
}

export const ChatMessage = React.memo(function ChatMessage({
  chatId,
  isAnimating,
  isEditing,
  isInteractionLocked,
  message,
  modelId,
}: ChatMessageProps) {
  if (message.role === "user") {
    return (
      <UserMessage
        chatId={chatId}
        isEditing={isEditing}
        isInteractionLocked={isInteractionLocked}
        message={message}
        modelId={modelId}
      />
    );
  }

  return (
    <AssistantMessage
      chatId={chatId}
      isAnimating={isAnimating}
      isEditing={isEditing}
      isInteractionLocked={isInteractionLocked}
      message={message}
    />
  );
});

function getEditableMessageDocument(message: HanokiUiMessage): TiptapDocument {
  const contentParts = message.parts.filter(
    (part) => part.type === "text" || part.type === "data-tiptap",
  );
  if (contentParts.length === 1 && contentParts[0]?.type === "data-tiptap") {
    return contentParts[0].data;
  }

  const text = getTiptapMessageDisplayText(message);
  const hasLegacyAssistantMarkdown = contentParts.some(
    (part) => part.type === "text" && part.state !== "done",
  );
  return message.role === "assistant" && hasLegacyAssistantMarkdown
    ? parseMarkdownToTiptap(text)
    : createTiptapDocumentFromText(text);
}

function hasDocumentText(document: TiptapDocument): boolean {
  const parsed = parseTiptapDocument(document);
  return parsed.ok && parsed.value.displayText.trim().length > 0;
}

interface MessageInfoNames {
  modelName: string;
  modelApiId: string;
  providerName: string;
}

interface MessageInfoSummary {
  model: string;
  modelApiId: string;
  provider: string;
  createdAt: string;
  generationTime: string;
  inputTokens: string;
  outputTokens: string;
  totalTokens: string;
  cost: string;
}

interface MessageInfoDetails {
  primary: MessageInfoFieldProps[];
  tokens: MessageInfoFieldProps[];
  branch: MessageInfoFieldProps[];
}

function getMessageInfoSummary(
  message: HanokiUiMessage,
  names: MessageInfoNames,
): MessageInfoSummary {
  const metadata = message.metadata;
  const tokens = metadata?.tokens;

  return {
    model: names.modelName,
    modelApiId: names.modelApiId,
    provider: names.providerName,
    createdAt: formatTimestamp(metadata?.createdAt),
    generationTime: formatDuration(metadata?.times?.generation),
    inputTokens: formatNumber(tokens?.input),
    outputTokens: formatNumber(tokens?.output),
    totalTokens: formatTokenTotal(tokens),
    cost: formatCost(metadata?.cost?.total, metadata?.cost?.currency),
  };
}

function getMessageInfoDetails(
  message: HanokiUiMessage,
  names: MessageInfoNames,
): MessageInfoDetails {
  const metadata = message.metadata;
  const tokens = metadata?.tokens;
  const siblings = metadata?.siblings ?? [];

  return {
    primary: [
      { label: "Message ID", value: message.id },
      { label: "Role", value: message.role },
      { label: "Model", value: names.modelName },
      { label: "Model ID", value: names.modelApiId },
      { label: "Provider", value: names.providerName },
      { label: "Created", value: formatTimestamp(metadata?.createdAt) },
      { label: "Updated", value: formatTimestamp(metadata?.updatedAt) },
      {
        label: "Generation Time",
        value: formatDuration(metadata?.times?.generation),
      },
      {
        label: "Finish Reason",
        value: formatKnownValue(metadata?.finishReason),
      },
      {
        label: "Cost",
        value: formatCost(metadata?.cost?.total, metadata?.cost?.currency),
      },
      { label: "Pinned", value: metadata?.pinned ? "Yes" : "No" },
      ...(metadata?.revision
        ? [
            { label: "Revised From", value: metadata.revision.sourceMessageId },
            { label: "Revision Note", value: metadata.revision.note },
          ]
        : []),
    ],
    tokens: [
      { label: "Input", value: formatNumber(tokens?.input) },
      { label: "Output", value: formatNumber(tokens?.output) },
      { label: "Cached", value: formatNumber(tokens?.cached) },
      { label: "Cache Write", value: formatNumber(tokens?.cacheWrite) },
      { label: "Reasoning", value: formatNumber(tokens?.reasoning) },
      { label: "Total", value: formatTokenTotal(tokens) },
      { label: "Parts", value: formatNumber(message.parts.length) },
    ],
    branch: [
      { label: "Parent ID", value: formatKnownValue(metadata?.parentId) },
      {
        label: "Sibling Count",
        value: formatNumber(siblings.length || undefined),
      },
      {
        label: "Sibling Position",
        value:
          metadata?.siblingIndex !== undefined && siblings.length > 0
            ? `${metadata.siblingIndex + 1} of ${siblings.length}`
            : "Not branched",
      },
      {
        label: "Sibling IDs",
        value: siblings.length > 0 ? siblings.join(", ") : "Not branched",
      },
    ],
  };
}

function formatKnownValue(value: string | null | undefined): string {
  return value && value.trim().length > 0 ? value : "Unknown";
}

function formatNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toLocaleString() : "Unknown";
}

function formatTokenTotal(tokens: ChatMessageMetadata["tokens"] | undefined): string {
  if (!tokens) {
    return "Unknown tokens";
  }

  if (typeof tokens.total === "number" && Number.isFinite(tokens.total)) {
    return `${tokens.total.toLocaleString()} tokens`;
  }

  if (
    typeof tokens.input !== "number" ||
    !Number.isFinite(tokens.input) ||
    typeof tokens.output !== "number" ||
    !Number.isFinite(tokens.output)
  ) {
    return "Unknown tokens";
  }

  const total = tokens.input + tokens.output;
  return `${total.toLocaleString()} tokens`;
}

const costFormatters = new Map<string, Intl.NumberFormat>();
let cachedTimestampFormatter: Intl.DateTimeFormat | null = null;

function getCostFormatter(currency: string, isMicroCost: boolean): Intl.NumberFormat {
  const key = `${currency}:${isMicroCost ? "micro" : "std"}`;
  let formatter = costFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: isMicroCost ? 6 : 2,
      maximumFractionDigits: isMicroCost ? 6 : 4,
    });
    costFormatters.set(key, formatter);
  }
  return formatter;
}

function getTimestampFormatter(): Intl.DateTimeFormat {
  if (!cachedTimestampFormatter) {
    cachedTimestampFormatter = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  return cachedTimestampFormatter;
}

function formatCost(value: number | null | undefined, currency: string | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Unknown";
  }

  return getCostFormatter(currency || "USD", value < 0.01).format(value);
}

function formatDuration(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Unknown";
  }

  if (value < 1000) {
    return `${Math.round(value).toLocaleString()} ms`;
  }

  return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0)} s`;
}

function formatTimestamp(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Unknown";
  }

  return getTimestampFormatter().format(new Date(value));
}
