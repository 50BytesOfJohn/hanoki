import { isCanvasMaterial, supportsCanvasMaterial, type CanvasMaterial } from "@shared/canvas";
import { TOOL_GROUPS, type ToolDefaults } from "@shared/chat/tool-groups";
import { isReasoningEffort } from "@shared/models/reasoning";
import { TRANSLATION_PROMPT_MAX_CHARS, isTranslationLanguageCode } from "@shared/sumi/translation";
import { REFINE_PRESETS_MAX, parseRefinePreset, type RefinePreset } from "@shared/sumi/refine";
import { BrowserWindow, dialog } from "electron";
import {
  IPC_CHANNELS,
  TERMINAL_TOOL_MODES,
  type ChatFormSubmitBehavior,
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
import { syncApplicationMenu } from "../../app/application-menu";
import type { IpcHandlerContext } from "../core/context";
import { AppError } from "../core/errors";
import { registerInvokeHandler } from "../core/register-invoke-handler";

const CHAT_FORM_SUBMIT_BEHAVIORS: readonly ChatFormSubmitBehavior[] = ["enter", "mod-enter"];

function expectArgCount(args: unknown[], min: number, max = min): void {
  if (args.length < min || args.length > max) {
    throw AppError.badRequest(
      `Invalid IPC argument count. Expected ${min === max ? `${min}` : `${min}-${max}`}, received ${args.length}.`,
    );
  }
}

function parseFormSubmitBehavior(value: unknown): ChatFormSubmitBehavior {
  if (
    typeof value === "string" &&
    CHAT_FORM_SUBMIT_BEHAVIORS.includes(value as ChatFormSubmitBehavior)
  ) {
    return value as ChatFormSubmitBehavior;
  }

  throw AppError.badRequest(
    `formSubmitBehavior must be one of: ${CHAT_FORM_SUBMIT_BEHAVIORS.join(", ")}.`,
  );
}

function parseGlobalChatSettingsUpdateInput(args: unknown[]): [GlobalChatSettingsUpdateInput] {
  expectArgCount(args, 1);

  const rawInput = args[0];
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    throw AppError.badRequest("Global chat settings update payload must be an object.");
  }

  const inputRecord = rawInput as Record<string, unknown>;
  const allowedKeys = new Set([
    "promptStickyPosition",
    "formSubmitBehavior",
    "sidebarViewMode",
    "tabsPosition",
    "tabOpenBehavior",
    "tabInsertPosition",
    "tabCloseFocus",
    "activityPanelEnabled",
  ]);
  for (const key of Object.keys(inputRecord)) {
    if (!allowedKeys.has(key)) {
      throw AppError.badRequest(`Unsupported global chat settings update field "${key}".`);
    }
  }

  const parsedInput: GlobalChatSettingsUpdateInput = {};

  if (inputRecord.promptStickyPosition !== undefined) {
    if (typeof inputRecord.promptStickyPosition !== "boolean") {
      throw AppError.badRequest("promptStickyPosition must be a boolean.");
    }
    parsedInput.promptStickyPosition = inputRecord.promptStickyPosition;
  }

  if (inputRecord.formSubmitBehavior !== undefined) {
    parsedInput.formSubmitBehavior = parseFormSubmitBehavior(inputRecord.formSubmitBehavior);
  }

  if (inputRecord.sidebarViewMode !== undefined) {
    if (inputRecord.sidebarViewMode !== "tree" && inputRecord.sidebarViewMode !== "activity") {
      throw AppError.badRequest('sidebarViewMode must be "tree" or "activity".');
    }
    parsedInput.sidebarViewMode = inputRecord.sidebarViewMode;
  }

  if (inputRecord.tabsPosition !== undefined) {
    if (inputRecord.tabsPosition !== "top" && inputRecord.tabsPosition !== "sidebar") {
      throw AppError.badRequest('tabsPosition must be "top" or "sidebar".');
    }
    parsedInput.tabsPosition = inputRecord.tabsPosition;
  }

  if (inputRecord.tabOpenBehavior !== undefined) {
    if (
      inputRecord.tabOpenBehavior !== "preview" &&
      inputRecord.tabOpenBehavior !== "new-tab" &&
      inputRecord.tabOpenBehavior !== "current-tab"
    ) {
      throw AppError.badRequest('tabOpenBehavior must be "preview", "new-tab" or "current-tab".');
    }
    parsedInput.tabOpenBehavior = inputRecord.tabOpenBehavior;
  }

  if (inputRecord.tabInsertPosition !== undefined) {
    if (
      inputRecord.tabInsertPosition !== "next-to-active" &&
      inputRecord.tabInsertPosition !== "end"
    ) {
      throw AppError.badRequest('tabInsertPosition must be "next-to-active" or "end".');
    }
    parsedInput.tabInsertPosition = inputRecord.tabInsertPosition;
  }

  if (inputRecord.tabCloseFocus !== undefined) {
    if (inputRecord.tabCloseFocus !== "recent" && inputRecord.tabCloseFocus !== "adjacent") {
      throw AppError.badRequest('tabCloseFocus must be "recent" or "adjacent".');
    }
    parsedInput.tabCloseFocus = inputRecord.tabCloseFocus;
  }

  if (inputRecord.activityPanelEnabled !== undefined) {
    if (typeof inputRecord.activityPanelEnabled !== "boolean") {
      throw AppError.badRequest("activityPanelEnabled must be a boolean.");
    }
    parsedInput.activityPanelEnabled = inputRecord.activityPanelEnabled;
  }

  return [parsedInput];
}

function parseSumiSettingsUpdateInput(args: unknown[]): [SumiSettingsUpdateInput] {
  expectArgCount(args, 1);

  const rawInput = expectRecord(args[0], "Sumi settings update payload");
  expectAllowedKeys(rawInput, ["promptActions", "titleGeneration", "translation", "refine"]);
  const parsedInput: SumiSettingsUpdateInput = {};

  if (rawInput.promptActions !== undefined) {
    const rawPromptActions = expectRecord(rawInput.promptActions, "promptActions settings update");
    expectAllowedKeys(rawPromptActions, ["enabled", "model"]);

    const promptActionsInput: NonNullable<SumiSettingsUpdateInput["promptActions"]> = {};

    if (rawPromptActions.enabled !== undefined) {
      if (typeof rawPromptActions.enabled !== "boolean") {
        throw AppError.badRequest("promptActions.enabled must be a boolean.");
      }
      promptActionsInput.enabled = rawPromptActions.enabled;
    }

    if (rawPromptActions.model !== undefined) {
      promptActionsInput.model = parseSumiModelReference(
        rawPromptActions.model,
        "promptActions.model",
      );
    }

    parsedInput.promptActions = promptActionsInput;
  }

  if (rawInput.titleGeneration !== undefined) {
    const rawTitleGeneration = expectRecord(
      rawInput.titleGeneration,
      "titleGeneration settings update",
    );
    expectAllowedKeys(rawTitleGeneration, ["enabled", "autoGenerate", "model"]);

    const titleGenerationInput: NonNullable<SumiSettingsUpdateInput["titleGeneration"]> = {};

    if (rawTitleGeneration.enabled !== undefined) {
      if (typeof rawTitleGeneration.enabled !== "boolean") {
        throw AppError.badRequest("titleGeneration.enabled must be a boolean.");
      }
      titleGenerationInput.enabled = rawTitleGeneration.enabled;
    }

    if (rawTitleGeneration.autoGenerate !== undefined) {
      if (typeof rawTitleGeneration.autoGenerate !== "boolean") {
        throw AppError.badRequest("titleGeneration.autoGenerate must be a boolean.");
      }
      titleGenerationInput.autoGenerate = rawTitleGeneration.autoGenerate;
    }

    if (rawTitleGeneration.model !== undefined) {
      titleGenerationInput.model = parseSumiModelReference(
        rawTitleGeneration.model,
        "titleGeneration.model",
      );
    }

    parsedInput.titleGeneration = titleGenerationInput;
  }

  if (rawInput.translation !== undefined) {
    const rawTranslation = expectRecord(rawInput.translation, "translation settings update");
    expectAllowedKeys(rawTranslation, ["enabled", "model", "languages", "prompt"]);

    const translationInput: NonNullable<SumiSettingsUpdateInput["translation"]> = {};

    if (rawTranslation.enabled !== undefined) {
      if (typeof rawTranslation.enabled !== "boolean") {
        throw AppError.badRequest("translation.enabled must be a boolean.");
      }
      translationInput.enabled = rawTranslation.enabled;
    }

    if (rawTranslation.model !== undefined) {
      translationInput.model = parseSumiModelReference(rawTranslation.model, "translation.model");
    }

    if (rawTranslation.languages !== undefined) {
      if (
        !Array.isArray(rawTranslation.languages) ||
        !rawTranslation.languages.every(isTranslationLanguageCode)
      ) {
        throw AppError.badRequest("translation.languages must be a list of supported languages.");
      }
      translationInput.languages = [...new Set(rawTranslation.languages)];
    }

    if (rawTranslation.prompt !== undefined) {
      if (typeof rawTranslation.prompt !== "string") {
        throw AppError.badRequest("translation.prompt must be a string.");
      }
      if (rawTranslation.prompt.length > TRANSLATION_PROMPT_MAX_CHARS) {
        throw AppError.badRequest("This prompt is too long to save.");
      }
      translationInput.prompt = rawTranslation.prompt;
    }

    parsedInput.translation = translationInput;
  }

  if (rawInput.refine !== undefined) {
    const rawRefine = expectRecord(rawInput.refine, "refine settings update");
    expectAllowedKeys(rawRefine, ["model", "presets"]);
    parsedInput.refine = {
      ...(rawRefine.model === undefined
        ? {}
        : { model: parseSumiModelReference(rawRefine.model, "refine.model") }),
      ...(rawRefine.presets === undefined
        ? {}
        : { presets: parseRefinePresets(rawRefine.presets) }),
    };
  }

  return [parsedInput];
}

function parseRefinePresets(value: unknown): RefinePreset[] {
  if (!Array.isArray(value)) throw AppError.badRequest("refine.presets must be a list.");
  if (value.length > REFINE_PRESETS_MAX) {
    throw AppError.badRequest(`You can keep up to ${REFINE_PRESETS_MAX} presets.`);
  }
  const presets = value.map((item) => {
    const preset = parseRefinePreset(item);
    if (!preset) throw AppError.badRequest("A preset needs a short name and instructions.");
    return preset;
  });
  if (new Set(presets.map((preset) => preset.id)).size !== presets.length) {
    throw AppError.badRequest("Two presets have the same id.");
  }
  return presets;
}

function parseTerminalToolSettingsUpdateInput(args: unknown[]): [TerminalToolSettingsUpdateInput] {
  expectArgCount(args, 1);

  const rawInput = expectRecord(args[0], "Terminal tool settings update payload");
  expectAllowedKeys(rawInput, ["mode", "workingDirectory"]);
  const parsedInput: TerminalToolSettingsUpdateInput = {};

  if (rawInput.mode !== undefined) {
    if (
      typeof rawInput.mode !== "string" ||
      !TERMINAL_TOOL_MODES.includes(rawInput.mode as TerminalToolMode)
    ) {
      throw AppError.badRequest(`mode must be one of: ${TERMINAL_TOOL_MODES.join(", ")}.`);
    }
    parsedInput.mode = rawInput.mode as TerminalToolMode;
  }

  if (rawInput.workingDirectory !== undefined) {
    if (typeof rawInput.workingDirectory !== "string") {
      throw AppError.badRequest("workingDirectory must be a string.");
    }
    parsedInput.workingDirectory = rawInput.workingDirectory;
  }

  return [parsedInput];
}

function parseToolDefaultsUpdateInput(args: unknown[]): [Partial<ToolDefaults>] {
  expectArgCount(args, 1);

  const rawInput = expectRecord(args[0], "Tool defaults update payload");
  expectAllowedKeys(rawInput, [...TOOL_GROUPS]);
  const parsedInput: Partial<ToolDefaults> = {};
  for (const group of TOOL_GROUPS) {
    const enabled = rawInput[group];
    if (enabled === undefined) continue;
    if (typeof enabled !== "boolean") {
      throw AppError.badRequest(`${group} must be a boolean.`);
    }
    parsedInput[group] = enabled;
  }

  return [parsedInput];
}

function parseSumiModelReference(value: unknown, label: string): SumiModelReference {
  const model = expectRecord(value, label);
  expectAllowedKeys(model, ["providerId", "providerModelId", "reasoningEffort"]);

  if (typeof model.providerId !== "string" || model.providerId.trim().length === 0) {
    throw AppError.badRequest(`${label}.providerId must be a non-empty string.`);
  }
  if (typeof model.providerModelId !== "string" || model.providerModelId.trim().length === 0) {
    throw AppError.badRequest(`${label}.providerModelId must be a non-empty string.`);
  }

  const reasoningEffort = model.reasoningEffort ?? null;
  if (reasoningEffort !== null && !isReasoningEffort(reasoningEffort)) {
    throw AppError.badRequest(`${label}.reasoningEffort must be null or a known effort level.`);
  }

  return {
    providerId: model.providerId.trim(),
    providerModelId: model.providerModelId.trim(),
    reasoningEffort,
  };
}

function expectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw AppError.badRequest(`${label} must be an object.`);
  }

  return value as Record<string, unknown>;
}

function expectAllowedKeys(record: Record<string, unknown>, allowedKeys: readonly string[]): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw AppError.badRequest(`Unsupported settings update field "${key}".`);
    }
  }
}

export function registerSettingsIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[], GlobalChatSettings>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.getGlobalChat,
    parseArgs: (args) => {
      expectArgCount(args, 0);
      return [];
    },
    handler: ({ services }) => services.settings.getGlobalChatSettings(),
  });

  registerInvokeHandler<[GlobalChatSettingsUpdateInput], GlobalChatSettings>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.settings.updateGlobalChat,
      parseArgs: parseGlobalChatSettingsUpdateInput,
      handler: ({ services }, _event, input) => {
        const settings = services.settings.updateGlobalChatSettings(input);
        // Keep the View menu's checkmarks in step with changes made in the UI.
        syncApplicationMenu();
        return settings;
      },
    },
  );

  registerInvokeHandler<[], SumiSettings>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.getSumi,
    parseArgs: (args) => {
      expectArgCount(args, 0);
      return [];
    },
    handler: ({ services }) => services.settings.getSumiSettings(),
  });

  registerInvokeHandler<[SumiSettingsUpdateInput], SumiSettings>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.updateSumi,
    parseArgs: parseSumiSettingsUpdateInput,
    handler: ({ services }, _event, input) => services.settings.updateSumiSettings(input),
  });

  registerInvokeHandler<[], ToolSettings>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.getTools,
    parseArgs: (args) => {
      expectArgCount(args, 0);
      return [];
    },
    handler: ({ services }) => services.settings.getToolSettings(),
  });

  registerInvokeHandler<[TerminalToolSettingsUpdateInput], TerminalToolSettings>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.settings.updateTerminalTool,
      parseArgs: parseTerminalToolSettingsUpdateInput,
      handler: ({ services }, _event, input) => services.settings.updateTerminalToolSettings(input),
    },
  );

  registerInvokeHandler<[Partial<ToolDefaults>], ToolDefaults>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.updateToolDefaults,
    parseArgs: parseToolDefaultsUpdateInput,
    handler: ({ services }, _event, input) => services.settings.updateToolDefaults(input),
  });

  registerInvokeHandler<[CanvasMaterial], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.setCanvasMaterial,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      const [material] = args;
      if (!isCanvasMaterial(material, process.platform)) {
        throw AppError.badRequest("Unknown canvas material.");
      }
      return [material];
    },
    handler: (_, event, material) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win || !supportsCanvasMaterial(process.platform, process.getSystemVersion())) {
        throw AppError.badRequest("Window effects are unavailable.");
      }
      const opaque = material === "opaque";
      if (process.platform === "darwin") {
        win.setVibrancy(material === "blur" ? "hud" : material === "frost" ? "popover" : null);
      } else {
        win.setBackgroundMaterial(opaque ? "none" : material === "blur" ? "mica" : "acrylic");
        win.setBackgroundColor(opaque ? "#ffffff" : "#00000000");
      }
    },
  });

  registerInvokeHandler<[], string | null>(context, registeredChannels, {
    channel: IPC_CHANNELS.settings.pickTerminalWorkingDirectory,
    parseArgs: (args) => {
      expectArgCount(args, 0);
      return [];
    },
    handler: async ({ services }, event) => {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const options: Electron.OpenDialogOptions = {
        title: "Choose a working folder",
        defaultPath: services.settings.getToolSettings().terminal.workingDirectory,
        properties: ["openDirectory", "createDirectory"],
      };
      const result = parentWindow
        ? await dialog.showOpenDialog(parentWindow, options)
        : await dialog.showOpenDialog(options);

      return result.canceled ? null : (result.filePaths[0] ?? null);
    },
  });
}
