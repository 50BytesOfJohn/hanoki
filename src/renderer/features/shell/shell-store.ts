import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ItemType } from "@shared/ipc";

/** What Activity lists: everything, or one item type. */
export type ActivityType = "all" | ItemType;

/** What the right sidebar shows for the page in front. */
export type RightPanel = "this-chat" | "pinned" | "files" | "chat-settings" | "tools" | "workflows";

export const RIGHT_PANEL_NAMES: Record<RightPanel, string> = {
  "this-chat": "This chat",
  pinned: "Pinned",
  files: "Files",
  "chat-settings": "Chat settings",
  tools: "Tools and MCP",
  workflows: "Workflows",
};

/** What it shows for a note. Kept apart, so a chat and a note each keep their panel. */
export type NotePanel = "refine" | "backlinks";

export const NOTE_PANEL_NAMES: Record<NotePanel, string> = {
  refine: "Refine",
  backlinks: "Backlinks",
};

/** How many workspaces the left rail can show; the rest are in its Workspaces menu. */
export const RAIL_WORKSPACE_COUNTS = [1, 2, 3, 4, 5, 6, 7] as const;

interface ShellPreferences {
  leftOpen: boolean;
  rightOpen: boolean;
  toggleLeft: () => void;
  toggleRight: () => void;
  setLeftOpen: (open: boolean) => void;
  rightPanel: RightPanel;
  /** Its rail button: opens the sidebar on that panel, or closes it if the panel is showing. */
  toggleRightPanel: (panel: RightPanel) => void;
  showRightPanel: (panel: RightPanel) => void;
  notePanel: NotePanel;
  toggleNotePanel: (panel: NotePanel) => void;
  /** Files lists every branch of the chat, not only the one you are on. */
  filesFromAllBranches: boolean;
  setFilesFromAllBranches: (all: boolean) => void;
  railWorkspaceCount: number;
  setRailWorkspaceCount: (count: number) => void;
  /** Search (⌘K): not remembered. */
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  activityType: ActivityType;
  setActivityType: (type: ActivityType) => void;
}

/** App-wide: how you like the window laid out. The rails never change; sidebars open beside them. */
export const useShellPreferences = create<ShellPreferences>()(
  persist(
    (set) => ({
      leftOpen: true,
      rightOpen: true,
      toggleLeft: () => set((state) => ({ leftOpen: !state.leftOpen })),
      toggleRight: () => set((state) => ({ rightOpen: !state.rightOpen })),
      setLeftOpen: (leftOpen) => set({ leftOpen }),
      rightPanel: "this-chat",
      toggleRightPanel: (panel) =>
        set((state) =>
          state.rightOpen && state.rightPanel === panel
            ? { rightOpen: false }
            : { rightOpen: true, rightPanel: panel },
        ),
      showRightPanel: (rightPanel) => set({ rightOpen: true, rightPanel }),
      notePanel: "backlinks",
      toggleNotePanel: (panel) =>
        set((state) =>
          state.rightOpen && state.notePanel === panel
            ? { rightOpen: false }
            : { rightOpen: true, notePanel: panel },
        ),
      filesFromAllBranches: false,
      setFilesFromAllBranches: (filesFromAllBranches) => set({ filesFromAllBranches }),
      railWorkspaceCount: 3,
      setRailWorkspaceCount: (railWorkspaceCount) => set({ railWorkspaceCount }),
      searchOpen: false,
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      activityType: "all",
      setActivityType: (activityType) => set({ activityType }),
    }),
    {
      name: "shell-preferences",
      version: 1,
      partialize: ({
        leftOpen,
        rightOpen,
        rightPanel,
        notePanel,
        filesFromAllBranches,
        railWorkspaceCount,
        activityType,
      }) => ({
        leftOpen,
        rightOpen,
        rightPanel,
        notePanel,
        filesFromAllBranches,
        railWorkspaceCount,
        activityType,
      }),
    },
  ),
);
