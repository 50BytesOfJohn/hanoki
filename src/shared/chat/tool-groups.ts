/** The groups of tools a chat can have, each with one switch. */
export const TOOL_GROUPS = ["web", "files", "terminal", "hanoki"] as const;

export type ToolGroup = (typeof TOOL_GROUPS)[number];

/** Which groups are on in chats that haven't chosen for themselves. */
export type ToolDefaults = Record<ToolGroup, boolean>;

/** Everyday tools are on. The Hanoki suite is large, so it stays out of the context until asked for. */
export const DEFAULT_TOOL_DEFAULTS: Readonly<ToolDefaults> = {
  web: true,
  files: true,
  terminal: true,
  hanoki: false,
};

/** A chat's own choices; an unset one follows the app-wide default. */
export interface ChatToolChoices {
  webEnabled?: boolean;
  filesEnabled?: boolean;
  terminalEnabled?: boolean;
  hanokiEnabled?: boolean;
}

export function resolveChatTools(
  choices: ChatToolChoices | undefined,
  defaults: Readonly<ToolDefaults>,
): ToolDefaults {
  return {
    web: choices?.webEnabled ?? defaults.web,
    files: choices?.filesEnabled ?? defaults.files,
    terminal: choices?.terminalEnabled ?? defaults.terminal,
    hanoki: choices?.hanokiEnabled ?? defaults.hanoki,
  };
}
