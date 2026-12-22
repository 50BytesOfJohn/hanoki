import { useWorkspaceStore } from "../workspace/store";
import { getPanes } from "../workspace/store/layout-tree";
import type { WorkspaceStoreState } from "../workspace/store/types";
import { useShellPreferences } from "./shell-store";

/**
 * Whether the tab in front has something for the right sidebar. For now only chats do, and new
 * tabs, which set up a chat. A split with a chat in it counts whichever pane has focus, so the
 * page doesn't change width as focus moves between them.
 */
export function selectHasRightSidebar({
  tabs,
  activeTabId,
}: Pick<WorkspaceStoreState, "tabs" | "activeTabId">): boolean {
  const tab = tabs.find((candidate) => candidate.id === activeTabId);
  if (!tab) return true;
  return getPanes(tab.layout).some((pane) => pane.itemType === "chat" || pane.itemType === "new");
}

/** `isOpen` is what shows. The preference stays as it was, so a chat brings the sidebar back. */
export function useRightSidebar(): { isAvailable: boolean; isOpen: boolean } {
  const isAvailable = useWorkspaceStore(selectHasRightSidebar);
  const isPreferred = useShellPreferences((state) => state.rightOpen);
  return { isAvailable, isOpen: isAvailable && isPreferred };
}
