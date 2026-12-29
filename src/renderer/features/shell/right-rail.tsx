import {
  Archive02Icon,
  FlowConnectionIcon,
  Link01Icon,
  QuillWrite01Icon,
  Comment02Icon,
  PinIcon,
  LayoutAlignRightIcon,
  SlidersHorizontalIcon,
  ToolsIcon,
} from "@hugeicons/core-free-icons";
import { Island, Rail } from "@hanoki/ui/components/island";
import { Toggle } from "@hanoki/ui/components/toggle";

import { useRightSidebar } from "./right-sidebar";
import { useShellPreferences } from "./shell-store";

/**
 * Right rail (DECISIONS.md, Composer round 2): the sidebar toggle, then the panels and tools for
 * the page in front. What is in the chat comes first (This chat, Pinned, Files), then how it runs
 * (Tools and MCP, Workflows, Chat settings). The map opens from This chat. Side chat gets its button
 * with its round. A note has Refine and Backlinks. Terminals and workflows have none yet: the toggle
 * stays, disabled, to hold its place.
 */
export function RightRail() {
  const { kind, panelName, isOpen: rightOpen } = useRightSidebar();
  const isAvailable = kind !== null;
  const toggleRight = useShellPreferences((s) => s.toggleRight);
  const rightPanel = useShellPreferences((s) => s.rightPanel);
  const toggleRightPanel = useShellPreferences((s) => s.toggleRightPanel);
  const notePanel = useShellPreferences((s) => s.notePanel);
  const toggleNotePanel = useShellPreferences((s) => s.toggleNotePanel);

  return (
    <Rail aria-label="Page tools">
      <Island>
        <Toggle
          icon={LayoutAlignRightIcon}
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
            icon={Comment02Icon}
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
            icon={Archive02Icon}
            label="Files"
            pressed={rightOpen && rightPanel === "files"}
            onPressedChange={() => toggleRightPanel("files")}
          />
          <Toggle
            icon={ToolsIcon}
            label="Tools and MCP"
            pressed={rightOpen && rightPanel === "tools"}
            onPressedChange={() => toggleRightPanel("tools")}
          />
          <Toggle
            icon={FlowConnectionIcon}
            label="Workflows"
            pressed={rightOpen && rightPanel === "workflows"}
            onPressedChange={() => toggleRightPanel("workflows")}
          />
          <Toggle
            icon={SlidersHorizontalIcon}
            label="Chat settings"
            shortcut="mod+shift+s"
            pressed={rightOpen && rightPanel === "chat-settings"}
            onPressedChange={() => toggleRightPanel("chat-settings")}
          />
        </Island>
      ) : kind === "note" ? (
        <Island>
          <Toggle
            icon={QuillWrite01Icon}
            label="Refine"
            pressed={rightOpen && notePanel === "refine"}
            onPressedChange={() => toggleNotePanel("refine")}
          />
          <Toggle
            icon={Link01Icon}
            label="Backlinks"
            pressed={rightOpen && notePanel === "backlinks"}
            onPressedChange={() => toggleNotePanel("backlinks")}
          />
        </Island>
      ) : null}
    </Rail>
  );
}
