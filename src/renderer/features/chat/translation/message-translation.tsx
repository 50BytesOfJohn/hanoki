import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown01Icon, TranslateIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { ModelPickerDialog, type ModelPickerValue } from "@/components/model-picker-dialog";
import { Button } from "@/components/ui/button";
import {
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@hanoki/ui/components/menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import { Spinner } from "@/components/ui/spinner";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { selectAiServerPort, useSystemStore } from "@/stores/system-store";
import { formatProviderModelId } from "@shared/models/model-name";
import type { HanokiUiMessage, MessageTranslation } from "@shared/chat/message-metadata";
import {
  getTranslationLanguage,
  hashTranslationSource,
  type TranslationLanguage,
} from "@shared/sumi/translation";
import { getCurrentTranslations, getMessageTranslationSource } from "./translation-source";
import { startTranslation, useTranslationStore, type TranslationJob } from "./translation-store";
import { useSettingsNavigation } from "@/features/settings/settings-address";

const ORIGINAL = "original";

export interface MessageTranslationController {
  /** False while the message streams or has no text to translate. */
  canTranslate: boolean;
  /** Languages offered in the menus: the configured ones, then any others already translated. */
  languages: TranslationLanguage[];
  /** Translations made from the current text, by language code. */
  translations: Record<string, MessageTranslation>;
  /** The language shown, or null for the original. */
  view: string | null;
  job: TranslationJob | null;
  /** What to show instead of the original, or null to show the original. */
  displayText: string | null;
  isStreaming: boolean;
  hasDefaultModel: boolean;
  /** Shows a language: a saved translation at once, otherwise translates first. */
  show: (language: string | null) => void;
  /** Translates again, with the default model or the one given. */
  translate: (language: string, model?: ModelPickerValue) => void;
  /** Opens the model picker, then translates with the picked model this once. */
  translateWithModel: (language: string) => void;
  stop: () => void;
  dismissError: () => void;
  openSettings: () => void;
  pickerLanguage: string | null;
  closePicker: () => void;
}

export function useMessageTranslation(
  chatId: string,
  message: HanokiUiMessage,
  isAnimating: boolean,
): MessageTranslationController {
  const queryClient = useQueryClient();
  const { open: openSettings } = useSettingsNavigation();
  const port = useSystemStore(selectAiServerPort);
  const { data: settings } = useQuery(sumiSettingsQueryOptions);
  const settingsLanguages = settings?.translation.languages;
  const defaultModel = settings?.translation.enabled ? settings.translation.model : null;
  const view = useTranslationStore((state) => state.views[message.id] ?? null);
  const job = useTranslationStore((state) => state.jobs[message.id] ?? null);
  const setView = useTranslationStore((state) => state.setView);
  const dismissJob = useTranslationStore((state) => state.dismissJob);
  const [pickerLanguage, setPickerLanguage] = React.useState<string | null>(null);

  const source = React.useMemo(
    () => (isAnimating ? "" : getMessageTranslationSource(message)),
    [isAnimating, message],
  );
  const sourceHash = React.useMemo(() => hashTranslationSource(source), [source]);
  const translations = React.useMemo(
    () => getCurrentTranslations(message, sourceHash),
    [message, sourceHash],
  );
  const languages = React.useMemo(() => {
    const codes = [...(settingsLanguages ?? []), ...Object.keys(translations)];
    return [...new Set(codes)].flatMap((code) => getTranslationLanguage(code) ?? []);
  }, [settingsLanguages, translations]);

  const canTranslate = source.length > 0 && port !== null;

  const translate = React.useCallback(
    (language: string, model?: ModelPickerValue) => {
      const modelReference = model ?? defaultModel;
      if (!port || source.length === 0) return;
      if (!modelReference) {
        // No default model yet: pick one for this translation.
        setPickerLanguage(language);
        return;
      }
      const modelId = `${modelReference.providerId}:${modelReference.providerModelId}`;
      void startTranslation({
        apiUrl: `http://127.0.0.1:${port}/api/sumi/translate`,
        chatId,
        messageId: message.id,
        language,
        source,
        sourceHash,
        modelId: model ? modelId : null,
        reasoningEffort: model?.reasoningEffort ?? null,
        modelLabel: modelReference.providerModelId,
        previousView: view,
        queryClient,
      });
    },
    [chatId, defaultModel, message.id, port, queryClient, source, sourceHash, view],
  );

  const show = React.useCallback(
    (language: string | null) => {
      if (job?.status === "error") dismissJob(message.id);
      if (language === null || translations[language]) {
        if (job?.status === "running") dismissJob(message.id);
        setView(message.id, language);
        return;
      }
      if (job?.status === "running" && job.language === language) return;
      translate(language);
    },
    [dismissJob, job, message.id, setView, translate, translations],
  );

  const stop = React.useCallback(() => dismissJob(message.id), [dismissJob, message.id]);
  const openSumiSettings = React.useCallback(() => openSettings("sumi"), [openSettings]);
  const closePicker = React.useCallback(() => setPickerLanguage(null), []);

  const isRunning = job?.status === "running";
  const resolvedView = isRunning ? job.language : view !== null && translations[view] ? view : null;
  const displayText = isRunning
    ? job.text
    : view !== null
      ? (translations[view]?.text ?? null)
      : null;
  const hasDefaultModel = defaultModel !== null;

  return React.useMemo(
    () => ({
      canTranslate,
      languages,
      translations,
      view: resolvedView,
      job,
      displayText,
      isStreaming: isRunning,
      hasDefaultModel,
      show,
      translate,
      translateWithModel: setPickerLanguage,
      stop,
      dismissError: stop,
      openSettings: openSumiSettings,
      pickerLanguage,
      closePicker,
    }),
    [
      canTranslate,
      closePicker,
      displayText,
      hasDefaultModel,
      isRunning,
      job,
      languages,
      openSumiSettings,
      pickerLanguage,
      resolvedView,
      show,
      stop,
      translate,
      translations,
    ],
  );
}

// --- Menus ---

/**
 * The same choices in the toolbar menu and the message's context menu, so the
 * item components are passed in.
 */
interface MenuKit {
  Item: React.ComponentType<{ children: React.ReactNode; onClick?: () => void }>;
  RadioGroup: React.ComponentType<{ children: React.ReactNode; value: string }>;
  RadioItem: React.ComponentType<{
    children: React.ReactNode;
    value: string;
    closeOnClick?: boolean;
    onClick?: () => void;
  }>;
  Separator: React.ComponentType;
  Sub: React.ComponentType<{ children: React.ReactNode }>;
  SubTrigger: React.ComponentType<{ children: React.ReactNode }>;
  SubContent: React.ComponentType<{ children: React.ReactNode; className?: string }>;
}

const DROPDOWN_KIT: MenuKit = {
  Item: DropdownMenuItem,
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
};

function LanguageName({ language }: { language: TranslationLanguage }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="truncate">{language.name}</span>
      {language.nativeName !== language.name ? (
        <span className="truncate text-xs text-muted-foreground">{language.nativeName}</span>
      ) : null}
    </span>
  );
}

function TranslationMenuItems({
  kit,
  translation,
}: {
  kit: MenuKit;
  translation: MessageTranslationController;
}) {
  const { Item, RadioGroup, RadioItem, Separator, Sub, SubTrigger, SubContent } = kit;
  // Open dialogs after the menu has closed and restored focus, or the focus
  // change would dismiss them straight away.
  const later = (action: () => void) => () => requestAnimationFrame(action);

  return (
    <>
      <RadioGroup value={translation.view ?? ORIGINAL}>
        <RadioItem value={ORIGINAL} closeOnClick onClick={() => translation.show(null)}>
          Original
        </RadioItem>
        {translation.languages.map((language) => (
          <RadioItem
            key={language.code}
            value={language.code}
            closeOnClick
            onClick={later(() => translation.show(language.code))}
          >
            <LanguageName language={language} />
          </RadioItem>
        ))}
      </RadioGroup>
      <Separator />
      {translation.view && !translation.isStreaming && translation.hasDefaultModel ? (
        <Item onClick={() => translation.translate(translation.view!)}>Translate Again</Item>
      ) : null}
      <Sub>
        <SubTrigger>Translate with Model</SubTrigger>
        <SubContent className="w-56">
          {translation.languages.map((language) => (
            <Item
              key={language.code}
              onClick={later(() => translation.translateWithModel(language.code))}
            >
              <LanguageName language={language} />
            </Item>
          ))}
        </SubContent>
      </Sub>
      <Item onClick={translation.openSettings}>Translation Settings…</Item>
    </>
  );
}

/** The toolbar button under a message. */
export function TranslateMessageButton({
  className,
  translation,
}: {
  className?: string;
  translation: MessageTranslationController;
}) {
  if (!translation.canTranslate) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="Translate message"
            title="Translate"
            size="icon-sm"
            variant="ghost"
            className={className}
          />
        }
      >
        <HugeiconsIcon icon={TranslateIcon} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60" aria-label="Translate message">
        <TranslationMenuItems kit={DROPDOWN_KIT} translation={translation} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Translate in the message's menu (DECISIONS.md, Context menus): one level, so picking a model
 * is "Translate again with a model…" on the language shown. A tick marks that language.
 */
export function TranslateMenuSub({ translation }: { translation: MessageTranslationController }) {
  if (!translation.canTranslate) return null;
  // Open dialogs after the menu has closed and restored focus, or the focus
  // change would dismiss them straight away.
  const later = (action: () => void) => () => requestAnimationFrame(action);
  const view = translation.view;

  return (
    <MenuSub>
      <MenuSubTrigger icon={TranslateIcon}>Translate</MenuSubTrigger>
      <MenuSubContent aria-label="Translate">
        {translation.languages.length > 0 ? (
          <>
            <MenuRadioGroup
              value={view}
              onValueChange={(code) => requestAnimationFrame(() => translation.show(code))}
            >
              <MenuGroupLabel>Translate to</MenuGroupLabel>
              {translation.languages.map((language) => (
                <MenuRadioItem
                  key={language.code}
                  value={language.code}
                  label={language.name}
                  closeOnSelect
                >
                  {language.name}
                  {language.nativeName !== language.name ? (
                    <span className="ms-1.5 text-hk-muted">{language.nativeName}</span>
                  ) : null}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator />
          </>
        ) : null}
        {view ? <MenuItem onSelect={() => translation.show(null)}>Show original</MenuItem> : null}
        {view && !translation.isStreaming && translation.hasDefaultModel ? (
          <MenuItem onSelect={() => translation.translate(view)}>Translate again</MenuItem>
        ) : null}
        {view && !translation.isStreaming ? (
          <MenuItem onSelect={later(() => translation.translateWithModel(view))}>
            Translate again with a model…
          </MenuItem>
        ) : null}
        {view ? <MenuSeparator /> : null}
        <MenuItem onSelect={translation.openSettings}>Your languages…</MenuItem>
      </MenuSubContent>
    </MenuSub>
  );
}

/**
 * The line above a message shown in another language: which language, a way
 * to switch, and the way back to the original. Also shows progress and errors.
 */
export function MessageTranslationBar({
  translation,
}: {
  translation: MessageTranslationController;
}) {
  const { job, view } = translation;
  const language = getTranslationLanguage(job?.language ?? view ?? "");
  if (!language) return null;

  if (job?.status === "running") {
    return (
      <TranslationBarRow>
        <Spinner className="size-3.5" />
        <span>Translating into {language.name}…</span>
        <TranslationBarButton onClick={translation.stop}>Stop</TranslationBarButton>
      </TranslationBarRow>
    );
  }

  if (job?.status === "error") {
    return (
      <TranslationBarRow>
        <span role="alert" className="min-w-0">
          Couldn’t translate into {language.name}. {job.error}
        </span>
        <TranslationBarButton
          onClick={() => translation.translate(language.code, pickedModelOf(job))}
        >
          Try Again
        </TranslationBarButton>
        <TranslationBarButton onClick={translation.dismissError}>Dismiss</TranslationBarButton>
      </TranslationBarRow>
    );
  }

  const saved = translation.translations[language.code];
  return (
    <TranslationBarRow>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              className="-mx-1 flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-foreground/5 hover:text-foreground"
              title={
                saved?.model ? `Translated with ${formatProviderModelId(saved.model)}` : undefined
              }
              aria-label={`Translated into ${language.name}. Change language`}
            />
          }
        >
          <HugeiconsIcon icon={TranslateIcon} className="size-3.5" />
          <span>{language.name}</span>
          <HugeiconsIcon icon={ArrowDown01Icon} className="size-3" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60" aria-label="Translate message">
          <TranslationMenuItems kit={DROPDOWN_KIT} translation={translation} />
        </DropdownMenuContent>
      </DropdownMenu>
      <TranslationBarButton onClick={() => translation.show(null)}>
        Show Original
      </TranslationBarButton>
    </TranslationBarRow>
  );
}

function TranslationBarRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {children}
    </div>
  );
}

function TranslationBarButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="rounded-md px-1 py-0.5 underline-offset-2 hover:text-foreground hover:underline"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** The model picked for this one translation, to try again with the same one. */
function pickedModelOf({ modelId, reasoningEffort }: TranslationJob): ModelPickerValue | undefined {
  if (!modelId) return undefined;
  const separator = modelId.indexOf(":");
  return separator > 0
    ? {
        providerId: modelId.slice(0, separator),
        providerModelId: modelId.slice(separator + 1),
        reasoningEffort,
      }
    : undefined;
}

/** Picks a model for one translation. The default in settings is left alone. */
export function TranslationModelPicker({
  translation,
}: {
  translation: MessageTranslationController;
}) {
  const { pickerLanguage } = translation;
  if (pickerLanguage === null) return null;

  return (
    <ModelPickerDialog
      open
      value={null}
      onOpenChange={(open) => {
        if (!open) translation.closePicker();
      }}
      onConfirm={(model) => {
        translation.closePicker();
        translation.translate(pickerLanguage, model);
      }}
    />
  );
}
