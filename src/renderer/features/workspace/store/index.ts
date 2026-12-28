import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { devtools, persist, subscribeWithSelector } from "zustand/middleware";
import { immer } from "zustand/middleware/immer"; // v5 immer middleware
import { createWorkspaceSlice } from "./slices/workspace-slice";
import { createTabsSlice } from "./slices/tabs-slice";
import { createTreeSlice } from "./slices/tree-slice";

import { getFocusedPane } from "./layout-tree";
import type { WorkspaceStoreState, WorkspaceStoreValues } from "./types";
import { sqliteStorage } from "./storage/sqlite-storage";

export const useWorkspaceStore = create<WorkspaceStoreState>()(
  devtools(
    subscribeWithSelector(
      persist(
        immer((...a) => ({
          ...createWorkspaceSlice(...a),
          ...createTabsSlice(...a),
          ...createTreeSlice(...a),
        })),
        {
          name: "workspace-store-storage",
          storage: sqliteStorage,

          partialize: (state) =>
            ({
              state: state.state,
              workspace: state.workspace,

              activeTabId: state.activeTabId,
              currentChatId: state.currentChatId,
              sidebarViewMode: state.sidebarViewMode,
              chatDrafts: state.chatDrafts,
              chatDraftAttachments: state.chatDraftAttachments,
              tabs: state.tabs,

              expandedTreeNodes: state.expandedTreeNodes,
            }) satisfies WorkspaceStoreValues,
        },
      ),
    ),
  ),
);

/**
 * Whether an item that just mounted may take the keyboard. Rearranging panes mounts all of them
 * again, and only the one in use should end up with the cursor.
 */
export function mayTakeFocus(itemId: string): boolean {
  const { tabs, activeTabId } = useWorkspaceStore.getState();
  const activeTab = tabs.find((tab) => tab.id === activeTabId);
  return !activeTab || getFocusedPane(activeTab).itemId === itemId;
}

function subscribeToHydration(onChange: () => void) {
  return useWorkspaceStore.persist.onFinishHydration(onChange);
}

/** False until the persisted workspace has loaded, when empty tabs don't yet mean "no tabs". */
export function useIsWorkspaceHydrated(): boolean {
  return useSyncExternalStore(subscribeToHydration, useWorkspaceStore.persist.hasHydrated);
}
