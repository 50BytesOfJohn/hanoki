export const isMac = globalThis.window?.electronAPI?.platform === "darwin";

const isWindows = globalThis.window?.electronAPI?.platform === "win32";

/** The system's own name for its file manager, where it has one. */
export const SHOW_IN_FOLDER_LABEL = isMac
  ? "Show in Finder"
  : isWindows
    ? "Show in File Explorer"
    : "Show in folder";

export function modShortcut(key: string): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`;
}
