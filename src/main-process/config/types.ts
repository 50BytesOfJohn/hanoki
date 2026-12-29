import type { ToolDefaults } from "@shared/chat/tool-groups";
import type { RefinePreset } from "@shared/sumi/refine";
import type {
  ChatFormSubmitBehavior,
  ChatSidebarViewMode,
  ChatTabCloseFocus,
  ChatTabInsertPosition,
  ChatTabOpenBehavior,
  ChatTabsPosition,
  TerminalToolMode,
} from "@shared/ipc";

export type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

export type Theme = "dark";

export interface AppConfig {
  app: {
    theme: Theme;
    activeWorkspaceId: string;
  };
  chat: {
    message: {
      fontSize: number;
    };
    prompt: {
      stickyPosition: boolean;
    };
    form: {
      submitBehavior: ChatFormSubmitBehavior;
    };
    sidebar: {
      viewMode: ChatSidebarViewMode;
    };
    tabs: {
      position: ChatTabsPosition;
      openBehavior: ChatTabOpenBehavior;
      insertPosition: ChatTabInsertPosition;
      closeFocus: ChatTabCloseFocus;
    };
    activityPanel: {
      enabled: boolean;
    };
  };
  tools: {
    /** Tools that are on in chats that haven't chosen for themselves. */
    defaults: ToolDefaults;
    terminal: {
      mode: TerminalToolMode;
      /** Absolute path; empty means "use the home folder". */
      workingDirectory?: string;
    };
  };
  sumi: {
    promptActions: {
      initialized: boolean;
      enabled: boolean;
      providerId?: string;
      providerModelId?: string;
      /** Thinking effort; missing or empty means the model's default. */
      reasoningEffort?: string;
    };
    titleGeneration: {
      initialized: boolean;
      enabled: boolean;
      autoGenerate: boolean;
      providerId?: string;
      providerModelId?: string;
      /** Thinking effort; missing or empty means the model's default. */
      reasoningEffort?: string;
    };
    translation: {
      initialized: boolean;
      enabled: boolean;
      providerId?: string;
      providerModelId?: string;
      /** Thinking effort; missing or empty means the model's default. */
      reasoningEffort?: string;
      /** Language codes offered in the translate menus, in this order. */
      languages: string[];
      /** Custom system prompt; empty means the default. */
      prompt: string;
    };
    refine: {
      /** Missing until one is picked: the model for wording is used. */
      providerId?: string;
      providerModelId?: string;
      /** Thinking effort; missing or empty means the model's default. */
      reasoningEffort?: string;
      presets: RefinePreset[];
    };
  };
}
