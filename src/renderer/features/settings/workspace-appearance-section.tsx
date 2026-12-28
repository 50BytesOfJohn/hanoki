import { useOptimistic, useTransition } from "react";
import { useQuery } from "@tanstack/react-query";
import { SettingsGroup, SettingsHeader, SettingsRow } from "@hanoki/ui/components/settings";
import { Switch } from "@hanoki/ui/components/switch";
import { setCustomized, useIsCustomized } from "@/features/appearance/shown";
import { WorkspaceAvatar } from "@/features/workspace/workspace-avatar";
import { findWorkspaceById, listWorkspacesQueryOptions } from "@/queries/workspaces";
import { AppearanceSettings, PreviewWindowButton } from "./appearance-section";
import { SectionNotFound } from "./section-not-found";

/** A workspace's own look, in place of the app's while it's on. */
export function WorkspaceAppearanceSection({ workspaceId }: { workspaceId: string }) {
  const { data: workspaces, isPending } = useQuery(listWorkspacesQueryOptions);
  const workspace = findWorkspaceById(workspaces, workspaceId);
  const isCustomized = useIsCustomized(workspaceId);
  // The first time copies the app's image, so the switch moves before that's done.
  const [isOn, setIsOn] = useOptimistic(isCustomized);
  const [isSaving, startSaving] = useTransition();

  if (!workspace) return isPending ? null : <SectionNotFound what="This workspace" />;

  return (
    <>
      <SettingsHeader
        leading={<WorkspaceAvatar workspace={workspace} size="l" />}
        title="Appearance"
        description={workspace.name}
        actions={isCustomized ? <PreviewWindowButton scope={workspaceId} /> : null}
      />
      <SettingsGroup>
        <SettingsRow
          inline
          title="Custom appearance"
          description="Give this workspace a look of its own."
          control={
            <Switch
              aria-label="Custom appearance"
              checked={isOn}
              onCheckedChange={(next) => {
                if (isSaving) return;
                startSaving(async () => {
                  setIsOn(next);
                  await setCustomized(workspaceId, next);
                });
              }}
            />
          }
        />
      </SettingsGroup>
      {isCustomized ? <AppearanceSettings scope={workspaceId} /> : null}
    </>
  );
}
