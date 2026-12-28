import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import type { ProviderModelInfo, SumiModelReference, SumiSettingsUpdateInput } from "@shared/ipc";
import {
  DEFAULT_TRANSLATION_PROMPT,
  TRANSLATION_LANGUAGES,
  TRANSLATION_PROMPT_MAX_CHARS,
  getTranslationLanguage,
  normalizeTranslationPrompt,
  translationPromptNamesLanguage,
} from "@shared/sumi/translation";
import {
  REASONING_EFFORT_LABELS,
  clampReasoningEffort,
  type ReasoningEffort,
} from "@shared/models/reasoning";

import { Button } from "@hanoki/ui/components/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hanoki/ui/components/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@hanoki/ui/components/popover";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
} from "@hanoki/ui/components/settings";
import { Switch } from "@hanoki/ui/components/switch";
import { Textarea } from "@hanoki/ui/components/textarea";
import { ModelPickerCommand } from "@/features/chat/model-picker/model-picker-command";
import type { ChatModelSelection } from "@/features/chat/model-picker/use-chat-model-selection";
import { useModelName } from "@/hooks/use-model-name";
import { getProviderIconById } from "@/lib/provider-icons";
import { useUpdateSumiSettings } from "@/mutations/settings";
import { listModelsQueryOptions } from "@/queries/models";
import { listProvidersQueryOptions } from "@/queries/providers";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { OptionSelect } from "./option-select";
import { useSettingsNavigation } from "./settings-address";

type Feature = "promptActions" | "titleGeneration" | "translation";

/** Choosing a model turns its helper on; changing only the thinking leaves the switch alone. */
interface ModelRowUpdate {
  enabled?: true;
  model: SumiModelReference;
}

export function SumiSection() {
  const { data: settings, isPending: isLoading } = useQuery(sumiSettingsQueryOptions);
  const updateSettings = useUpdateSumiSettings();
  const [error, setError] = React.useState<string | null>(null);
  const { promptActions, titleGeneration, translation } = settings ?? {};
  const isPending = isLoading || updateSettings.isPending;

  function update(input: SumiSettingsUpdateInput) {
    setError(null);
    updateSettings.mutate(input, {
      onError: (cause) => setError(cause instanceof Error ? cause.message : "That didn't save."),
    });
  }

  const updateFeature = (feature: Feature) => (input: ModelRowUpdate) =>
    update({ [feature]: input });

  return (
    <>
      <SettingsHeader
        title="Sumi"
        description="Small helpers woven through Hanoki: better wording, names for chats, translation."
      />

      <SettingsGroup title="Your wording">
        <SettingsRow
          title="Improve my wording"
          description="Shorten prompts in the composer, and fix grammar from the menu of any text field."
          keywords="prompt actions grammar shorten"
          inline
          control={
            <Switch
              aria-label="Improve my wording"
              checked={promptActions?.enabled ?? false}
              disabled={isPending || !promptActions?.model}
              onCheckedChange={(enabled) => update({ promptActions: { enabled } })}
            />
          }
        />
        <ModelRow
          label="Model for wording"
          reference={promptActions?.model ?? null}
          disabled={isPending}
          onUpdate={updateFeature("promptActions")}
        />
      </SettingsGroup>

      <SettingsGroup title="Titles">
        <SettingsRow
          title="Name chats and notes"
          description="Sumi suggests a short title for a chat or a note."
          keywords="title generation"
          inline
          control={
            <Switch
              aria-label="Name chats and notes"
              checked={titleGeneration?.enabled ?? false}
              disabled={isPending || !titleGeneration?.model}
              onCheckedChange={(enabled) => update({ titleGeneration: { enabled } })}
            />
          }
        />
        <SettingsRow
          title="Name them as you start"
          description="Replaces the default title after the first message. A title you changed is left alone."
          keywords="automatic titles"
          inline
          control={
            <Switch
              aria-label="Name them as you start"
              checked={titleGeneration?.autoGenerate ?? false}
              disabled={isPending || !titleGeneration?.enabled}
              onCheckedChange={(autoGenerate) => update({ titleGeneration: { autoGenerate } })}
            />
          }
        />
        <ModelRow
          label="Model for titles"
          reference={titleGeneration?.model ?? null}
          disabled={isPending}
          onUpdate={updateFeature("titleGeneration")}
        />
      </SettingsGroup>

      <SettingsGroup title="Translation">
        <SettingsRow
          title="Translate messages"
          description="From the button under a message or its menu. The model always gets the original text."
          keywords="translation language"
          inline
          control={
            <Switch
              aria-label="Translate messages"
              checked={translation?.enabled ?? false}
              disabled={isPending || !translation?.model}
              onCheckedChange={(enabled) => update({ translation: { enabled } })}
            />
          }
        />
        <ModelRow
          label="Model for translation"
          reference={translation?.model ?? null}
          disabled={isPending}
          onUpdate={updateFeature("translation")}
        />
        <LanguagesRow
          languages={translation?.languages ?? []}
          disabled={isPending}
          onChange={(languages) => update({ translation: { languages } })}
        />
        <TranslationPromptRow
          saved={translation?.prompt ?? ""}
          disabled={isLoading}
          onSave={(prompt) => updateSettings.mutateAsync({ translation: { prompt } })}
        />
      </SettingsGroup>

      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </>
  );
}

/** The model a helper uses, chosen with the same picker as the composer, and how much it thinks. */
function ModelRow({
  label,
  reference,
  disabled,
  onUpdate,
}: {
  label: string;
  reference: SumiModelReference | null;
  disabled: boolean;
  onUpdate: (input: ModelRowUpdate) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { go } = useSettingsNavigation();
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const { data: models = [] } = useQuery(listModelsQueryOptions);
  const provider = providers.find((candidate) => candidate.id === reference?.providerId) ?? null;
  const ProviderIcon = provider ? getProviderIconById(provider.catalogId) : null;
  const modelName = useModelName(
    reference && `${reference.providerId}:${reference.providerModelId}`,
  );

  const model =
    models.find(
      (candidate) =>
        candidate.providerId === reference?.providerId &&
        candidate.providerModelId === reference?.providerModelId,
    ) ?? null;
  const offered = model?.reasoningEfforts ?? [];
  const saved = reference?.reasoningEffort ?? null;
  const effort = saved && offered.includes(saved) ? saved : null;

  // Not the effort last used with the model in a chat: a helper usually needs less.
  // Another model starts with the level closest to this helper's own.
  const getEffortFor = (candidate: ProviderModelInfo) =>
    candidate.id === model?.id
      ? effort
      : effort && clampReasoningEffort(effort, candidate.reasoningEfforts ?? []);
  const selectModel = (
    picked: ProviderModelInfo,
    reasoningEffort: ReasoningEffort | null = getEffortFor(picked),
  ) =>
    onUpdate({
      enabled: true,
      model: {
        providerId: picked.providerId,
        providerModelId: picked.providerModelId,
        reasoningEffort,
      },
    });
  const setEffort = (reasoningEffort: ReasoningEffort | null) => {
    if (reference) onUpdate({ model: { ...reference, reasoningEffort } });
  };
  const selection: ChatModelSelection = { model, effort, getEffortFor, selectModel, setEffort };

  const modelRow = (
    <SettingsRow
      title={label}
      keywords="model"
      description={
        reference ? (
          <span className="flex min-w-0 items-center gap-1.5">
            {ProviderIcon ? <ProviderIcon className="size-3.5 shrink-0" /> : null}
            <span className="truncate">
              {provider?.displayName ?? "A provider"}
              {modelName ? ` · ${modelName}` : ""}
            </span>
          </span>
        ) : (
          "Choose a model to turn this on."
        )
      }
      control={
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<Button disabled={disabled} />}>
            {reference ? "Change…" : "Choose a model…"}
          </PopoverTrigger>
          <PopoverContent frame initialFocus="[data-picker-search]" side="bottom" align="end">
            <ModelPickerCommand
              selection={selection}
              onDone={() => setOpen(false)}
              onOpenLibrary={() => {
                setOpen(false);
                go(reference ? `providers/${reference.providerId}` : "providers/new");
              }}
            />
          </PopoverContent>
        </Popover>
      }
    />
  );

  return (
    <>
      {modelRow}
      {offered.length > 0 ? (
        <SettingsRow
          title="Thinking"
          description="How much the model thinks first. Less is faster and costs less."
          keywords="effort reasoning"
          control={
            <OptionSelect
              label={`Thinking, ${label.toLowerCase()}`}
              value={effort ?? "default"}
              options={[
                { id: "default", label: "Default" },
                ...offered.map((id) => ({ id, label: REASONING_EFFORT_LABELS[id] })),
              ]}
              disabled={disabled}
              onChange={(next) => setEffort(next === "default" ? null : next)}
            />
          }
        />
      ) : null}
    </>
  );
}

function LanguagesRow({
  languages,
  disabled,
  onChange,
}: {
  languages: string[];
  disabled: boolean;
  onChange: (languages: string[]) => void;
}) {
  const selected = languages.flatMap((code) => getTranslationLanguage(code) ?? []);
  const available = TRANSLATION_LANGUAGES.filter((language) => !languages.includes(language.code));

  return (
    <SettingsRow
      title="Your languages"
      description={
        selected.length > 0
          ? "Shown in the translate menus, in this order."
          : "None yet. Add the ones you read in."
      }
      keywords="translation language"
      control={
        <Menu>
          <MenuTrigger
            render={
              <Button icon={Add01Icon} disabled={disabled || available.length === 0}>
                Add a language
              </Button>
            }
          />
          <MenuContent align="end" className="max-h-80">
            {available.map((language) => (
              <MenuItem
                key={language.code}
                value={language.code}
                description={
                  language.nativeName !== language.name ? language.nativeName : undefined
                }
                onSelect={() => onChange([...languages, language.code])}
              >
                {language.name}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      }
    >
      {selected.length > 0 ? (
        <ul className="flex flex-wrap gap-1" aria-label="Your languages">
          {selected.map((language) => (
            <li key={language.code}>
              <Button
                size="s"
                iconEnd={Cancel01Icon}
                aria-label={`Remove ${language.name}`}
                disabled={disabled}
                onClick={() => onChange(languages.filter((code) => code !== language.code))}
              >
                {language.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </SettingsRow>
  );
}

/** Saved when the field lets go of focus; Esc undoes. Emptying it brings the default back. */
function TranslationPromptRow({
  saved,
  disabled,
  onSave,
}: {
  /** Empty means the default. */
  saved: string;
  disabled: boolean;
  onSave: (prompt: string) => Promise<unknown>;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const value = draft ?? (saved || DEFAULT_TRANSLATION_PROMPT);
  const isCustom = normalizeTranslationPrompt(value) !== "";

  async function save(text: string) {
    setError(null);
    try {
      const prompt = normalizeTranslationPrompt(text);
      if (prompt !== saved) await onSave(prompt);
      // Keep anything typed while this was saving.
      setDraft((current) => (current === text ? null : current));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The prompt didn't save.");
    }
  }

  function restoreDefault() {
    setDraft(DEFAULT_TRANSLATION_PROMPT);
    void save(DEFAULT_TRANSLATION_PROMPT);
  }

  return (
    <SettingsRow
      title="System prompt"
      htmlFor="translation-prompt"
      description="How Sumi should translate. {{language}} becomes the language you pick."
      keywords="translation instructions"
      control={
        isCustom ? (
          <Button disabled={disabled} onClick={restoreDefault}>
            Use the default
          </Button>
        ) : null
      }
    >
      <Textarea
        id="translation-prompt"
        value={value}
        disabled={disabled}
        maxLength={TRANSLATION_PROMPT_MAX_CHARS}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || draft === null) return;
          event.preventDefault();
          event.stopPropagation();
          setDraft(null);
          setError(null);
        }}
        onBlur={() => {
          if (draft !== null) void save(draft);
        }}
      />
      {isCustom && !translationPromptNamesLanguage(value) ? (
        <SettingsMessage>
          {"Without {{language}}, Sumi adds the language you pick at the end."}
        </SettingsMessage>
      ) : null}
      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </SettingsRow>
  );
}
