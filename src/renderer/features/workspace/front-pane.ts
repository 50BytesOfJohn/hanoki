import { useWorkspaceStore } from "./store";

/** Where you type in the pane in front: a chat's prompt, or a note's text. Null until it is there. */
export function getFrontEditor(): HTMLElement | null {
  const { tabs, activeTabId } = useWorkspaceStore.getState();
  const tab = tabs.find((candidate) => candidate.id === activeTabId);
  if (!tab) return null;
  const pane = document.querySelector(`[data-pane-id="${CSS.escape(tab.focusedPaneId)}"]`);
  return (
    pane?.querySelector<HTMLElement>(
      '[data-chat-composer-input="true"] [contenteditable="true"]',
    ) ??
    pane?.querySelector<HTMLElement>('[contenteditable="true"]') ??
    null
  );
}
