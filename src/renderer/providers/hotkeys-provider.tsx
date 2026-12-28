import { HotkeysProvider as TanStackHotkeysProvider } from "@tanstack/react-hotkeys";

/**
 * While someone is writing, the editor's shortcuts win: a key it already handled
 * (⌘B for bold) doesn't also run the app's shortcut (⌘B for the sidebar).
 * Everything the editor has no use for, like ⌘K or ⌘T, keeps working.
 */
const DEFAULT_OPTIONS = { hotkey: { ignoreDefaultPrevented: true } } as const;

export function HotkeysProvider({ children }: { children: React.ReactNode }) {
  return (
    <TanStackHotkeysProvider defaultOptions={DEFAULT_OPTIONS}>{children}</TanStackHotkeysProvider>
  );
}

/**
 * For app shortcuts on Enter or Escape that should work from inside an editor.
 * ProseMirror prevents every Enter and Escape press, even ones it does nothing with.
 */
export const WORKS_IN_EDITOR = { ignoreDefaultPrevented: false } as const;
