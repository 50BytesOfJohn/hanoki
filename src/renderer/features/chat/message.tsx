import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Streamdown } from "streamdown";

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
import { Separator } from "@/components/ui/separator";

import type { ChatMessageMetadata, HanokiUiMessage } from "@shared/chat/message-metadata";
import type { EditMessageBehavior } from "@shared/ipc";
import { parseModelId } from "@shared/models/model-name";
import { getProviderTypeName } from "@shared/providers/provider-name";
import {
  useChatRegenerateMessage,
  useChatRevisionComposer,
  useChatStartEditingMessage,
  useChatStopEditingMessage,
  useChatSubmitEditedMessage,
  useChatSwitchBranch,
} from "@/features/chat/chat-context";
import { useChatScrollToBottom } from "@/features/chat/chat-scroll-context";
import { useModelName } from "@/hooks/use-model-name";
import { listProvidersQueryOptions } from "@/queries/providers";

import "streamdown/styles.css";
import {
  BulbIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Copy01Icon,
  Delete02Icon,
  PencilEdit01Icon,
  PinIcon,
  MoreHorizontalIcon,
  Refresh04Icon,
  Tick02Icon,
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
import { CHAT_MARKDOWN_COMPONENTS } from "./chat-code";
import { groupTraceParts } from "./group-trace-parts";
import { getShownMediaPart } from "./media/media-parts";
import { ShownMediaBlock } from "./media/shown-media";
import { MessageAttachments } from "./attachments/message-attachments";
import { MESSAGE_GLOW_CLASS_NAME } from "./message-glow";
import { findMessageProvider } from "./message-provider";
import { MessageTiptapEditor } from "./tiptap-editor";
import { TiptapMessageContent } from "./tiptap-message-content";
import { DeleteMessageDialog, MessageContextMenu, usePinMessage } from "./message-context-menu";
import { Button as HkButton } from "@hanoki/ui/components/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import { Spacer } from "@hanoki/ui/components/stack";
import { MessageRevisionBadge, RegenerateWithNotePopover } from "./message-revision";
import {
  MessageTranslationBar,
  TranslationModelPicker,
  useMessageTranslation,
  type MessageTranslationController,
} from "./translation/message-translation";
import { getStreamingWorkflowText, WorkflowRunTrace } from "../workflow/workflow-run-view";

const USER_MESSAGE_CARD_CLASS_NAME = cn(
  MESSAGE_GLOW_CLASS_NAME,
  "max-w-[85%] rounded-hk-sheet bg-hk-raise px-4 py-2.5 text-hk-message text-hk-ink before:inset-0 before:rounded-[inherit] before:bg-hk-active",
);
const ASSISTANT_MESSAGE_CARD_CLASS_NAME = cn(
  MESSAGE_GLOW_CLASS_NAME,
  "w-full max-w-full text-hk-prose text-hk-ink before:-inset-x-4 before:-inset-y-2.5 before:rounded-hk-sheet before:bg-hk-hover",
);
/* Quiet toolbar buttons: ghost variant with muted text until hovered */

// --- Text parts ---

interface UserMessageTextPartProps {
  document: TiptapDocument;
}

const UserMessageTextPart = React.memo(function UserMessageTextPart({
  document,
}: UserMessageTextPartProps) {
  return <TiptapMessageContent document={document} className="text-hk-message" />;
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
      components={CHAT_MARKDOWN_COMPONENTS}
      isAnimating={isAnimating}
      className="text-hk-prose"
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
          <TraceIcon>{running ? <Spinner /> : <HugeiconsIcon icon={BulbIcon} />}</TraceIcon>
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
type AssistantRun = {
  kind: "trace" | "content" | "media";
  startIndex: number;
  parts: AssistantPart[];
};

function isTracePart(part: AssistantPart): boolean {
  return part.type === "reasoning" || isToolUIPart(part);
}

/** Groups neighbouring steps into one Trace, with reply text and shown media between the lists. */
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

    const kind = isReply ? "content" : getShownMediaPart(part) ? "media" : "trace";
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
        // On hover, and always on the last message (DECISIONS.md, Chat window).
        forceVisible
          ? "opacity-100"
          : "opacity-0 group-hover/message:opacity-100 group-last/message:opacity-100 focus-within:opacity-100",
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
    if (!isCopied) return;
    const timeoutId = window.setTimeout(() => setIsCopied(false), 1200);
    return () => window.clearTimeout(timeoutId);
  }, [isCopied]);

  return (
    <HkButton
      size="s"
      icon={isCopied ? Tick02Icon : Copy01Icon}
      label={isCopied ? "Copied" : "Copy"}
      disabled={text.length === 0}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setIsCopied(true));
      }}
    />
  );
});

function useMessageInfoNames(message: HanokiUiMessage): MessageInfoNames {
  const { model: modelId, provider: catalogId } = message.metadata ?? {};
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const provider = findMessageProvider(providers, message.metadata);
  const modelName = useModelName(modelId);

  return {
    modelName: formatKnownValue(modelName),
    modelApiId: formatKnownValue(modelId && (parseModelId(modelId)?.providerModelId ?? modelId)),
    // A removed provider is still known by its type.
    providerName: formatKnownValue(provider?.displayName ?? getProviderTypeName(catalogId)),
  };
}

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
  const details = getMessageInfoDetails(message, names);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Message Information</DialogTitle>
          <DialogDescription>
            Stored metadata and message payload for this assistant response.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto">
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

// Versions of a message: ‹ 2 of 3 ›.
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
      <HkButton
        size="s"
        icon={ArrowLeft01Icon}
        label="Previous version"
        disabled={isInteractionLocked || !prevSiblingId}
        onClick={() => prevSiblingId && void switchBranch(prevSiblingId)}
      />
      <span className="text-hk-label text-hk-muted tabular-nums select-none">
        {siblingIndex + 1} of {siblingTotal}
      </span>
      <HkButton
        size="s"
        icon={ArrowRight01Icon}
        label="Next version"
        disabled={isInteractionLocked || !nextSiblingId}
        onClick={() => nextSiblingId && void switchBranch(nextSiblingId)}
      />
    </MessageButtonGroup>
  );
}

// More on a message: what is used less often. Key actions carry their icon.
function MessageMoreMenu({
  message,
  messageText,
  isInteractionLocked,
  chatId,
  onWriteAgainWithNote,
}: {
  message: HanokiUiMessage;
  messageText: string;
  isInteractionLocked: boolean;
  chatId: string;
  onWriteAgainWithNote?: () => void;
}) {
  const pinMutation = usePinMessage(chatId);
  const [dialog, setDialog] = React.useState<"details" | "delete" | null>(null);
  const isPinned = Boolean(message.metadata?.pinned);

  return (
    <>
      <Menu>
        <MenuTrigger render={<HkButton size="s" icon={MoreHorizontalIcon} label="More" />} />
        <MenuContent align="start">
          {onWriteAgainWithNote ? (
            <MenuItem
              disabled={isInteractionLocked || messageText.trim().length === 0}
              onSelect={() => requestAnimationFrame(onWriteAgainWithNote)}
            >
              Write again with a note…
            </MenuItem>
          ) : null}
          <MenuItem
            disabled={messageText.length === 0}
            onSelect={() => void navigator.clipboard.writeText(messageText)}
          >
            Copy as Markdown
          </MenuItem>
          <MenuItem
            icon={PinIcon}
            onSelect={() => pinMutation.mutate({ messageId: message.id, pinned: !isPinned })}
          >
            {isPinned ? "Unpin" : "Pin"}
          </MenuItem>
          {message.role === "assistant" ? (
            <MenuItem onSelect={() => setDialog("details")}>Details</MenuItem>
          ) : null}
          <MenuSeparator />
          <MenuItem
            icon={Delete02Icon}
            destructive
            disabled={isInteractionLocked}
            onSelect={() => setDialog("delete")}
          >
            Delete…
          </MenuItem>
        </MenuContent>
      </Menu>
      {dialog === "details" ? (
        <AssistantMessageInfoDialog message={message} open onOpenChange={() => setDialog(null)} />
      ) : null}
      {dialog === "delete" ? (
        <DeleteMessageDialog message={message} open onOpenChange={() => setDialog(null)} />
      ) : null}
    </>
  );
}

// The sage pin: in a fixed slot at the bar's right end, once the message is pinned.
function MessagePin({ chatId, message }: { chatId: string; message: HanokiUiMessage }) {
  const pinMutation = usePinMessage(chatId);
  if (!message.metadata?.pinned) return null;
  return (
    <HkButton
      size="s"
      icon={PinIcon}
      label="Unpin"
      className="text-hk-accent"
      onClick={() => pinMutation.mutate({ messageId: message.id, pinned: false })}
    />
  );
}

// The reply's model, only when it isn't the chat's.
function ReplyModelName({ message }: { message: HanokiUiMessage }) {
  const modelName = useModelName(message.metadata?.model);
  return <span className="truncate text-hk-label text-hk-muted">{modelName}</span>;
}

interface AssistantMessageToolsProps {
  translation: MessageTranslationController;
  chatId: string;
  chatModelId: string | null;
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
  chatModelId,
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
  const regenerate = useChatRegenerateMessage();
  const revisionComposer = useChatRevisionComposer(message.id);
  const scrollToBottom = useChatScrollToBottom();
  const regenerateButtonRef = React.useRef<HTMLButtonElement>(null);
  const canRevise = messageText.trim().length > 0;

  const siblings = message.metadata?.siblings ?? [];
  const siblingIndex = message.metadata?.siblingIndex ?? 0;
  const replyModelId = message.metadata?.model ?? null;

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
    // Left: Copy, Write again, Edit, More. Right: versions, the model if it differs, the pin.
    <MessageTools forceVisible={revisionComposer.isOpen} className="w-full">
      <MessageButtonGroup>
        <CopyMessageButton text={getCopyText(messageText, translation)} />
        <HkButton
          ref={regenerateButtonRef}
          size="s"
          icon={Refresh04Icon}
          label="Write again · ⇧-click to add a note"
          disabled={isInteractionLocked}
          onClick={(event) => {
            if (event.shiftKey) {
              if (canRevise) revisionComposer.open(message.id);
              return;
            }
            scrollToBottom();
            regenerate({ messageId: message.id });
          }}
        />
        <RegenerateWithNotePopover
          anchor={regenerateButtonRef}
          isInteractionLocked={isInteractionLocked}
          message={message}
        />
        <HkButton
          size="s"
          icon={PencilEdit01Icon}
          label="Edit"
          disabled={isInteractionLocked}
          onClick={() => startEditingMessage(message.id)}
        />
        <MessageMoreMenu
          chatId={chatId}
          message={message}
          messageText={messageText}
          isInteractionLocked={isInteractionLocked}
          onWriteAgainWithNote={canRevise ? () => revisionComposer.open(message.id) : undefined}
        />
      </MessageButtonGroup>
      <Spacer />
      {siblings.length > 1 ? (
        <BranchSwitcherButtonGroup
          isInteractionLocked={isInteractionLocked}
          nextSiblingId={siblings[siblingIndex + 1]}
          prevSiblingId={siblings[siblingIndex - 1]}
          siblingIndex={siblingIndex}
          siblingTotal={siblings.length}
        />
      ) : null}
      {replyModelId && chatModelId && replyModelId !== chatModelId ? (
        <ReplyModelName message={message} />
      ) : null}
      <MessagePin chatId={chatId} message={message} />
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
        <HkButton
          variant="ghost"
          size="s"
          onClick={() => {
            onDraftChange(originalDocument);
            stopEditingMessage();
          }}
        >
          Cancel
        </HkButton>
        <HkButton
          size="s"
          disabled={!canSave}
          onClick={() => {
            // A branch regenerates the reply, so the reader follows it like any other send.
            scrollToBottom();
            void submitEditedMessage(messageId, draft, "branch");
          }}
        >
          Save as a new version
        </HkButton>
        <HkButton
          variant="primary"
          size="s"
          disabled={!canSave}
          onClick={() => void submitEditedMessage(messageId, draft, "overwrite")}
        >
          Save
        </HkButton>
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
  const siblings = message.metadata?.siblings ?? [];
  const siblingIndex = message.metadata?.siblingIndex ?? 0;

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
    // Versions to the left, then Edit, Copy, More; the pin at the end once pinned.
    <MessageTools>
      {siblings.length > 1 ? (
        <BranchSwitcherButtonGroup
          isInteractionLocked={isInteractionLocked}
          nextSiblingId={siblings[siblingIndex + 1]}
          prevSiblingId={siblings[siblingIndex - 1]}
          siblingIndex={siblingIndex}
          siblingTotal={siblings.length}
        />
      ) : null}
      <MessageButtonGroup>
        <HkButton
          size="s"
          icon={PencilEdit01Icon}
          label="Edit"
          disabled={isInteractionLocked}
          onClick={() => startEditingMessage(message.id)}
        />
        <CopyMessageButton text={getCopyText(messageText, translation)} />
        <MessageMoreMenu
          chatId={chatId}
          message={message}
          messageText={messageText}
          isInteractionLocked={isInteractionLocked}
        />
        <MessagePin chatId={chatId} message={message} />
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
  // Files can be sent without a word, and then there is no bubble.
  const hasBubble = isEditing || messageText.trim().length > 0;

  return (
    <div
      className="group/message flex scroll-mt-14 flex-col items-end gap-2"
      data-chat-message-id={message.id}
    >
      <MessageAttachments message={message} />
      {hasBubble ? (
        <MessageContextMenu
          chatId={chatId}
          isInteractionLocked={isInteractionLocked}
          message={message}
          translation={translation}
        >
          <div className={USER_MESSAGE_CARD_CLASS_NAME} data-message-glow="">
            {isEditing && draft ? (
              <MessageTiptapEditor
                className="text-hk-message"
                document={draft}
                onChange={setDraft}
              />
            ) : (
              <>
                <MessageTranslationBar translation={translation} />
                <FoldLongMessage text={translation.displayText ?? messageText}>
                  {translation.displayText !== null ? (
                    <UserMessageMarkdownPart text={translation.displayText} />
                  ) : (
                    <UserMessageOriginalParts message={message} />
                  )}
                </FoldLongMessage>
              </>
            )}
          </div>
        </MessageContextMenu>
      ) : null}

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

// Your own long messages (pasted drafts) fold after about five lines, with their word count.
// Replies never fold. Measured by characters, so a fold never waits for layout.
const FOLD_AFTER_CHARACTERS = 420;

function FoldLongMessage({ text, children }: { text: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 70)), 0);
  if (text.length < FOLD_AFTER_CHARACTERS && lines <= 6) return children;
  const words = text.trim().split(/\s+/).length;

  return (
    <>
      <div className={open ? undefined : "max-h-[5lh] overflow-hidden mask-b-from-55%"}>
        {children}
      </div>
      <HkButton variant="ghost" size="s" className="-ms-2 mt-1" onClick={() => setOpen(!open)}>
        {open ? "Show less" : `Show all · ${words.toLocaleString()} words`}
      </HkButton>
    </>
  );
}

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
  /** The chat's model: a reply names its own model only when it differs. */
  modelId: string | null;
  isAnimating: boolean;
  isEditing: boolean;
  isInteractionLocked: boolean;
  message: HanokiUiMessage;
}

const AssistantMessage = React.memo(function AssistantMessage({
  chatId,
  modelId,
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
  const firstReplyRunIndex = runs.findIndex((run) => run.kind === "content");
  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false);

  return (
    <div
      className="group/message flex scroll-mt-14 flex-col items-start gap-2"
      data-chat-message-id={message.id}
    >
      <MessageContextMenu
        chatId={chatId}
        isInteractionLocked={isInteractionLocked}
        message={message}
        translation={translation}
        onShowDetails={() => setIsDetailsOpen(true)}
      >
        <div className={ASSISTANT_MESSAGE_CARD_CLASS_NAME} data-message-glow="">
          {message.metadata?.revision && !isEditing ? (
            <div className="mb-2">
              <MessageRevisionBadge isInteractionLocked={isInteractionLocked} message={message} />
            </div>
          ) : null}
          {!isEditing && !isAnimating ? <MessageTranslationBar translation={translation} /> : null}
          {isEditing && draft ? (
            <MessageTiptapEditor className="text-hk-prose" document={draft} onChange={setDraft} />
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
                ) : run.kind === "media" ? (
                  <ShownMediaBlock
                    key={run.startIndex}
                    parts={run.parts.flatMap((part) => getShownMediaPart(part) ?? [])}
                  />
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
          chatModelId={modelId}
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
      {isDetailsOpen ? (
        <AssistantMessageInfoDialog message={message} open onOpenChange={setIsDetailsOpen} />
      ) : null}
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
      modelId={modelId}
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

interface MessageInfoDetails {
  primary: MessageInfoFieldProps[];
  tokens: MessageInfoFieldProps[];
  branch: MessageInfoFieldProps[];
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
