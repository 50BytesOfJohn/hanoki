import { useHotkey } from "@tanstack/react-hotkeys";

import { selectRightSidebarPaneId } from "@/features/shell/right-sidebar";
import { ShellPortal } from "@/features/shell/shell-slots";
import { useShellPreferences } from "@/features/shell/shell-store";
import { useWorkspaceStore } from "@/features/workspace/store";
import { BacklinksSidebar } from "./backlinks-sidebar";
import { RefineSidebar } from "./refine-sidebar";
import type { NoteRefine } from "./use-note-refine";

/** Fills the right sidebar while it belongs to this note's pane. Every open pane stays mounted. */
export function NoteSidebarSlot({
  itemId,
  paneId,
  refine,
}: {
  itemId: string;
  paneId: string;
  refine: NoteRefine;
}) {
  const isShown = useWorkspaceStore((state) => selectRightSidebarPaneId(state) === paneId);
  const panel = useShellPreferences((state) => state.notePanel);

  // The text's own undo only hears ⌘Z while the cursor is in it, not right after a click here.
  useHotkey("Mod+Z", refine.undo, { enabled: isShown && refine.canUndo, ignoreInputs: true });

  return isShown ? (
    <ShellPortal name="right-sidebar">
      {panel === "refine" ? (
        <RefineSidebar refine={refine} />
      ) : (
        <BacklinksSidebar itemId={itemId} />
      )}
    </ShellPortal>
  ) : null;
}
