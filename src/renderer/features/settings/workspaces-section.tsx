import { useQuery } from "@tanstack/react-query";
import { Add01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@hanoki/ui/components/button";
import { REORDER_KEYS, ReorderGrip, ReorderItem, ReorderList } from "@hanoki/ui/components/reorder";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsLink,
  SettingsRow,
} from "@hanoki/ui/components/settings";
import { RAIL_WORKSPACE_COUNTS, useShellPreferences } from "@/features/shell/shell-store";
import { WorkspaceAvatar } from "@/features/workspace/workspace-avatar";
import { useReorderWorkspaces } from "@/mutations/workspaces";
import { listWorkspacesQueryOptions } from "@/queries/workspaces";
import { OptionSelect } from "./option-select";
import { useSettingsNavigation } from "./settings-address";

const RAIL_COUNT_OPTIONS = RAIL_WORKSPACE_COUNTS.map((count) => ({
  id: String(count),
  label: String(count),
}));

/** Every workspace, in the person's order. Each opens its own page. */
export function WorkspacesSection() {
  const { go } = useSettingsNavigation();
  const { data: workspaces = [] } = useQuery(listWorkspacesQueryOptions);
  const { mutate: reorder } = useReorderWorkspaces();
  const railCount = useShellPreferences((s) => s.railWorkspaceCount);
  const setRailCount = useShellPreferences((s) => s.setRailWorkspaceCount);
  const canMove = workspaces.length > 1;

  return (
    <>
      <SettingsHeader
        title="Workspaces"
        description="Each keeps its chats, notes and files apart from the others."
      />
      <SettingsGroup>
        <SettingsRow
          title="Workspaces in the rail"
          description="The most to show at once. The rest are in the menu below them."
          keywords="number count visible"
          control={
            <OptionSelect
              label="Workspaces in the rail"
              value={String(railCount)}
              options={RAIL_COUNT_OPTIONS}
              onChange={(count) => setRailCount(Number(count))}
            />
          }
        />
        <SettingsRow
          title="Your workspaces"
          description={
            canMove
              ? `Drag to reorder. The first ${railCount === 1 ? "one is" : `${railCount} are`} shown in the rail.`
              : undefined
          }
          keywords="order sort move"
          control={
            <Button icon={Add01Icon} onClick={() => go("workspaces/new")}>
              New workspace
            </Button>
          }
        >
          <ReorderList
            className="-mx-3"
            value={workspaces.map((workspace) => workspace.id)}
            onValueChange={(ids) => reorder(ids)}
          >
            {(id, index) => {
              const workspace = workspaces.find((candidate) => candidate.id === id);
              return workspace ? (
                <ReorderItem key={id} value={id} gap={index === railCount}>
                  <SettingsLink
                    aria-keyshortcuts={canMove ? REORDER_KEYS : undefined}
                    onClick={() => go(`workspaces/${id}`)}
                  >
                    {canMove ? <ReorderGrip /> : null}
                    <WorkspaceAvatar workspace={workspace} />
                    <span className="min-w-0 truncate">{workspace.name}</span>
                  </SettingsLink>
                </ReorderItem>
              ) : null;
            }}
          </ReorderList>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}
