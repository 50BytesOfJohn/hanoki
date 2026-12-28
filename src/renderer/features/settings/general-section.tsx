import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CircleArrowUp02Icon, LinkSquare02Icon, Refresh01Icon } from "@hugeicons/core-free-icons";
import type { GlobalChatSettingsUpdateInput } from "@shared/ipc";

import { Button } from "@hanoki/ui/components/button";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
} from "@hanoki/ui/components/settings";
import { Switch } from "@hanoki/ui/components/switch";
import { updatesApi } from "@/api/updates";
import { useUpdateGlobalChatSettings } from "@/mutations/settings";
import { globalChatSettingsQueryOptions } from "@/queries/settings";
import { selectUpdate, useSystemStore } from "@/stores/system-store";
import { OptionSelect } from "./option-select";

const IS_MAC = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);

const SUBMIT_BEHAVIORS = [
  { id: "enter", label: IS_MAC ? "↵ Return" : "Enter" },
  { id: "mod-enter", label: IS_MAC ? "⌘↵ Command-Return" : "Ctrl+Enter" },
] as const;

const SIDEBAR_VIEW_MODES = [
  { id: "tree", label: "Folders" },
  { id: "activity", label: "Recent activity" },
] as const;

const TABS_POSITIONS = [
  { id: "top", label: "In the top bar" },
  { id: "sidebar", label: "In the sidebar" },
] as const;

const TAB_OPEN_BEHAVIORS = [
  { id: "preview", label: "A preview tab" },
  { id: "new-tab", label: "A new tab" },
  { id: "current-tab", label: "The current tab" },
] as const;

const TAB_INSERT_POSITIONS = [
  { id: "next-to-active", label: "After the current tab" },
  { id: "end", label: "At the end" },
] as const;

const TAB_CLOSE_FOCUSES = [
  { id: "recent", label: "The last one used" },
  { id: "adjacent", label: "The one beside it" },
] as const;

export function GeneralSection() {
  const { data: settings, isPending: isLoading } = useQuery(globalChatSettingsQueryOptions);
  const updateGlobalChatSettings = useUpdateGlobalChatSettings();
  const [error, setError] = useState<string | null>(null);
  const isPending = isLoading || updateGlobalChatSettings.isPending;

  function update(input: GlobalChatSettingsUpdateInput) {
    setError(null);
    updateGlobalChatSettings.mutate(input, {
      onError: (cause) => setError(cause instanceof Error ? cause.message : "That didn't save."),
    });
  }

  return (
    <>
      <SettingsHeader
        title="General"
        description="Preferences that apply across every workspace."
      />

      <SettingsGroup title="Composer">
        <SettingsRow
          title="Keep the composer in view"
          description="The prompt stays at the bottom while you scroll the chat."
          inline
          control={
            <Switch
              aria-label="Keep the composer in view"
              checked={settings?.promptStickyPosition ?? true}
              disabled={isPending}
              onCheckedChange={(checked) => update({ promptStickyPosition: checked })}
            />
          }
        />
        <SettingsRow
          title="Send with"
          description={
            IS_MAC ? "⇧↵ always starts a new line." : "Shift+Enter always starts a new line."
          }
          keywords="enter return submit"
          control={
            <OptionSelect
              label="Send with"
              value={settings?.formSubmitBehavior ?? "enter"}
              options={SUBMIT_BEHAVIORS}
              disabled={isPending}
              onChange={(formSubmitBehavior) => update({ formSubmitBehavior })}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Library">
        <SettingsRow
          title="Show chats as"
          description="Each workspace can change this from the sidebar."
          control={
            <OptionSelect
              label="Show chats as"
              value={settings?.sidebarViewMode ?? "tree"}
              options={SIDEBAR_VIEW_MODES}
              disabled={isPending}
              onChange={(sidebarViewMode) => update({ sidebarViewMode })}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Tabs">
        <SettingsRow
          title="Tab bar"
          description="Open tabs in the top bar, or in the sidebar above the library."
          control={
            <OptionSelect
              label="Tab bar"
              value={settings?.tabsPosition ?? "top"}
              options={TABS_POSITIONS}
              disabled={isPending}
              onChange={(tabsPosition) => update({ tabsPosition })}
            />
          }
        />
        <SettingsRow
          title="A click in the sidebar opens"
          description="A preview tab is reused by your next click until you type, send or double-click it."
          control={
            <OptionSelect
              label="A click in the sidebar opens"
              value={settings?.tabOpenBehavior ?? "preview"}
              options={TAB_OPEN_BEHAVIORS}
              disabled={isPending}
              onChange={(tabOpenBehavior) => update({ tabOpenBehavior })}
            />
          }
        />
        <SettingsRow
          title="New tabs open"
          description="Where a new tab is added in the tab bar."
          control={
            <OptionSelect
              label="New tabs open"
              value={settings?.tabInsertPosition ?? "next-to-active"}
              options={TAB_INSERT_POSITIONS}
              disabled={isPending}
              onChange={(tabInsertPosition) => update({ tabInsertPosition })}
            />
          }
        />
        <SettingsRow
          title="After closing a tab, show"
          description="Which tab takes over when you close the one you're on."
          control={
            <OptionSelect
              label="After closing a tab, show"
              value={settings?.tabCloseFocus ?? "recent"}
              options={TAB_CLOSE_FOCUSES}
              disabled={isPending}
              onChange={(tabCloseFocus) => update({ tabCloseFocus })}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Activity">
        <SettingsRow
          title="Show activity"
          description="Chats that are writing and replies you haven't read, in the title bar."
          inline
          control={
            <Switch
              aria-label="Show activity"
              checked={settings?.activityPanelEnabled ?? true}
              disabled={isPending}
              onCheckedChange={(checked) => update({ activityPanelEnabled: checked })}
            />
          }
        />
      </SettingsGroup>

      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}

      <UpdatesGroup />
    </>
  );
}

const UPDATE_STATUS = {
  unsupported: "Automatic updates are off in this build. New versions are on GitHub.",
  idle: "Hanoki checks for updates in the background and downloads them for you.",
  checking: "Checking for updates…",
  downloading: "Downloading the new version. You can keep working.",
  ready: "Restart to finish installing.",
  error: "The last check didn't work. Hanoki keeps running on this version.",
} as const;

function UpdatesGroup() {
  const update = useSystemStore(selectUpdate);
  const isBusy = update.status === "checking" || update.status === "downloading";

  return (
    <SettingsGroup title="Updates">
      <SettingsRow
        title={`Hanoki ${update.currentVersion}`}
        description={UPDATE_STATUS[update.status]}
        keywords="version update about"
        control={
          update.status === "ready" ? (
            <Button
              variant="primary"
              icon={CircleArrowUp02Icon}
              onClick={() => void updatesApi.install()}
            >
              Restart to update
            </Button>
          ) : update.status === "unsupported" ? (
            <Button icon={LinkSquare02Icon} onClick={() => void updatesApi.openReleases()}>
              Releases
            </Button>
          ) : (
            <Button
              icon={Refresh01Icon}
              aria-disabled={isBusy || undefined}
              onClick={() => {
                if (!isBusy) void updatesApi.check();
              }}
            >
              {update.status === "downloading"
                ? "Downloading…"
                : isBusy
                  ? "Checking…"
                  : "Check now"}
            </Button>
          )
        }
      >
        {update.status === "error" && update.error ? (
          <SettingsMessage tone="error">{update.error}</SettingsMessage>
        ) : null}
      </SettingsRow>
    </SettingsGroup>
  );
}
