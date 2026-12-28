import { useQuery } from "@tanstack/react-query";

import { listModelsQueryOptions } from "@/queries/models";
import { listProviderModelsQueryOptions } from "@/queries/providers";
import type { ProviderModelInfo } from "@shared/ipc";
import { getModelName, getModelNameFromId, parseModelId } from "@shared/models/model-name";

/**
 * What to call the model with this app id (`<provider id>:<model>`). Models a provider has
 * retired keep their name; ones whose provider was removed get a readable name from the id.
 * Null only without an id.
 */
export function useModelName(modelId: string | null | undefined): string | null {
  const selectName = (models: ProviderModelInfo[]) => {
    const model = models.find((candidate) => candidate.id === modelId);
    return model ? getModelName(model) : null;
  };
  const active = useQuery({
    ...listModelsQueryOptions,
    enabled: Boolean(modelId),
    select: selectName,
  });
  const providerId = modelId ? parseModelId(modelId)?.providerId : undefined;
  // The app-wide list has active models only; the provider's own also has retired ones.
  const retired = useQuery({
    ...listProviderModelsQueryOptions(providerId ?? ""),
    enabled: Boolean(providerId) && active.data === null,
    select: selectName,
  });

  if (!modelId) return null;
  return active.data ?? retired.data ?? getModelNameFromId(modelId);
}
