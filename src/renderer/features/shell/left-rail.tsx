import { useQuery } from "@tanstack/react-query";
import {
  Activity01Icon,
  LibrariesIcon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
  Search01Icon,
  Setting07Icon,
  SidebarLeftIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { Island, Rail } from "@hanoki/ui/components/island";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import { Spacer } from "@hanoki/ui/components/stack";
import { Toggle } from "@hanoki/ui/components/toggle";

import { listWorkspacesQueryOptions } from "@/queries/workspaces";
import { useNewChatTab } from "@/features/chat/use-new-chat-tab";
import { useWorkspaceStore } from "@/features/workspace/store";
import type { ChatSidebarViewMode } from "@shared/ipc";
import { useShellPreferences } from "./shell-store";
import { useSettingsNavigation } from "@/features/settings/settings-address";

const VISIBLE_WORKSPACES = 3;

/** Left rail: the sidebar, new and search; the library's views; workspaces; settings in the corner. */
export function LeftRail() {
  const leftOpen = useShellPreferences((s) => s.leftOpen);
  const toggleLeft = useShellPreferences((s) => s.toggleLeft);
  const setLeftOpen = useShellPreferences((s) => s.setLeftOpen);
  const setSearchOpen = useShellPreferences((s) => s.setSearchOpen);
  const viewMode = useWorkspaceStore((s) => s.sidebarViewMode) ?? "tree";
  const setSidebarViewMode = useWorkspaceStore((s) => s.setSidebarViewMode);
  const openNewChat = useNewChatTab();
  const { open: openSettings } = useSettingsNavigation();

  const showView = (mode: ChatSidebarViewMode) => {
    if (leftOpen && viewMode === mode) {
      setLeftOpen(false);
      return;
    }
    setSidebarViewMode(mode);
    setLeftOpen(true);
  };

  return (
    <Rail aria-label="Window">
      <Island>
        <Toggle
          icon={SidebarLeftIcon}
          label={leftOpen ? "Hide sidebar" : "Show sidebar"}
          shortcut="mod+b"
          pressed={leftOpen}
          onPressedChange={toggleLeft}
        />
        <Button icon={PencilEdit02Icon} label="New chat" shortcut="mod+n" onClick={openNewChat} />
        <Button
          icon={Search01Icon}
          label="Search"
          shortcut="mod+k"
          onClick={() => setSearchOpen(true)}
        />
      </Island>
      <Island>
        <Toggle
          icon={LibrariesIcon}
          label="Library"
          pressed={leftOpen && viewMode === "tree"}
          onPressedChange={() => showView("tree")}
        />
        <Toggle
          icon={Activity01Icon}
          label="Activity"
          pressed={leftOpen && viewMode === "activity"}
          onPressedChange={() => showView("activity")}
        />
      </Island>
      <Spacer />
      <WorkspaceIsland />
      <Island>
        <Button
          icon={Setting07Icon}
          label="Settings"
          shortcut="mod+,"
          onClick={() => openSettings()}
        />
      </Island>
    </Rail>
  );
}

function WorkspaceIsland() {
  const { data: workspaces = [] } = useQuery(listWorkspacesQueryOptions);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const switchWorkspace = useWorkspaceStore((s) => s.switchWorkspace);
  const { open: openSettings } = useSettingsNavigation();
  const visible = workspaces.slice(0, VISIBLE_WORKSPACES);

  return (
    <Island>
      {visible.map((ws) => (
        <Toggle
          key={ws.id}
          square
          label={ws.name}
          pressed={ws.id === workspace?.id}
          onPressedChange={() => void switchWorkspace(ws.id)}
        >
          {initial(ws.name)}
        </Toggle>
      ))}
      <Menu>
        <MenuTrigger render={<Button icon={MoreHorizontalIcon} label="Workspaces" />} />
        <MenuContent side="right" align="end">
          <MenuRadioGroup
            value={workspace?.id ?? null}
            onValueChange={(id) => void switchWorkspace(id)}
          >
            {workspaces.map((ws) => (
              <MenuRadioItem key={ws.id} value={ws.id}>
                {ws.name}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuSeparator />
          <MenuItem onSelect={() => openSettings("workspaces/new")}>New workspace…</MenuItem>
        </MenuContent>
      </Menu>
    </Island>
  );
}

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "·";
}
