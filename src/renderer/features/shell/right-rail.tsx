import {
  Files01Icon,
  FlowConnectionIcon,
  Link01Icon,
  MessageMultiple02Icon,
  PinIcon,
  SidebarRightIcon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Island, Rail } from "@hanoki/ui/components/island";
import { Toggle } from "@hanoki/ui/components/toggle";

import { useRightSidebar } from "./right-sidebar";
import { useShellPreferences } from "./shell-store";

/**
 * Right rail (DECISIONS.md, Composer round 2): the sidebar toggle, then the panels and tools for
 * the page in front: This chat, Pinned, Files, Chat settings and Workflows. The map opens from This chat. Side chat and
 * Tools get their buttons with their rounds. A note has one panel, Backlinks. Terminals and
 * workflows have none yet: the toggle stays, disabled, to hold its place.
 */
export function RightRail() {
  const { kind, panelName, isOpen: rightOpen } = useRightSidebar();
  const isAvailable = kind !== null;
  const toggleRight = useShellPreferences((s) => s.toggleRight);
  const rightPanel = useShellPreferences((s) => s.rightPanel);
  const toggleRightPanel = useShellPreferences((s) => s.toggleRightPanel);

  return (
    <Rail aria-label="Page tools">
      <Island>
        <Toggle
          icon={SidebarRightIcon}
          label={
            !isAvailable
              ? "Nothing to show here yet"
              : rightOpen
                ? `Hide ${panelName}`
                : `Show ${panelName}`
          }
          shortcut={isAvailable ? "mod+alt+b" : undefined}
          disabled={!isAvailable}
          pressed={rightOpen}
          onPressedChange={toggleRight}
        />
      </Island>
      {kind === "chat" ? (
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
            icon={Files01Icon}
            label="Files"
            pressed={rightOpen && rightPanel === "files"}
            onPressedChange={() => toggleRightPanel("files")}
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
      ) : kind === "note" ? (
        <Island>
          <Toggle
            icon={Link01Icon}
            label="Backlinks"
            pressed={rightOpen}
            onPressedChange={toggleRight}
          />
        </Island>
      ) : null}
    </Rail>
  );
}
