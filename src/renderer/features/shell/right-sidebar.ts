import type { ItemPaneState } from "@shared/ipc";
import { useWorkspaceStore } from "../workspace/store";
import { getFocusedPane, getPanes } from "../workspace/store/layout-tree";
import type { WorkspaceStoreState } from "../workspace/store/types";
import { NOTE_PANEL_NAMES, RIGHT_PANEL_NAMES, useShellPreferences } from "./shell-store";

type TabsState = Pick<WorkspaceStoreState, "tabs" | "activeTabId">;

/** Which set of panels shows: a chat's (new tabs set one up, so they count), or a note's. */
export type RightSidebarKind = "chat" | "note";

function getPaneKind(pane: ItemPaneState): RightSidebarKind | null {
  if (pane.itemType === "chat" || pane.itemType === "new") return "chat";
  return pane.itemType === "markdown" ? "note" : null;
}

/**
 * The pane in front that the right sidebar belongs to: the focused one, or when that has no panels
 * (a terminal, a workflow), the first in the split that does, so the page doesn't change width as
 * focus moves between them.
 */
function selectSidebarPane({ tabs, activeTabId }: TabsState): ItemPaneState | null {
  const tab = tabs.find((candidate) => candidate.id === activeTabId);
  if (!tab) return null;
  return [getFocusedPane(tab), ...getPanes(tab.layout)].find(getPaneKind) ?? null;
}

/** Null when the tab in front has nothing for the sidebar. Without tabs, the new tab page shows. */
export function selectRightSidebarKind(state: TabsState): RightSidebarKind | null {
  if (!state.tabs.some((tab) => tab.id === state.activeTabId)) return "chat";
  const pane = selectSidebarPane(state);
  return pane && getPaneKind(pane);
}

export function selectRightSidebarPaneId(state: TabsState): string | null {
  return selectSidebarPane(state)?.id ?? null;
}

/** `isOpen` is what shows. The preference stays as it was, so a chat or note brings the sidebar back. */
export function useRightSidebar(): {
  kind: RightSidebarKind | null;
  panelName: string;
  isOpen: boolean;
} {
  const kind = useWorkspaceStore(selectRightSidebarKind);
  const isPreferred = useShellPreferences((state) => state.rightOpen);
  const rightPanel = useShellPreferences((state) => state.rightPanel);
  const notePanel = useShellPreferences((state) => state.notePanel);
  return {
    kind,
    panelName: kind === "note" ? NOTE_PANEL_NAMES[notePanel] : RIGHT_PANEL_NAMES[rightPanel],
    isOpen: kind !== null && isPreferred,
  };
}
