import { useQuery } from "@tanstack/react-query";
import type { ProviderModelInfo, SumiModelReference } from "@shared/ipc";
import { clampReasoningEffort, type ReasoningEffort } from "@shared/models/reasoning";

import type { ChatModelSelection } from "@/features/chat/model-picker/use-chat-model-selection";
import { listModelsQueryOptions } from "@/queries/models";

/** The model picker's selection for one of Sumi's helpers, whose model lives in settings. */
export function useSumiModelSelection(
  reference: SumiModelReference | null,
  { onSelect, onEffort }: Record<"onSelect" | "onEffort", (model: SumiModelReference) => void>,
): ChatModelSelection {
  const { data: models = [] } = useQuery(listModelsQueryOptions);
  const model =
    models.find(
      (candidate) =>
        candidate.providerId === reference?.providerId &&
        candidate.providerModelId === reference?.providerModelId,
    ) ?? null;
  const saved = reference?.reasoningEffort ?? null;
  const effort = saved && model?.reasoningEfforts?.includes(saved) ? saved : null;

  // Not the effort last used with the model in a chat: a helper usually needs less.
  // Another model starts with the level closest to this helper's own.
  const getEffortFor = (candidate: ProviderModelInfo) =>
    candidate.id === model?.id
      ? effort
      : effort && clampReasoningEffort(effort, candidate.reasoningEfforts ?? []);

  return {
    model,
    effort,
    getEffortFor,
    selectModel: (
      picked: ProviderModelInfo,
      reasoningEffort: ReasoningEffort | null = getEffortFor(picked),
    ) =>
      onSelect({
        providerId: picked.providerId,
        providerModelId: picked.providerModelId,
        reasoningEffort,
      }),
    setEffort: (reasoningEffort) => {
      if (reference) onEffort({ ...reference, reasoningEffort });
    },
  };
}
