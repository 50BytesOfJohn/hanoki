import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@hanoki/ui/components/button";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@hanoki/ui/components/select";
import { Spinner } from "@hanoki/ui/components/spinner";
import { Stack } from "@hanoki/ui/components/stack";
import { Textarea } from "@hanoki/ui/components/textarea";
import { chatsApi } from "@/api/chats";
import { useChatId } from "@/features/chat/chat-context";
import { useUpdateChatSettings } from "@/mutations/chats";
import { getChatQueryOptions } from "@/queries/chats";
import {
  CHAT_EXPORT_FORMATS,
  DEFAULT_CHAT_EXPORT_FORMAT,
  isChatExportFormat,
} from "@shared/chat/chat-export";
import {
  useChatModelSelection,
  type ChatModelSelection,
} from "./model-picker/use-chat-model-selection";

/**
 * Chat settings: the right sidebar's second panel, behind the sliders button in the rail. How the
 * chat in front answers (system prompt, temperature) and saving it elsewhere.
 */
export function ChatSettingsSidebar() {
  return (
    <Panel>
      <PanelHeader title="Chat settings" />
      <PanelScroll>
        <Stack gap="section">
          <ChatSystemPromptField />
          <ChatTemperatureField />
          <ExportField />
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

// Shown in This chat too, so the prompt in use is always in sight.
export function ChatSystemPromptField() {
  const chatId = useChatId();
  const { data: saved = "" } = useQuery({
    ...getChatQueryOptions(chatId),
    select: (chat) => chat.data.settings.systemPrompt ?? "",
  });
  const updateChatSettings = useUpdateChatSettings();
  return (
    <SystemPromptField
      saved={saved}
      onSave={(systemPrompt) =>
        updateChatSettings.mutateAsync({ id: chatId, input: { systemPrompt } })
      }
    />
  );
}

// Saved when the field lets go of focus; Esc undoes. An empty field means no system prompt.
export function SystemPromptField({
  saved,
  onSave,
}: {
  saved: string;
  onSave: (value: string | null) => unknown;
}) {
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
            void Promise.resolve(onSave(draft.trim().length === 0 ? null : draft)).finally(() =>
              setDraft(null),
            );
          }}
        />
      </PanelSection>
    </div>
  );
}

const DEFAULT = "default";

function ChatTemperatureField() {
  const chatId = useChatId();
  const { model } = useChatModelSelection();
  const { data: saved } = useQuery({
    ...getChatQueryOptions(chatId),
    select: (chat) => chat.data.settings.modelConfig?.temperature,
  });
  const updateChatSettings = useUpdateChatSettings();
  return (
    <TemperatureField
      model={model}
      saved={saved}
      onChange={(temperature) =>
        updateChatSettings.mutate({ id: chatId, input: { modelConfig: { temperature } } })
      }
    />
  );
}

// Default leaves it to the provider. A model that sets its own temperature keeps the field, so a
// saved value can still be cleared.
export function TemperatureField({
  model,
  saved,
  onChange,
}: {
  model: ChatModelSelection["model"];
  saved: number | undefined;
  onChange: (temperature: number | null) => void;
}) {
  const supported = model?.temperatureMax !== null;
  const max = model?.temperatureMax ?? 1;
  const options = temperatureOptions(supported ? max : null, saved);

  return (
    <div>
      <PanelLabel>Temperature</PanelLabel>
      <PanelSection>
        <Select
          value={saved === undefined ? DEFAULT : String(saved)}
          onValueChange={(value) => onChange(value === DEFAULT ? null : Number(value))}
          disabled={!supported && saved === undefined}
        >
          <SelectTrigger aria-label="Temperature" />
          <SelectContent>
            <SelectItem value={DEFAULT}>Default</SelectItem>
            {options.map((value) => (
              <SelectItem key={value} value={String(value)}>
                {formatTemperature(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PanelSection>
      <PanelNote>
        {!supported
          ? "This model sets its own."
          : saved !== undefined && saved > max
            ? `Above this model's limit of ${max}.`
            : "Lower is steadier, higher more varied."}
      </PanelNote>
    </div>
  );
}

/** 0 to `max` in tenths, plus a saved value off that scale so it still shows. */
export function temperatureOptions(max: number | null, saved: number | undefined): number[] {
  const steps =
    max === null ? [] : Array.from({ length: Math.round(max * 10) + 1 }, (_, i) => i / 10);
  if (saved !== undefined && !steps.includes(saved)) steps.push(saved);
  return steps.sort((a, b) => a - b);
}

function formatTemperature(value: number): string {
  const tenths = value * 10;
  return Math.abs(tenths - Math.round(tenths)) < 1e-9 ? value.toFixed(1) : String(value);
}

function ExportField() {
  const chatId = useChatId();
  const [format, setFormat] = React.useState(DEFAULT_CHAT_EXPORT_FORMAT);
  const [state, setState] = React.useState<
    { status: "idle" | "exporting" | "saved" } | { status: "failed"; message: string }
  >({ status: "idle" });

  async function exportChat() {
    setState({ status: "exporting" });
    try {
      const result = await chatsApi.export(chatId, format);
      setState({ status: result.status === "saved" ? "saved" : "idle" });
    } catch (error) {
      setState({
        status: "failed",
        message: error instanceof Error ? error.message : "The chat couldn't be exported.",
      });
    }
  }

  return (
    <div>
      <PanelLabel>Export</PanelLabel>
      <PanelSection>
        <Stack direction="row" gap="group">
          <Select
            value={format}
            onValueChange={(value) => {
              if (isChatExportFormat(value)) setFormat(value);
              setState({ status: "idle" });
            }}
            disabled={state.status === "exporting"}
          >
            <SelectTrigger aria-label="Export format" className="flex-1" />
            <SelectContent>
              {CHAT_EXPORT_FORMATS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button disabled={state.status === "exporting"} onClick={() => void exportChat()}>
            {state.status === "exporting" ? <Spinner /> : null}
            Export…
          </Button>
        </Stack>
      </PanelSection>
      <PanelNote role="status">
        {state.status === "failed"
          ? state.message
          : state.status === "saved"
            ? "Saved."
            : "JSON keeps every branch."}
      </PanelNote>
    </div>
  );
}
