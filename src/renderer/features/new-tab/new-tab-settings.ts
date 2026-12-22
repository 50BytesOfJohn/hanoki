import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import type { ChatSettingsUpdateInput } from "@shared/ipc";

import { resolveModelId } from "@/features/chat/chat-context";
import { useModelSelection } from "@/features/chat/model-picker/use-chat-model-selection";
import { listEnabledModelsQueryOptions, listRecentModelsQueryOptions } from "@/queries/models";

interface NewTabSettingsState {
  /** What was chosen on each new tab for the chat it may become. Not remembered after quitting. */
  byId: Record<string, ChatSettingsUpdateInput>;
  update: (newTabId: string, input: ChatSettingsUpdateInput) => void;
  forget: (newTabId: string) => void;
}

const useNewTabSettingsStore = create<NewTabSettingsState>()((set) => ({
  byId: {},
  update: (newTabId, input) =>
    set((state) => ({
      byId: { ...state.byId, [newTabId]: { ...state.byId[newTabId], ...input } },
    })),
  forget: (newTabId) =>
    set((state) => {
      const { [newTabId]: _forgotten, ...byId } = state.byId;
      return { byId };
    }),
}));

const NOTHING_CHOSEN: ChatSettingsUpdateInput = {};

/** The model, thinking level and tools of a chat that doesn't exist yet. */
export function useNewTabSettings(newTabId: string) {
  const chosen = useNewTabSettingsStore((state) => state.byId[newTabId]) ?? NOTHING_CHOSEN;
  const update = React.useCallback(
    (input: ChatSettingsUpdateInput) => useNewTabSettingsStore.getState().update(newTabId, input),
    [newTabId],
  );
  const forget = React.useCallback(
    () => useNewTabSettingsStore.getState().forget(newTabId),
    [newTabId],
  );

  const { data: models = [], isPending: isModelsPending } = useQuery(listEnabledModelsQueryOptions);
  const { data: recents = [] } = useQuery(listRecentModelsQueryOptions);
  const enabledModelIds = React.useMemo(() => models.map((model) => model.id), [models]);
  // Starts on the model and level that were sent last, as the main process does for any new chat.
  const latest = recents.find((recent) => enabledModelIds.includes(recent.modelId));
  const selection = useModelSelection({
    modelId: resolveModelId(enabledModelIds, chosen.modelId ?? latest?.modelId ?? null),
    savedEffort: chosen.modelConfig
      ? (chosen.modelConfig.reasoningEffort ?? null)
      : (latest?.reasoningEffort ?? null),
    save: update,
  });

  /** What to create the chat with: exactly what the composer shows. */
  const toChatSettings = (): ChatSettingsUpdateInput => ({
    ...chosen,
    ...(selection.model
      ? {
          modelId: selection.model.id,
          modelConfig: { reasoningEffort: selection.effort },
        }
      : {}),
  });

  return {
    chosen,
    update,
    forget,
    selection,
    toChatSettings,
    hasNoModels: !isModelsPending && models.length === 0,
  };
}
