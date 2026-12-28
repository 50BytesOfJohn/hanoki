import type { ProviderInfo } from "@shared/ipc";

/**
 * The provider that wrote a message. Metadata names only the provider's type, which several
 * providers can share, so the model id (`<provider id>:<model>`) decides when there is one.
 */
export function findMessageProvider(
  providers: readonly ProviderInfo[],
  metadata: { provider?: string; model?: string } | undefined,
): ProviderInfo | undefined {
  const { provider: providerId, model: modelId } = metadata ?? {};
  const byModel = providers.find((provider) => modelId?.startsWith(`${provider.id}:`));
  if (byModel) return byModel;

  const byId = providers.find((provider) => provider.id === providerId);
  if (byId) return byId;

  // The provider may have been removed: name another of its type only when there is no doubt.
  const sameType = providers.filter((provider) => provider.catalogId === providerId);
  return !modelId && sameType.length === 1 ? sameType[0] : undefined;
}
