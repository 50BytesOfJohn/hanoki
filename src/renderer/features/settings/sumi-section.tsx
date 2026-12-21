import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import type { ProviderModelInfo, SumiModelReference, SumiSettingsUpdateInput } from "@shared/ipc";
import { TRANSLATION_LANGUAGES, getTranslationLanguage } from "@shared/sumi/translation";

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
import { ModelPickerCommand } from "@/features/chat/model-picker/model-picker-command";
import type { ChatModelSelection } from "@/features/chat/model-picker/use-chat-model-selection";
import { getProviderIconById } from "@/lib/provider-icons";
import { useUpdateSumiSettings } from "@/mutations/settings";
import { listEnabledModelsQueryOptions } from "@/queries/models";
import { listProviderModelsQueryOptions, listProvidersQueryOptions } from "@/queries/providers";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { useSettingsNavigation } from "./settings-address";

type Feature = "promptActions" | "titleGeneration" | "translation";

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

  const chooseModel = (feature: Feature) => (model: SumiModelReference) =>
    update({ [feature]: { enabled: true, model } });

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
          onChoose={chooseModel("promptActions")}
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
          onChoose={chooseModel("titleGeneration")}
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
          onChoose={chooseModel("translation")}
        />
        <LanguagesRow
          languages={translation?.languages ?? []}
          disabled={isPending}
          onChange={(languages) => update({ translation: { languages } })}
        />
      </SettingsGroup>

      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </>
  );
}

/** The model a helper uses, chosen with the same picker as the composer. */
function ModelRow({
  label,
  reference,
  disabled,
  onChoose,
}: {
  label: string;
  reference: SumiModelReference | null;
  disabled: boolean;
  onChoose: (model: SumiModelReference) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { go } = useSettingsNavigation();
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const { data: enabledModels = [] } = useQuery(listEnabledModelsQueryOptions);
  const { data: providerModels } = useQuery({
    ...listProviderModelsQueryOptions(reference?.providerId ?? ""),
    enabled: reference !== null,
  });
  const provider = providers.find((candidate) => candidate.id === reference?.providerId) ?? null;
  const model =
    providerModels?.find((candidate) => candidate.providerModelId === reference?.providerModelId) ??
    null;
  const ProviderIcon = provider ? getProviderIconById(provider.catalogId) : null;
  const modelName =
    model?.displayName?.trim() || model?.providerModelId || reference?.providerModelId || null;

  const selection: ChatModelSelection = {
    model:
      enabledModels.find(
        (candidate) =>
          candidate.providerId === reference?.providerId &&
          candidate.providerModelId === reference?.providerModelId,
      ) ?? null,
    effort: null,
    getEffortFor: () => null,
    selectModel: (picked: ProviderModelInfo) =>
      onChoose({ providerId: picked.providerId, providerModelId: picked.providerModelId }),
    setEffort: () => {},
  };

  return (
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
