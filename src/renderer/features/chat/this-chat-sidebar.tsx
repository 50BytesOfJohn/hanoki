import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { LeafIcon, PinIcon, SlidersHorizontalIcon, UserIcon } from "@hugeicons/core-free-icons";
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
import {
  Select,
  SelectButton,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import { Textarea } from "@hanoki/ui/components/textarea";
import {
  useChatContextUsage,
  useChatId,
  useChatMessages,
  useChatSwitchBranch,
} from "@/features/chat/chat-context";
import { useOpenChatView } from "@/features/chat/use-chat-view";
import { useUpdateChatSettings } from "@/mutations/chats";
import { getChatQueryOptions, getPinnedBranchesQueryOptions } from "@/queries/chats";
import { listProvidersQueryOptions } from "@/queries/providers";
import { REASONING_EFFORT_LABELS, type ReasoningEffort } from "@shared/models/reasoning";
import { ShellPortal } from "../shell/shell-slots";
import { getModelLabel } from "./model-picker/model-picker-data";
import { useModelPickerOpen } from "./model-picker/model-picker-store";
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
  const openChatView = useOpenChatView();
  return (
    <Panel>
      <PanelHeader title="This chat">
        <Button
          icon={SlidersHorizontalIcon}
          label="Chat settings"
          onClick={() => openChatView("/chat/settings")}
        />
      </PanelHeader>
      <PanelScroll>
        <Stack gap="section">
          <Stack gap="group" className="px-1.5">
            <ModelField />
            <ThinkingField />
          </Stack>
          <SystemPromptField />
          <PinnedList />
          <MessagesList />
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

// Opens the full model picker, the same one the composer opens.
function ModelField() {
  const chatId = useChatId();
  const { model } = useChatModelSelection();
  return (
    <SelectButton
      aria-label="Model"
      onClick={() => useModelPickerOpen.getState().setOpenChatId(chatId)}
    >
      {model ? getModelLabel(model) : "Choose a model"}
    </SelectButton>
  );
}

// Always under the model, without a label: the value says what it is.
function ThinkingField() {
  const selection = useChatModelSelection();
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
          onKeyDown={(event) => {
            if (event.key !== "Escape" || draft === null) return;
            event.preventDefault();
            setDraft(null);
          }}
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

// Messages pinned on this chat, on any branch. A click switches to its branch and brings it in.
function PinnedList() {
  const chatId = useChatId();
  const switchBranch = useChatSwitchBranch();
  const { data: pinned = [] } = useQuery({
    ...getPinnedBranchesQueryOptions(),
    select: (all) => all.filter((summary) => summary.chatId === chatId),
  });
  if (pinned.length === 0) return null;

  return (
    <div>
      <PanelLabel>Pinned</PanelLabel>
      {pinned.map((summary) => (
        <Row
          key={summary.messageId}
          render={
            <button
              type="button"
              onClick={() => {
                void switchBranch(summary.messageId).then(() =>
                  requestAnimationFrame(() => jumpToMessage(summary.messageId)),
                );
              }}
            />
          }
        >
          <RowIcon icon={PinIcon} className="text-hk-accent" />
          <RowLabel>{summary.textPreview.trim() || "Pinned message"}</RowLabel>
        </Row>
      ))}
    </div>
  );
}

// Every message on the branch: yours with a person, replies with a leaf. A click brings the
// message onto the page and lights it for a moment; "Back to where you are" returns.
function MessagesList() {
  const messages = useChatMessages();
  const [returnTo, setReturnTo] = React.useState<(() => void) | null>(null);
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
            render={
              <button
                type="button"
                onClick={() => {
                  const back = jumpToMessage(message.id);
                  setReturnTo((current) => current ?? (back ? () => back : null));
                }}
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

function messageText(message: UIMessage): string {
  return message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Brings a message into view and lights it; returns a way back to where the reader was. */
function jumpToMessage(messageId: string): (() => void) | null {
  const target = document.querySelector<HTMLElement>(
    `[data-chat-message-id="${CSS.escape(messageId)}"]`,
  );
  if (!target) return null;
  const scroller = scrollParent(target);
  const top = scroller?.scrollTop ?? 0;
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.animate(
    [{ backgroundColor: "var(--hk-accent-soft)" }, { backgroundColor: "transparent" }],
    { duration: 1400, easing: "ease-out" },
  );
  return scroller ? () => scroller.scrollTo({ top, behavior: "smooth" }) : null;
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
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
          <PopoverTrigger render={<Button variant="ghost" size="s" />}>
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
