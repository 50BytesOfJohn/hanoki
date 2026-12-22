import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChatSettingsUpdateInput } from "@shared/ipc";

/** Closed tabs leave theirs behind, so only the latest are kept. */
const KEPT_TABS = 20;

interface NewTabSettingsState {
  /** What was set on each new tab for the chat it may become. */
  byId: Record<string, ChatSettingsUpdateInput>;
  update: (newTabId: string, input: ChatSettingsUpdateInput) => void;
  forget: (newTabId: string) => void;
}

export const useNewTabSettingsStore = create<NewTabSettingsState>()(
  persist(
    (set) => ({
      byId: {},
      update: (newTabId, input) =>
        set((state) => {
          const { [newTabId]: current, ...others } = state.byId;
          const next = { ...current, ...input };
          // Temperature and thinking are set apart, so one must not drop the other.
          if (input.modelConfig) {
            next.modelConfig = { ...current?.modelConfig, ...input.modelConfig };
          }
          return {
            byId: Object.fromEntries(
              [...Object.entries(others), [newTabId, next] as const].slice(-KEPT_TABS),
            ),
          };
        }),
      forget: (newTabId) =>
        set((state) => {
          const { [newTabId]: _forgotten, ...byId } = state.byId;
          return { byId };
        }),
    }),
    { name: "new-tab-settings", version: 1, partialize: ({ byId }) => ({ byId }) },
  ),
);

/** A system prompt is writing too: a new tab that has one is no longer blank. */
export function hasNewTabSystemPrompt(newTabId: string): boolean {
  return Boolean(useNewTabSettingsStore.getState().byId[newTabId]?.systemPrompt?.trim());
}
