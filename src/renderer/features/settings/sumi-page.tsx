import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AiContentGenerator01Icon,
  AiEditingIcon,
  Cancel01Icon,
  TranslateIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SumiModelReference, SumiSettingsUpdateInput } from "@shared/ipc";
import { TRANSLATION_LANGUAGES, getTranslationLanguage } from "@shared/sumi/translation";

import { ModelPickerDialog, type ModelPickerValue } from "@/components/model-picker-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { getProviderIconById } from "@/lib/provider-icons";
import { useUpdateSumiSettings } from "@/mutations/settings";
import { listProviderModelsQueryOptions, listProvidersQueryOptions } from "@/queries/providers";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import {
  SettingsError,
  SettingsPageHeader,
  SettingsPageShell,
  SettingsRow,
  SettingsSection,
} from "./settings-ui";

type ModelPickerTarget = keyof Pick<
  SumiSettingsUpdateInput,
  "promptActions" | "titleGeneration" | "translation"
>;

export function SumiPage() {
  const { data: settings, isPending: areSettingsPending } = useQuery(sumiSettingsQueryOptions);
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const updateSettings = useUpdateSumiSettings();
  const [pickerTarget, setPickerTarget] = React.useState<ModelPickerTarget | null>(null);
  const [updateError, setUpdateError] = React.useState<string | null>(null);
  const promptActions = settings?.promptActions;
  const titleGeneration = settings?.titleGeneration;
  const translation = settings?.translation;
  const isPending = areSettingsPending || updateSettings.isPending;

  function updateSumiSettings(input: SumiSettingsUpdateInput) {
    setUpdateError(null);
    updateSettings.mutate(input, {
      onError: (error) => {
        setUpdateError(error instanceof Error ? error.message : "Failed to update Sumi settings.");
      },
    });
  }

  const pickerValue =
    pickerTarget === "promptActions"
      ? (promptActions?.model ?? null)
      : pickerTarget === "titleGeneration"
        ? (titleGeneration?.model ?? null)
        : pickerTarget === "translation"
          ? (translation?.model ?? null)
          : null;

  return (
    <SettingsPageShell>
      <SettingsPageHeader
        title="Sumi"
        description="Small AI-assisted actions, woven through Hanoki."
      />

      <SettingsSection
        title="Prompt actions"
        description="One-tap helpers for the chat composer and any text you edit."
      >
        <SettingsRow
          icon={<HugeiconsIcon icon={AiEditingIcon} className="size-4" />}
          title="Sumi prompt actions"
          description="Shorten prompts in the composer, and fix grammar from the menu of any text field."
          control={
            <Switch
              aria-label="Enable Sumi prompt actions"
              checked={promptActions?.enabled ?? false}
              disabled={isPending || !promptActions?.model}
              onCheckedChange={(enabled) => updateSumiSettings({ promptActions: { enabled } })}
            />
          }
        />
        <ModelSettingsRow
          modelReference={promptActions?.model ?? null}
          providers={providers}
          isPending={isPending}
          onChoose={() => setPickerTarget("promptActions")}
        />
      </SettingsSection>

      <SettingsSection
        title="Titles"
        description="Generate concise names for chats and notes with a dedicated Sumi model."
      >
        <SettingsRow
          icon={<HugeiconsIcon icon={AiContentGenerator01Icon} className="size-4" />}
          title="Title generation"
          description="Generate titles for chats and notes."
          control={
            <Switch
              aria-label="Enable Sumi title generation"
              checked={titleGeneration?.enabled ?? false}
              disabled={isPending || !titleGeneration?.model}
              onCheckedChange={(enabled) => updateSumiSettings({ titleGeneration: { enabled } })}
            />
          }
        />
        <SettingsRow
          title="Automatic titles"
          description="Replace a default chat or note title after the first content. A renamed title is left alone."
          control={
            <Switch
              aria-label="Automatically generate titles for new chats and notes"
              checked={titleGeneration?.autoGenerate ?? false}
              disabled={isPending || !titleGeneration?.enabled}
              onCheckedChange={(autoGenerate) =>
                updateSumiSettings({ titleGeneration: { autoGenerate } })
              }
            />
          }
        />
        <ModelSettingsRow
          modelReference={titleGeneration?.model ?? null}
          providers={providers}
          isPending={isPending}
          onChoose={() => setPickerTarget("titleGeneration")}
        />
      </SettingsSection>

      <SettingsSection
        title="Translation"
        description="Read any message in another language. The model always gets the original text."
      >
        <SettingsRow
          icon={<HugeiconsIcon icon={TranslateIcon} className="size-4" />}
          title="Message translation"
          description="Translate messages from the button under a message or its menu."
          control={
            <Switch
              aria-label="Enable Sumi translation"
              checked={translation?.enabled ?? false}
              disabled={isPending || !translation?.model}
              onCheckedChange={(enabled) => updateSumiSettings({ translation: { enabled } })}
            />
          }
        />
        <ModelSettingsRow
          modelReference={translation?.model ?? null}
          providers={providers}
          isPending={isPending}
          onChoose={() => setPickerTarget("translation")}
        />
        <TranslationLanguagesRow
          languages={translation?.languages ?? []}
          isPending={isPending}
          onChange={(languages) => updateSumiSettings({ translation: { languages } })}
        />
      </SettingsSection>

      <SettingsError>{updateError}</SettingsError>

      <ModelPickerDialog
        open={pickerTarget !== null}
        value={pickerValue}
        includeDisabledModels
        onOpenChange={(open) => {
          if (!open) {
            setPickerTarget(null);
          }
        }}
        onConfirm={(model: ModelPickerValue) => {
          if (!pickerTarget) {
            return;
          }

          updateSumiSettings({
            [pickerTarget]: {
              enabled: true,
              model,
            },
          });
        }}
      />
    </SettingsPageShell>
  );
}

function ModelSettingsRow({
  modelReference,
  providers,
  isPending,
  onChoose,
}: {
  modelReference: SumiModelReference | null;
  providers: Awaited<ReturnType<typeof window.electronAPI.listProviders>>;
  isPending: boolean;
  onChoose: () => void;
}) {
  const selectedProvider =
    providers.find((provider) => provider.id === modelReference?.providerId) ?? null;
  const selectedModelsQuery = useQuery({
    ...listProviderModelsQueryOptions(modelReference?.providerId ?? ""),
    enabled: modelReference !== null,
  });
  const selectedModel =
    selectedModelsQuery.data?.find(
      (model) => model.providerModelId === modelReference?.providerModelId,
    ) ?? null;
  const ProviderIcon = selectedProvider ? getProviderIconById(selectedProvider.catalogId) : null;
  const modelName =
    selectedModel?.displayName?.trim() ||
    selectedModel?.providerModelId ||
    modelReference?.providerModelId ||
    null;

  return (
    <SettingsRow
      title="Model"
      description={
        modelReference ? (
          <span className="flex items-center gap-1.5">
            {ProviderIcon ? <ProviderIcon className="size-3.5 shrink-0" /> : null}
            <span className="truncate">
              {selectedProvider?.displayName ?? "Configured provider"}
              {modelName ? ` · ${modelName}` : ""}
            </span>
          </span>
        ) : (
          "Pick a configured model to enable this feature."
        )
      }
      control={
        <Button variant="secondary" disabled={isPending} onClick={onChoose}>
          {modelReference ? "Change" : "Choose model"}
        </Button>
      }
    />
  );
}

function TranslationLanguagesRow({
  languages,
  isPending,
  onChange,
}: {
  languages: string[];
  isPending: boolean;
  onChange: (languages: string[]) => void;
}) {
  const selected = languages.flatMap((code) => getTranslationLanguage(code) ?? []);
  const available = TRANSLATION_LANGUAGES.filter((language) => !languages.includes(language.code));

  return (
    <SettingsRow
      title="Languages"
      description="Shown in the translate menus, in this order."
      control={
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="secondary" disabled={isPending || available.length === 0} />}
          >
            Add language
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-80 w-60" aria-label="Add a language">
            {available.map((language) => (
              <DropdownMenuItem
                key={language.code}
                onClick={() => onChange([...languages, language.code])}
              >
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate">{language.name}</span>
                  {language.nativeName !== language.name ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {language.nativeName}
                    </span>
                  ) : null}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      {selected.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Translation languages">
          {selected.map((language) => (
            <li
              key={language.code}
              className="flex items-center gap-1 rounded-md border border-border bg-surface-secondary py-0.5 ps-2 pe-0.5 text-xs text-foreground"
            >
              {language.name}
              <button
                type="button"
                className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-50"
                aria-label={`Remove ${language.name}`}
                disabled={isPending}
                onClick={() => onChange(languages.filter((code) => code !== language.code))}
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">No languages yet. Add the ones you read in.</p>
      )}
    </SettingsRow>
  );
}
