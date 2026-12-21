import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileExportIcon, FileImportIcon } from "@hugeicons/core-free-icons";
import type { WorkspaceInfo } from "@shared/ipc";
import { CHAT_TREE_FOLDER_PLACEMENTS, CHAT_TREE_SORT_ORDERS } from "@shared/chat/chat-tree-sort";
import { parseWorkspaceName } from "@shared/workspace/workspace-name";
import { WORKSPACE_ORB_COLORS } from "@shared/workspace/workspace-orb-colors";

import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
} from "@hanoki/ui/components/settings";
import { useChatTreeSort } from "@/features/chat/use-chat-tree-sort";
import { WorkspaceOrb } from "@/features/workspace/workspace-orb";
import { useExportMarkdownNotesFolder, useImportMarkdownNotesFolder } from "@/mutations/markdown";
import { useCreateWorkspace, useUpdateWorkspace } from "@/mutations/workspaces";
import { findWorkspaceById, listWorkspacesQueryOptions } from "@/queries/workspaces";
import { cn } from "cn";
import { OptionSelect } from "./option-select";
import { useSettingsDirty } from "./settings-dirty";
import { useSettingsNavigation } from "./settings-address";
import { SectionNotFound } from "./section-not-found";

export function WorkspaceSection({ workspaceId }: { workspaceId: string }) {
  const { data: workspaces, isPending } = useQuery(listWorkspacesQueryOptions);
  const workspace = findWorkspaceById(workspaces, workspaceId);

  if (!workspace) return isPending ? null : <SectionNotFound what="This workspace" />;

  return (
    <>
      <SettingsHeader
        leading={<WorkspaceOrb color={workspace.color} size="md" />}
        title={workspace.name}
        description="A workspace keeps its chats, notes and files apart from the others."
      />
      <SettingsGroup title="Name and orb">
        <NameRow key={`${workspace.id}:${workspace.name}`} workspace={workspace} />
        <OrbRow key={`${workspace.id}:${workspace.color}`} workspace={workspace} />
      </SettingsGroup>
      <SettingsGroup title="Library">
        <SortRows workspaceId={workspace.id} />
      </SettingsGroup>
      <SettingsGroup title="Notes as files">
        <NotesFolderRows workspaceId={workspace.id} />
      </SettingsGroup>
    </>
  );
}

function NameRow({ workspace }: { workspace: WorkspaceInfo }) {
  const updateWorkspace = useUpdateWorkspace();
  const [value, setValue] = useState(workspace.name);
  const [error, setError] = useState<string | null>(null);

  async function commit() {
    const parsed = parseWorkspaceName(value);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    if (parsed.value === workspace.name) {
      setValue(parsed.value);
      return;
    }
    try {
      const updated = await updateWorkspace.mutateAsync({ id: workspace.id, name: parsed.value });
      setValue(updated.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The name didn't save.");
    }
  }

  return (
    <SettingsRow
      title="Name"
      htmlFor="workspace-name"
      description="Shown in the rail and the workspace menu."
      control={
        <Input
          id="workspace-name"
          className="w-55"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          value={value}
          disabled={updateWorkspace.isPending}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape" && value !== workspace.name) {
              event.stopPropagation();
              setValue(workspace.name);
              setError(null);
            }
          }}
        />
      }
    >
      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </SettingsRow>
  );
}

function OrbRow({ workspace }: { workspace: WorkspaceInfo }) {
  const updateWorkspace = useUpdateWorkspace();
  const [selected, setSelected] = useState<string | undefined>(workspace.color);
  const [error, setError] = useState<string | null>(null);

  async function choose(hex: string) {
    setError(null);
    setSelected(hex);
    try {
      const updated = await updateWorkspace.mutateAsync({ id: workspace.id, color: hex });
      setSelected(updated.color);
    } catch (cause) {
      setSelected(workspace.color);
      setError(cause instanceof Error ? cause.message : "The orb didn't save.");
    }
  }

  return (
    <SettingsRow
      title="Orb"
      description="This workspace's colour across the app."
      keywords="colour color"
    >
      <div role="radiogroup" aria-label="Orb" className="flex flex-wrap gap-2">
        {WORKSPACE_ORB_COLORS.map((color) => {
          const isSelected = selected?.toLowerCase() === color.hex.toLowerCase();
          return (
            <button
              key={color.hex}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={color.label}
              title={color.label}
              disabled={updateWorkspace.isPending}
              onClick={() => void choose(color.hex)}
              className={cn(
                "group/orb rounded-full p-1 outline-0 outline-offset-1 outline-hk-ring focus-visible:outline-2 disabled:opacity-42",
                isSelected ? "bg-hk-active" : "hover:bg-hk-hover",
              )}
            >
              <WorkspaceOrb color={color.hex} size="sm" />
            </button>
          );
        })}
      </div>
      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </SettingsRow>
  );
}

function SortRows({ workspaceId }: { workspaceId: string }) {
  const { sortOrder, folderPlacement, isPending, setSortOrder, setFolderPlacement } =
    useChatTreeSort(workspaceId);

  return (
    <>
      <SettingsRow
        title="Sort chats by"
        description="For folders. Recent activity is always newest first."
        control={
          <OptionSelect
            label="Sort chats by"
            value={sortOrder}
            options={CHAT_TREE_SORT_ORDERS}
            disabled={isPending}
            onChange={setSortOrder}
          />
        }
      />
      <SettingsRow
        title="Folders"
        description="Where folders sit among the chats."
        keywords="folder placement"
        control={
          <OptionSelect
            label="Folders"
            value={folderPlacement}
            options={CHAT_TREE_FOLDER_PLACEMENTS}
            disabled={isPending}
            onChange={setFolderPlacement}
          />
        }
      />
    </>
  );
}

function NotesFolderRows({ workspaceId }: { workspaceId: string }) {
  const exportNotes = useExportMarkdownNotesFolder();
  const importNotes = useImportMarkdownNotesFolder();
  const isBusy = exportNotes.isPending || importNotes.isPending;

  return (
    <>
      <SettingsRow
        title="Export notes"
        description="Saves this workspace's notes as Markdown files in a new folder. A copy, not kept in step. Chats and terminals stay out."
        keywords="markdown"
        control={
          <Button
            icon={FileExportIcon}
            aria-disabled={isBusy || undefined}
            onClick={() => (isBusy ? undefined : exportNotes.mutateAsync({ workspaceId }))}
          >
            Export…
          </Button>
        }
      />
      <SettingsRow
        title="Import notes"
        description="Makes new notes from a folder of Markdown files. Importing again makes copies; nothing is overwritten."
        keywords="markdown"
        control={
          <Button
            icon={FileImportIcon}
            aria-disabled={isBusy || undefined}
            onClick={() => (isBusy ? undefined : importNotes.mutateAsync({ workspaceId }))}
          >
            Import…
          </Button>
        }
      />
    </>
  );
}

export function NewWorkspaceSection() {
  const { go } = useSettingsNavigation();
  const createWorkspace = useCreateWorkspace();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  useSettingsDirty(name.trim().length > 0 && !createWorkspace.isSuccess);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseWorkspaceName(name);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    try {
      const created = await createWorkspace.mutateAsync(parsed.value);
      go(`workspaces/${created.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The workspace wasn't made.");
    }
  }

  return (
    <>
      <SettingsHeader
        title="New workspace"
        description="A workspace keeps its chats, notes and files apart from the others."
      />
      <form noValidate onSubmit={(event) => void create(event)}>
        <SettingsGroup>
          <SettingsRow
            title="Name"
            htmlFor="new-workspace-name"
            description="Up to 64 characters. You can change it later."
            control={
              <Input
                id="new-workspace-name"
                className="w-55"
                autoComplete="off"
                autoFocus
                placeholder="Writing"
                aria-invalid={error ? true : undefined}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                }}
              />
            }
          >
            {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
          </SettingsRow>
        </SettingsGroup>
        <div className="mt-4 flex justify-end">
          <Button type="submit" variant="primary">
            Make workspace
          </Button>
        </div>
      </form>
    </>
  );
}
