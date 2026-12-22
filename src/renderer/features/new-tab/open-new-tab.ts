import { getFrontEditor } from "@/features/workspace/front-pane";
import { useWorkspaceStore } from "@/features/workspace/store";

/** Opens the new tab page (or goes to the blank one already open) with the cursor in its prompt. */
export function openNewTab(options?: { folderId?: string | null }) {
  useWorkspaceStore.getState().openNewTab(options);
  // Two frames: a menu that opened this gives focus back to its button as it closes.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => getFrontEditor()?.focus({ preventScroll: true })),
  );
}
