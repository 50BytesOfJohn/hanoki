import type { AppConfig } from "./types";
import { DEFAULT_TOOL_DEFAULTS } from "@shared/chat/tool-groups";
import { DEFAULT_TRANSLATION_LANGUAGE_CODES } from "@shared/sumi/translation";

export const DEFAULT_CONFIG: AppConfig = {
  app: {
    theme: "dark",
    activeWorkspaceId: "default",
  },
  chat: {
    message: {
      fontSize: 14,
    },
    prompt: {
      stickyPosition: true,
    },
    form: {
      submitBehavior: "enter",
    },
    sidebar: {
      viewMode: "tree",
    },
    tabs: {
      position: "top",
      openBehavior: "preview",
      insertPosition: "next-to-active",
      closeFocus: "recent",
    },
    activityPanel: {
      enabled: true,
    },
  },
  tools: {
    defaults: { ...DEFAULT_TOOL_DEFAULTS },
    terminal: {
      // Approve each call by default: this grants unsandboxed shell access.
      mode: "ask",
    },
  },
  sumi: {
    promptActions: {
      initialized: false,
      enabled: false,
    },
    titleGeneration: {
      initialized: false,
      enabled: false,
      autoGenerate: false,
    },
    translation: {
      initialized: false,
      enabled: false,
      languages: [...DEFAULT_TRANSLATION_LANGUAGE_CODES],
      prompt: "",
    },
    refine: {
      presets: [],
    },
  },
};
