import {
  FlowConnectionIcon,
  MessageMultiple02Icon,
  PinIcon,
  SidebarRightIcon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Island, Rail } from "@hanoki/ui/components/island";
import { Toggle } from "@hanoki/ui/components/toggle";

import { RIGHT_PANEL_NAMES, useShellPreferences } from "./shell-store";

/**
 * Right rail (DECISIONS.md, Composer round 2): the sidebar toggle, then the panels and tools for
 * the page in front: This chat, Pinned, Chat settings and Workflows. The map opens from This chat. Side chat and
 * Tools get their buttons with their rounds.
 */
export function RightRail() {
  const rightOpen = useShellPreferences((s) => s.rightOpen);
  const toggleRight = useShellPreferences((s) => s.toggleRight);
  const rightPanel = useShellPreferences((s) => s.rightPanel);
  const toggleRightPanel = useShellPreferences((s) => s.toggleRightPanel);
  const panelName = RIGHT_PANEL_NAMES[rightPanel];

  return (
    <Rail aria-label="Page tools">
      <Island>
        <Toggle
          icon={SidebarRightIcon}
          label={rightOpen ? `Hide ${panelName}` : `Show ${panelName}`}
          shortcut="mod+alt+b"
          pressed={rightOpen}
          onPressedChange={toggleRight}
        />
      </Island>
      <Island>
        <Toggle
          icon={MessageMultiple02Icon}
          label="This chat"
          pressed={rightOpen && rightPanel === "this-chat"}
          onPressedChange={() => toggleRightPanel("this-chat")}
        />
        <Toggle
          icon={PinIcon}
          label="Pinned"
          pressed={rightOpen && rightPanel === "pinned"}
          onPressedChange={() => toggleRightPanel("pinned")}
        />
        <Toggle
          icon={SlidersHorizontalIcon}
          label="Chat settings"
          shortcut="mod+shift+s"
          pressed={rightOpen && rightPanel === "chat-settings"}
          onPressedChange={() => toggleRightPanel("chat-settings")}
        />
        <Toggle
          icon={FlowConnectionIcon}
          label="Workflows"
          pressed={rightOpen && rightPanel === "workflows"}
          onPressedChange={() => toggleRightPanel("workflows")}
        />
      </Island>
    </Rail>
  );
}
