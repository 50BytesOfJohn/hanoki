import { useNavigate, useSearch } from "@tanstack/react-router";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Where Settings is open (DECISIONS.md, Settings · the container): one address per section, kept in
 * the `settings` search parameter, so links, restarts and tests reach it without a route of its own.
 *
 * general · appearance · sumi · refine · refine/new · refine/<id> · web · tools · tools/new · tools/<id> · marketplace · marketplace/<pluginId> · workspaces · workspaces/new · workspaces/<id> ·
 * workspaces/<id>/appearance · providers/new · providers/new/<catalogId> · providers/<id>
 */
export type SettingsAddress = string;

export const DEFAULT_SETTINGS_ADDRESS = "general";

interface LastSectionState {
  last: SettingsAddress;
  remember: (address: SettingsAddress) => void;
}

/** ⌘, and the rail's button open the last section shown. */
const useLastSettingsSection = create<LastSectionState>()(
  persist(
    (set) => ({
      last: DEFAULT_SETTINGS_ADDRESS,
      remember: (last) => set({ last }),
    }),
    { name: "settings-last-section", version: 1 },
  ),
);

export function useSettingsAddress(): SettingsAddress | null {
  return useSearch({ strict: false, select: (search) => search.settings ?? null });
}

export function useSettingsNavigation() {
  const navigate = useNavigate();

  const go = (address: SettingsAddress | null) => {
    if (address) useLastSettingsSection.getState().remember(address);
    void navigate({
      to: "/chat",
      search: (prev) => ({ ...prev, settings: address ?? undefined }),
      replace: true,
    });
  };

  return {
    /** Opens Settings at `address`, or at the last section shown. */
    open: (address?: SettingsAddress) => go(address ?? useLastSettingsSection.getState().last),
    go,
    close: () => go(null),
  };
}
