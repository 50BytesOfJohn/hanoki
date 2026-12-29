import { statSync } from "node:fs";
import {
  DEFAULT_TRANSLATION_LANGUAGE_CODES,
  normalizeTranslationLanguageCodes,
  normalizeTranslationPrompt,
} from "@shared/sumi/translation";
import { REFINE_PRESETS_MAX, parseRefinePreset } from "@shared/sumi/refine";
import { isReasoningEffort } from "@shared/models/reasoning";
import { DEFAULT_TOOL_DEFAULTS, type ToolDefaults, type ToolGroup } from "@shared/chat/tool-groups";
import { DEFAULT_CONFIG } from "../config/defaults";
import { getConfig, updateConfig } from "../config";
import {
  TERMINAL_TOOL_MODES,
  type ChatFormSubmitBehavior,
  type ChatSidebarViewMode,
  type ChatTabCloseFocus,
  type ChatTabInsertPosition,
  type ChatTabOpenBehavior,
  type ChatTabsPosition,
  type GlobalChatSettings,
  type GlobalChatSettingsUpdateInput,
  type SumiModelReference,
  type SumiSettings,
  type SumiSettingsUpdateInput,
  type TerminalToolMode,
  type TerminalToolSettings,
  type TerminalToolSettingsUpdateInput,
  type ToolSettings,
} from "@shared/ipc";
import {
  getDefaultWorkingDirectory,
  getShellDisplayName,
} from "../server/assistant/terminal-tools";
import { listProviders } from "../providers/repository";
import { getModelById } from "../models/repository";
import { AppError } from "../ipc/core/errors";

const CHAT_FORM_SUBMIT_BEHAVIORS: readonly ChatFormSubmitBehavior[] = ["enter", "mod-enter"];
const CHAT_SIDEBAR_VIEW_MODES: readonly ChatSidebarViewMode[] = ["tree", "activity"];
const CHAT_TABS_POSITIONS: readonly ChatTabsPosition[] = ["top", "sidebar"];
const CHAT_TAB_OPEN_BEHAVIORS: readonly ChatTabOpenBehavior[] = [
  "preview",
  "new-tab",
  "current-tab",
];
const CHAT_TAB_INSERT_POSITIONS: readonly ChatTabInsertPosition[] = ["next-to-active", "end"];
const CHAT_TAB_CLOSE_FOCUSES: readonly ChatTabCloseFocus[] = ["recent", "adjacent"];
const DEFAULT_PROMPT_STICKY_POSITION = DEFAULT_CONFIG.chat.prompt.stickyPosition;
const DEFAULT_FORM_SUBMIT_BEHAVIOR = DEFAULT_CONFIG.chat.form.submitBehavior;
const DEFAULT_SIDEBAR_VIEW_MODE = DEFAULT_CONFIG.chat.sidebar.viewMode;
const DEFAULT_TABS_POSITION = DEFAULT_CONFIG.chat.tabs.position;
const DEFAULT_ACTIVITY_PANEL_ENABLED = DEFAULT_CONFIG.chat.activityPanel.enabled;
const DEFAULT_SUMI_OPENROUTER_MODEL_ID = "~anthropic/claude-haiku-latest";

export interface SettingsService {
  getGlobalChatSettings(): GlobalChatSettings;
  updateGlobalChatSettings(input: GlobalChatSettingsUpdateInput): GlobalChatSettings;
  getSumiSettings(): SumiSettings;
  updateSumiSettings(input: SumiSettingsUpdateInput): SumiSettings;
  getToolSettings(): ToolSettings;
  updateTerminalToolSettings(input: TerminalToolSettingsUpdateInput): TerminalToolSettings;
  updateToolDefaults(input: Partial<ToolDefaults>): ToolDefaults;
}

export function createSettingsService(): SettingsService {
  return {
    getGlobalChatSettings() {
      return readGlobalChatSettings();
    },
    updateGlobalChatSettings(input) {
      const current = readGlobalChatSettings();
      const next: GlobalChatSettings = {
        promptStickyPosition: input.promptStickyPosition ?? current.promptStickyPosition,
        formSubmitBehavior: input.formSubmitBehavior ?? current.formSubmitBehavior,
        sidebarViewMode: input.sidebarViewMode ?? current.sidebarViewMode,
        tabsPosition: input.tabsPosition ?? current.tabsPosition,
        tabOpenBehavior: input.tabOpenBehavior ?? current.tabOpenBehavior,
        tabInsertPosition: input.tabInsertPosition ?? current.tabInsertPosition,
        tabCloseFocus: input.tabCloseFocus ?? current.tabCloseFocus,
        activityPanelEnabled: input.activityPanelEnabled ?? current.activityPanelEnabled,
      };

      updateConfig({
        chat: {
          prompt: {
            stickyPosition: next.promptStickyPosition,
          },
          form: {
            submitBehavior: next.formSubmitBehavior,
          },
          sidebar: {
            viewMode: next.sidebarViewMode,
          },
          tabs: {
            position: next.tabsPosition,
            openBehavior: next.tabOpenBehavior,
            insertPosition: next.tabInsertPosition,
            closeFocus: next.tabCloseFocus,
          },
          activityPanel: {
            enabled: next.activityPanelEnabled,
          },
        },
      });

      return next;
    },
    getToolSettings() {
      return { terminal: readTerminalToolSettings(), defaults: readToolDefaults() };
    },
    updateTerminalToolSettings(input) {
      const current = readTerminalToolSettings();
      const mode = input.mode ?? current.mode;
      if (!TERMINAL_TOOL_MODES.includes(mode)) {
        throw AppError.badRequest(`Unsupported terminal tool mode "${mode}".`);
      }

      let workingDirectory = current.workingDirectory;
      if (input.workingDirectory !== undefined) {
        const candidate = input.workingDirectory.trim();
        if (!candidate) {
          throw AppError.badRequest("The working folder cannot be empty.");
        }
        if (!isExistingDirectory(candidate)) {
          throw AppError.badRequest(`"${candidate}" is not a folder that exists.`);
        }
        workingDirectory = candidate;
      }

      updateConfig({ tools: { terminal: { mode, workingDirectory } } });

      return { mode, workingDirectory, shell: getShellDisplayName() };
    },
    updateToolDefaults(input) {
      const defaults = { ...readToolDefaults(), ...input };
      updateConfig({ tools: { defaults } });
      return defaults;
    },
    getSumiSettings() {
      return readSumiSettings();
    },
    updateSumiSettings(input) {
      const current = readSumiSettings();
      const promptActionsInput = input.promptActions;
      const model = promptActionsInput?.model ?? current.promptActions.model;
      if (promptActionsInput?.model) {
        validateSumiModelReference(promptActionsInput.model);
      }

      const promptActionsEnabled = promptActionsInput?.enabled ?? current.promptActions.enabled;
      if (promptActionsEnabled && !model) {
        throw AppError.badRequest("Select a model before enabling Sumi prompt actions.");
      }

      const titleGenerationInput = input.titleGeneration;
      const titleGenerationModel = titleGenerationInput?.model ?? current.titleGeneration.model;
      if (titleGenerationInput?.model) {
        validateSumiModelReference(titleGenerationInput.model);
      }

      const titleGenerationEnabled =
        titleGenerationInput?.enabled ?? current.titleGeneration.enabled;
      if (titleGenerationEnabled && !titleGenerationModel) {
        throw AppError.badRequest("Select a model before enabling Sumi title generation.");
      }

      const autoGenerate =
        titleGenerationInput?.autoGenerate ?? current.titleGeneration.autoGenerate;

      const translationInput = input.translation;
      const translationModel = translationInput?.model ?? current.translation.model;
      if (translationInput?.model) {
        validateSumiModelReference(translationInput.model);
      }

      const translationEnabled = translationInput?.enabled ?? current.translation.enabled;
      if (translationEnabled && !translationModel) {
        throw AppError.badRequest("Select a model before enabling Sumi translation.");
      }

      const translationLanguages = translationInput?.languages
        ? normalizeTranslationLanguageCodes(translationInput.languages)
        : current.translation.languages;
      const translationPrompt =
        translationInput?.prompt === undefined
          ? current.translation.prompt
          : normalizeTranslationPrompt(translationInput.prompt);

      const refineModel = input.refine?.model;
      if (refineModel) validateSumiModelReference(refineModel);
      const refinePresets = input.refine?.presets ?? current.refine.presets;

      updateConfig({
        sumi: {
          promptActions: {
            initialized: true,
            enabled: promptActionsEnabled,
            ...(model
              ? {
                  providerId: model.providerId,
                  providerModelId: model.providerModelId,
                  // Empty rather than missing: a config update can't remove a key.
                  reasoningEffort: model.reasoningEffort ?? "",
                }
              : {}),
          },
          titleGeneration: {
            initialized: true,
            enabled: titleGenerationEnabled,
            autoGenerate,
            ...(titleGenerationModel
              ? {
                  providerId: titleGenerationModel.providerId,
                  providerModelId: titleGenerationModel.providerModelId,
                  reasoningEffort: titleGenerationModel.reasoningEffort ?? "",
                }
              : {}),
          },
          translation: {
            initialized: true,
            enabled: translationEnabled,
            languages: translationLanguages,
            prompt: translationPrompt,
            ...(translationModel
              ? {
                  providerId: translationModel.providerId,
                  providerModelId: translationModel.providerModelId,
                  reasoningEffort: translationModel.reasoningEffort ?? "",
                }
              : {}),
          },
          refine: {
            presets: refinePresets,
            // Only one picked here is kept, so until then it follows the model for wording.
            ...(refineModel
              ? {
                  providerId: refineModel.providerId,
                  providerModelId: refineModel.providerModelId,
                  reasoningEffort: refineModel.reasoningEffort ?? "",
                }
              : {}),
          },
        },
      });

      return readSumiSettings();
    },
  };
}

function isExistingDirectory(candidatePath: string): boolean {
  try {
    return statSync(candidatePath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Reads terminal tool settings, falling back to the home folder when the
 * configured directory has been renamed or deleted since it was chosen.
 */
export function readTerminalToolSettings(): TerminalToolSettings {
  const config = getConfig().tools?.terminal;
  const mode: TerminalToolMode =
    typeof config?.mode === "string" && TERMINAL_TOOL_MODES.includes(config.mode)
      ? config.mode
      : DEFAULT_CONFIG.tools.terminal.mode;
  const configured = config?.workingDirectory?.trim();

  return {
    mode,
    workingDirectory:
      configured && isExistingDirectory(configured) ? configured : getDefaultWorkingDirectory(),
    shell: getShellDisplayName(),
  };
}

export function readToolDefaults(): ToolDefaults {
  const config = getConfig().tools?.defaults;
  const read = (group: ToolGroup) =>
    typeof config?.[group] === "boolean" ? config[group] : DEFAULT_TOOL_DEFAULTS[group];
  return {
    web: read("web"),
    files: read("files"),
    terminal: read("terminal"),
    hanoki: read("hanoki"),
  };
}

export function readSumiSettings(): SumiSettings {
  let promptActionsConfig = getConfig().sumi.promptActions;
  let titleGenerationConfig = getConfig().sumi.titleGeneration;
  let translationConfig = getConfig().sumi.translation;
  const openRouterProvider = listProviders().find(
    (provider) => provider.catalogId === "openrouter",
  );

  if (!promptActionsConfig.initialized) {
    const initialFeatureConfig = openRouterProvider
      ? {
          initialized: true,
          enabled: true,
          providerId: openRouterProvider.id,
          providerModelId: DEFAULT_SUMI_OPENROUTER_MODEL_ID,
        }
      : {
          initialized: true,
          enabled: false,
        };

    updateConfig({
      sumi: {
        promptActions: initialFeatureConfig,
      },
    });
    promptActionsConfig = getConfig().sumi.promptActions;
  }

  if (!titleGenerationConfig.initialized) {
    const initialFeatureConfig = openRouterProvider
      ? {
          initialized: true,
          enabled: true,
          autoGenerate: false,
          providerId: openRouterProvider.id,
          providerModelId: DEFAULT_SUMI_OPENROUTER_MODEL_ID,
        }
      : {
          initialized: true,
          enabled: false,
          autoGenerate: false,
        };

    updateConfig({
      sumi: {
        titleGeneration: initialFeatureConfig,
      },
    });
    titleGenerationConfig = getConfig().sumi.titleGeneration;
  }

  if (!translationConfig?.initialized) {
    const initialFeatureConfig = openRouterProvider
      ? {
          initialized: true,
          enabled: true,
          providerId: openRouterProvider.id,
          providerModelId: DEFAULT_SUMI_OPENROUTER_MODEL_ID,
        }
      : {
          initialized: true,
          enabled: false,
        };

    updateConfig({
      sumi: {
        translation: initialFeatureConfig,
      },
    });
    translationConfig = getConfig().sumi.translation;
  }

  const promptActionsModel = readSumiModelReference(
    promptActionsConfig.providerId,
    promptActionsConfig.providerModelId,
    promptActionsConfig.reasoningEffort,
  );
  const titleGenerationModel = readSumiModelReference(
    titleGenerationConfig.providerId,
    titleGenerationConfig.providerModelId,
    titleGenerationConfig.reasoningEffort,
  );

  const translationModel = readSumiModelReference(
    translationConfig.providerId,
    translationConfig.providerModelId,
    translationConfig.reasoningEffort,
  );
  const refineConfig = getConfig().sumi.refine;
  const refineModel = readSumiModelReference(
    refineConfig.providerId,
    refineConfig.providerModelId,
    refineConfig.reasoningEffort,
  );
  const translationLanguages = Array.isArray(translationConfig.languages)
    ? normalizeTranslationLanguageCodes(translationConfig.languages)
    : [...DEFAULT_TRANSLATION_LANGUAGE_CODES];

  return {
    promptActions: {
      enabled: promptActionsConfig.enabled && promptActionsModel !== null,
      model: promptActionsModel,
    },
    titleGeneration: {
      enabled: titleGenerationConfig.enabled && titleGenerationModel !== null,
      autoGenerate: titleGenerationConfig.autoGenerate,
      model: titleGenerationModel,
    },
    translation: {
      enabled: translationConfig.enabled && translationModel !== null,
      model: translationModel,
      languages: translationLanguages,
      prompt:
        typeof translationConfig.prompt === "string"
          ? normalizeTranslationPrompt(translationConfig.prompt)
          : "",
    },
    refine: {
      model: refineModel ?? promptActionsModel,
      presets: Array.isArray(refineConfig.presets)
        ? refineConfig.presets
            .flatMap((preset) => parseRefinePreset(preset) ?? [])
            .slice(0, REFINE_PRESETS_MAX)
        : [],
    },
  };
}

function readGlobalChatSettings(): GlobalChatSettings {
  const config = getConfig();

  return {
    promptStickyPosition:
      typeof config.chat.prompt.stickyPosition === "boolean"
        ? config.chat.prompt.stickyPosition
        : DEFAULT_PROMPT_STICKY_POSITION,
    formSubmitBehavior: resolveChatFormSubmitBehavior(config.chat.form.submitBehavior),
    sidebarViewMode: resolveChatSidebarViewMode(config.chat.sidebar?.viewMode),
    tabsPosition: resolveChatTabsPosition(config.chat.tabs?.position),
    tabOpenBehavior: resolveOption(
      config.chat.tabs?.openBehavior,
      CHAT_TAB_OPEN_BEHAVIORS,
      DEFAULT_CONFIG.chat.tabs.openBehavior,
    ),
    tabInsertPosition: resolveOption(
      config.chat.tabs?.insertPosition,
      CHAT_TAB_INSERT_POSITIONS,
      DEFAULT_CONFIG.chat.tabs.insertPosition,
    ),
    tabCloseFocus: resolveOption(
      config.chat.tabs?.closeFocus,
      CHAT_TAB_CLOSE_FOCUSES,
      DEFAULT_CONFIG.chat.tabs.closeFocus,
    ),
    activityPanelEnabled:
      typeof config.chat.activityPanel?.enabled === "boolean"
        ? config.chat.activityPanel.enabled
        : DEFAULT_ACTIVITY_PANEL_ENABLED,
  };
}

function resolveOption<T extends string>(rawValue: unknown, options: readonly T[], fallback: T): T {
  return options.includes(rawValue as T) ? (rawValue as T) : fallback;
}

function resolveChatTabsPosition(rawValue: unknown): ChatTabsPosition {
  if (typeof rawValue === "string" && CHAT_TABS_POSITIONS.includes(rawValue as ChatTabsPosition)) {
    return rawValue as ChatTabsPosition;
  }

  return DEFAULT_TABS_POSITION;
}

function resolveChatSidebarViewMode(rawValue: unknown): ChatSidebarViewMode {
  if (
    typeof rawValue === "string" &&
    CHAT_SIDEBAR_VIEW_MODES.includes(rawValue as ChatSidebarViewMode)
  ) {
    return rawValue as ChatSidebarViewMode;
  }

  return DEFAULT_SIDEBAR_VIEW_MODE;
}

function resolveChatFormSubmitBehavior(rawValue: unknown): ChatFormSubmitBehavior {
  if (
    typeof rawValue === "string" &&
    CHAT_FORM_SUBMIT_BEHAVIORS.includes(rawValue as ChatFormSubmitBehavior)
  ) {
    return rawValue as ChatFormSubmitBehavior;
  }

  return DEFAULT_FORM_SUBMIT_BEHAVIOR;
}

function readSumiModelReference(
  providerId: unknown,
  providerModelId: unknown,
  reasoningEffort: unknown,
): SumiModelReference | null {
  if (
    typeof providerId !== "string" ||
    providerId.trim().length === 0 ||
    typeof providerModelId !== "string" ||
    providerModelId.trim().length === 0
  ) {
    return null;
  }

  return {
    providerId: providerId.trim(),
    providerModelId: providerModelId.trim(),
    reasoningEffort: isReasoningEffort(reasoningEffort) ? reasoningEffort : null,
  };
}

function validateSumiModelReference(model: SumiModelReference): void {
  const storedModel = getModelById(`${model.providerId}:${model.providerModelId}`);
  if (!storedModel || storedModel.lifecycleStatus !== "active") {
    throw AppError.badRequest("The selected model is unavailable.");
  }
}
