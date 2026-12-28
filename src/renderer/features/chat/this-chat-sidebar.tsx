import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { LeafIcon, MapIcon, UserIcon } from "@hugeicons/core-free-icons";
import type { UIMessage } from "ai";

import { Button } from "@hanoki/ui/components/button";
import { Empty } from "@hanoki/ui/components/empty";
import { Meter } from "@hanoki/ui/components/meter";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import {
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
} from "@hanoki/ui/components/popover";
import { Row, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import {
  Select,
  SelectButton,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import {
  useChatContextUsage,
  useChatHistoryError,
  useChatId,
  useChatIsHistoryLoading,
  useChatMessages,
} from "@/features/chat/chat-context";
import { formatBalance } from "@/lib/format-balance";
import { listProvidersQueryOptions, providerBalanceQueryOptions } from "@/queries/providers";
import { getModelName } from "@shared/models/model-name";
import { getAttachmentNames, type ChatAttachment } from "@shared/chat/attachments";
import { REASONING_EFFORT_LABELS, type ReasoningEffort } from "@shared/models/reasoning";
import { ThisChatWorkflowField, WorkflowsSidebar } from "../workflow/workflows-sidebar";
import { ShellPortal } from "../shell/shell-slots";
import { useShellPreferences } from "../shell/shell-store";
import { FilesSidebar } from "./attachments/files-sidebar";
import { ChatSettingsSidebar, ChatSystemPromptField } from "./chat-settings-sidebar";
import { requestMessageReveal } from "./message-reveal";
import { ChatMapDialog } from "./modules/graph/chat-map-dialog";
import { useChatMapOpen } from "./modules/graph/chat-map-store";
import { useModelPickerOpen } from "./model-picker/model-picker-store";
import {
  useChatModelSelection,
  type ChatModelSelection,
} from "./model-picker/use-chat-model-selection";
import { PinnedSidebar } from "./pinned-sidebar";
import { ToolsSidebar } from "./tools-sidebar";

/**
 * What belongs to the focused chat but not to its page: the right sidebar (This chat, Pinned,
 * Files, Chat settings, Tools and MCP or Workflows) and the status bar. Rendered by the chat pane
 * so it reads that pane's chat, and portalled into the window's slots.
 */
export function ThisChatSlots({
  onAddFile,
}: {
  /** Puts a file from the chat on the message being written. */
  onAddFile: (file: ChatAttachment) => void;
}) {
  const rightPanel = useShellPreferences((s) => s.rightPanel);
  return (
    <>
      <ShellPortal name="right-sidebar">
        {rightPanel === "chat-settings" ? (
          <ChatSettingsSidebar />
        ) : rightPanel === "pinned" ? (
          <PinnedSidebar />
        ) : rightPanel === "files" ? (
          <FilesSidebar onAddFile={onAddFile} />
        ) : rightPanel === "tools" ? (
          <ToolsSidebar />
        ) : rightPanel === "workflows" ? (
          <WorkflowsSidebar />
        ) : (
          <ThisChatSidebar />
        )}
      </ShellPortal>
      <ShellPortal name="status-bar">
        <ChatStatus />
      </ShellPortal>
      <ChatMapDialog />
    </>
  );
}

function ThisChatSidebar() {
  const chatId = useChatId();
  const selection = useChatModelSelection();
  return (
    <Panel>
      <PanelHeader title="This chat" />
      <PanelScroll>
        <Stack gap="section">
          <Stack gap="group" className="px-1.5">
            <ModelField selection={selection} pickerId={chatId} />
            <ThinkingField selection={selection} />
          </Stack>
          <ThisChatWorkflowField />
          <ToolsSection />
          <ChatSystemPromptField />
          <MessagesList />
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

// Opens the full model picker, the same one the composer opens.
export function ModelField({
  selection: { model },
  pickerId,
}: {
  selection: ChatModelSelection;
  pickerId: string;
}) {
  return (
    <SelectButton
      aria-label="Model"
      onClick={() => useModelPickerOpen.getState().setOpenChatId(pickerId)}
    >
      {model ? getModelName(model) : "Choose a model"}
    </SelectButton>
  );
}

// Always under the model, without a label: the value says what it is.
export function ThinkingField({ selection }: { selection: ChatModelSelection }) {
  const offered = selection.model?.reasoningEfforts ?? [];

  // No level stored means the model's own default, which is a choice too.
  return (
    <Select
      value={offered.length > 0 ? (selection.effort ?? "default") : null}
      onValueChange={(value) =>
        selection.setEffort(value === "default" ? null : (value as ReasoningEffort))
      }
      disabled={offered.length === 0}
    >
      <SelectTrigger aria-label="Thinking" placeholder="No thinking" />
      <SelectContent>
        <SelectItem value="default">Default</SelectItem>
        {offered.map((effort) => (
          <SelectItem key={effort} value={effort}>
            {REASONING_EFFORT_LABELS[effort]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Ways to look at the whole chat. For now the map, a large dialog over the window (⇧⌘G).
function ToolsSection() {
  const chatId = useChatId();
  return (
    <div>
      <PanelLabel>Tools</PanelLabel>
      <PanelSection>
        <Button
          variant="secondary"
          icon={MapIcon}
          className="w-full"
          onClick={() => useChatMapOpen.getState().setOpenChatId(chatId)}
        >
          Open map
        </Button>
      </PanelSection>
    </div>
  );
}

// Every message on the branch: yours with a person, replies with a leaf. A click brings the
// message onto the page and lights it for a moment; "Back to where you are" returns.
function MessagesList() {
  const chatId = useChatId();
  const messages = useChatMessages();
  const isHistoryLoading = useChatIsHistoryLoading();
  const historyError = useChatHistoryError();
  const [returnTo, setReturnTo] = React.useState<(() => void) | null>(null);
  const entries = messages
    .map((message) => ({ message, text: messageText(message) }))
    .filter((entry) => entry.text.length > 0);

  return (
    <div>
      <PanelLabel>Messages</PanelLabel>
      {entries.length === 0 && !isHistoryLoading && !historyError ? (
        <Empty icons={[UserIcon, LeafIcon]} title="No messages yet">
          Each message is listed here. Click one to jump to it.
        </Empty>
      ) : null}
      {entries.map(({ message, text }) => {
        const yours = message.role === "user";
        return (
          <Row
            key={message.id}
            multiline
            render={
              <button
                type="button"
                onClick={() =>
                  requestMessageReveal({
                    chatId,
                    messageId: message.id,
                    onShown: (goBack) => setReturnTo((current) => current ?? goBack),
                  })
                }
              />
            }
          >
            <RowIcon icon={yours ? UserIcon : LeafIcon} />
            <RowLabel lines={yours ? 3 : 2} className={yours ? undefined : "text-hk-muted"}>
              {text}
            </RowLabel>
          </Row>
        );
      })}
      {returnTo ? (
        <PanelSection className="sticky bottom-0 pt-1.5">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              returnTo();
              setReturnTo(null);
            }}
          >
            Back to where you are
          </Button>
        </PanelSection>
      ) : null}
    </div>
  );
}

// Prepaid credit left with the provider; nothing for those that don't report it.
function ProviderCredit({ providerId }: { providerId: string }) {
  const { data: balance } = useQuery(providerBalanceQueryOptions(providerId));
  return balance ? <span className="shrink-0 tabular-nums">{formatBalance(balance)}</span> : null;
}

function messageText(message: UIMessage): string {
  return (
    message.parts
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim() || getAttachmentNames(message)
  );
}

// The status bar: which provider answers, what credit is left there, and how full the context is.
function ChatStatus() {
  const chatId = useChatId();
  const selection = useChatModelSelection();
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const { latest } = useChatContextUsage();
  const model = selection.model;
  const provider = providers.find((candidate) => candidate.id === model?.providerId);
  const used = latest.status === "measured" ? latest.usage.used : null;
  const max = model?.contextLength ?? null;
  const percent = used !== null && max ? Math.min(100, Math.round((used / max) * 100)) : null;

  return (
    <>
      {provider ? (
        <Button
          variant="quiet"
          size="xs"
          className="min-w-0"
          onClick={() => useModelPickerOpen.getState().setOpenChatId(chatId)}
        >
          <span className="truncate">{provider.displayName}</span>
          <ProviderCredit providerId={provider.id} />
        </Button>
      ) : null}
      {percent !== null ? (
        <Popover>
          <PopoverTrigger render={<Button variant="quiet" size="xs" />}>
            {percent}%
            <Meter value={percent} warnAt={90} aria-label="Context used" />
          </PopoverTrigger>
          <PopoverContent side="top" align="end">
            <PopoverBody>
              {used?.toLocaleString()} of {max?.toLocaleString()} tokens
              {model ? ` in ${getModelName(model)}` : ""}
            </PopoverBody>
          </PopoverContent>
        </Popover>
      ) : null}
    </>
  );
}
