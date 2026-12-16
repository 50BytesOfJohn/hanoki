import { ChartRelationshipIcon, SidebarRightIcon } from "@hugeicons/core-free-icons";
import { Island, Rail } from "@hanoki/ui/components/island";
import { Toggle } from "@hanoki/ui/components/toggle";

import { useWorkspaceStore } from "@/features/workspace/store";
import { getFocusedPane } from "@/features/workspace/store/layout-tree";
import { useShellPreferences } from "./shell-store";

/** Right rail: the sidebar (This chat), then tools for the page in front, like the Map. */
export function RightRail() {
  const rightOpen = useShellPreferences((s) => s.rightOpen);
  const toggleRight = useShellPreferences((s) => s.toggleRight);
  const activeTab = useWorkspaceStore((s) => s.tabs.find((tab) => tab.id === s.activeTabId));
  const setPaneView = useWorkspaceStore((s) => s.setPaneView);
  const pane = activeTab ? getFocusedPane(activeTab) : null;
  const chatPane = pane?.itemType === "chat" ? pane : null;
  const mapOpen = chatPane?.view === "/chat/graph";

  return (
    <Rail aria-label="Page tools">
      <Island>
        <Toggle
          icon={SidebarRightIcon}
          label={rightOpen ? "Hide This chat" : "Show This chat"}
          shortcut="mod+alt+b"
          pressed={rightOpen}
          onPressedChange={toggleRight}
        />
        <Toggle
          icon={ChartRelationshipIcon}
          label="Map"
          disabled={!chatPane}
          pressed={mapOpen}
          onPressedChange={() => {
            if (!activeTab || !chatPane) return;
            setPaneView(activeTab.id, chatPane.id, mapOpen ? "/chat" : "/chat/graph");
          }}
        />
      </Island>
    </Rail>
  );
}
