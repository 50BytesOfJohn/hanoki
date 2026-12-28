import { useWorkspaceStore } from "@/features/workspace/store";
import { showWorkspace } from "./shown";

// Outside React, so a switch changes the look in the same paint as the tabs and the library.
useWorkspaceStore.subscribe(
  (s) => s.workspace?.id,
  (id) => {
    if (id) showWorkspace(id);
  },
  { fireImmediately: true },
);
