import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown01Icon, LeafIcon, UserIcon } from "@hugeicons/core-free-icons";
import type { UIMessage } from "ai";

import { Button } from "@hanoki/ui/components/button";
import { Meter } from "@hanoki/ui/components/meter";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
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
import { Select, SelectContent, SelectItem, SelectTrigger } from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import { Textarea } from "@hanoki/ui/components/textarea";
import { useChatContextUsage, useChatId, useChatMessages } from "@/features/chat/chat-context";
import { useUpdateChatSettings } from "@/mutations/chats";
import { getChatQueryOptions } from "@/queries/chats";
import { listProvidersQueryOptions } from "@/queries/providers";
import { REASONING_EFFORT_LABELS, type ReasoningEffort } from "@shared/models/reasoning";
import { ShellPortal } from "../shell/shell-slots";
import { getModelLabel } from "./model-picker/model-picker-data";
import { useChatModelSelection } from "./model-picker/use-chat-model-selection";

/**
 * What belongs to the focused chat but not to its page: the right sidebar (This chat) and the
 * status bar. Rendered by the chat pane so it reads that pane's chat, and portalled into the
 * window's slots.
 */
export function ThisChatSlots() {
  return (
    <>
      <ShellPortal name="right-sidebar">
        <ThisChatSidebar />
      </ShellPortal>
      <ShellPortal name="status-bar">
        <ChatStatus />
      </ShellPortal>
    </>
  );
}

function ThisChatSidebar() {
  return (
    <Panel>
      <PanelHeader title="This chat" />
      <PanelScroll>
        <Stack gap="section">
          <ThinkingField />
          <SystemPromptField />
          <MessagesList />
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

function ThinkingField() {
  const selection = useChatModelSelection();
  const offered = selection.model?.reasoningEfforts ?? [];
  if (offered.length === 0) return null;

  return (
    <div>
      <PanelLabel>Thinking</PanelLabel>
      <PanelSection>
        <Select
          value={selection.effort}
          onValueChange={(value) => selection.setEffort(value as ReasoningEffort | null)}
        >
          <SelectTrigger aria-label="Thinking" placeholder="No thinking" />
          <SelectContent>
            {offered.map((effort) => (
              <SelectItem key={effort} value={effort}>
                {REASONING_EFFORT_LABELS[effort]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PanelSection>
    </div>
  );
}

// Saved when the field lets go of focus; an empty field falls back to no system prompt.
function SystemPromptField() {
  const chatId = useChatId();
  const { data: saved = "" } = useQuery({
    ...getChatQueryOptions(chatId),
    select: (chat) => chat.data.settings.systemPrompt ?? "",
  });
  const updateChatSettings = useUpdateChatSettings();
  const [draft, setDraft] = React.useState<string | null>(null);

  return (
    <div>
      <PanelLabel>System prompt</PanelLabel>
      <PanelSection>
        <Textarea
          aria-label="System prompt"
          placeholder="How the model should answer in this chat"
          value={draft ?? saved}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (draft === null || draft === saved) return setDraft(null);
            void updateChatSettings
              .mutateAsync({
                id: chatId,
                input: { systemPrompt: draft.trim().length === 0 ? null : draft },
              })
              .finally(() => setDraft(null));
          }}
        />
      </PanelSection>
    </div>
  );
}

// Every message on the branch: yours with a person, replies with a leaf. A click brings the
// message onto the page and lights it for a moment.
function MessagesList() {
  const messages = useChatMessages();
  const entries = messages
    .map((message) => ({ message, text: messageText(message) }))
    .filter((entry) => entry.text.length > 0);

  return (
    <div>
      <PanelLabel>Messages</PanelLabel>
      {entries.length === 0 ? <PanelNote>Nothing yet.</PanelNote> : null}
      {entries.map(({ message, text }) => {
        const yours = message.role === "user";
        return (
          <Row
            key={message.id}
            multiline
            render={<button type="button" onClick={() => jumpToMessage(message.id)} />}
          >
            <RowIcon icon={yours ? UserIcon : LeafIcon} />
            <RowLabel lines={yours ? 3 : 2} className={yours ? undefined : "text-hk-muted"}>
              {text}
            </RowLabel>
          </Row>
        );
      })}
    </div>
  );
}

function messageText(message: UIMessage): string {
  return message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function jumpToMessage(messageId: string) {
  const target = document.querySelector<HTMLElement>(
    `[data-chat-message-id="${CSS.escape(messageId)}"]`,
  );
  if (!target) return;
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.animate(
    [{ backgroundColor: "var(--hk-accent-soft)" }, { backgroundColor: "transparent" }],
    { duration: 1400, easing: "ease-out" },
  );
}

// The status bar: which provider answers, and how full the context is.
function ChatStatus() {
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
      {provider ? <span className="truncate">{provider.displayName}</span> : null}
      {percent !== null ? (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="s" iconEnd={ArrowDown01Icon} />}>
            {percent}% of context
            <Meter value={percent} warnAt={90} aria-label="Context used" />
          </PopoverTrigger>
          <PopoverContent side="top" align="end">
            <PopoverBody>
              {used?.toLocaleString()} of {max?.toLocaleString()} tokens
              {model ? ` in ${getModelLabel(model)}` : ""}
            </PopoverBody>
          </PopoverContent>
        </Popover>
      ) : null}
    </>
  );
}
