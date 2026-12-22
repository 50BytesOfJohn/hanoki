import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { ChatSettingsUpdateInput } from "@shared/ipc";

import { resolveModelId } from "@/features/chat/chat-context";
import { useModelSelection } from "@/features/chat/model-picker/use-chat-model-selection";
import { listEnabledModelsQueryOptions, listRecentModelsQueryOptions } from "@/queries/models";
import { useNewTabSettingsStore } from "@/stores/new-tab-settings-store";

const NOTHING_CHOSEN: ChatSettingsUpdateInput = {};

/** The model, system prompt, tools and the rest of a chat that doesn't exist yet. */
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
    savedEffort:
      chosen.modelConfig?.reasoningEffort === undefined
        ? (latest?.reasoningEffort ?? null)
        : chosen.modelConfig.reasoningEffort,
    save: update,
  });

  /** What to create the chat with: exactly what the composer shows. */
  const toChatSettings = (): ChatSettingsUpdateInput => ({
    ...chosen,
    ...(selection.model
      ? {
          modelId: selection.model.id,
          modelConfig: { ...chosen.modelConfig, reasoningEffort: selection.effort },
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
