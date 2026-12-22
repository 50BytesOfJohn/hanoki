import { useWorkspaceStore } from "@/features/workspace/store";

/** Opens the new tab page (or goes to the blank one already open) with the cursor in its prompt. */
export function openNewTab(options?: { folderId?: string | null }) {
  useWorkspaceStore.getState().openNewTab(options);
  // Two frames: a menu that opened this gives focus back to its button as it closes.
  requestAnimationFrame(() => requestAnimationFrame(focusFrontComposer));
}

function focusFrontComposer() {
  const { tabs, activeTabId } = useWorkspaceStore.getState();
  const tab = tabs.find((candidate) => candidate.id === activeTabId);
  if (!tab) return;
  document
    .querySelector<HTMLElement>(
      `[data-pane-id="${CSS.escape(tab.focusedPaneId)}"] [data-chat-composer-input="true"] [contenteditable="true"]`,
    )
    ?.focus({ preventScroll: true });
}
