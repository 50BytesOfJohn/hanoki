import { generateText } from "ai";
import type { SumiModelReference } from "@shared/ipc";
import { getModelReasoningEfforts, type ReasoningEffort } from "@shared/models/reasoning";
import { getModelTemperatureMax } from "@shared/models/temperature";
import type { ProviderId } from "@shared/providers/catalog";
import { getModelById } from "../../models/repository";
import { getProviderById } from "../../providers/repository";
import { resolveProviderRuntimeContext } from "../../providers/runtime-config";
import { createLanguageModel } from "../providers/language-model-factory";
import { buildReasoningProviderOptions } from "../providers/reasoning-provider-options";

export interface ResolvedSumiModel {
  providerId: string;
  providerModelId: string;
  /** Null leaves thinking to the model's own default. */
  reasoningEffort: ReasoningEffort | null;
}

const LIGHT_EFFORTS: readonly ReasoningEffort[] = ["none", "minimal", "low"];

type SumiLanguageModel = Parameters<typeof generateText>[0]["model"];

export function resolveConfiguredSumiModel(
  configuredModel: SumiModelReference | null,
): ResolvedSumiModel | null {
  if (!configuredModel) {
    return null;
  }

  const storedModel = getModelById(
    `${configuredModel.providerId}:${configuredModel.providerModelId}`,
  );
  if (storedModel && storedModel.lifecycleStatus !== "active") {
    return null;
  }

  return {
    providerId: configuredModel.providerId,
    providerModelId: configuredModel.providerModelId,
    reasoningEffort: configuredModel.reasoningEffort ?? null,
  };
}

export async function createSumiLanguageModel(
  modelTarget: ResolvedSumiModel,
): Promise<SumiLanguageModel | null> {
  const provider = getProviderById(modelTarget.providerId);
  if (!provider) {
    return null;
  }

  try {
    const providerRuntime = await resolveProviderRuntimeContext(provider);
    return await createLanguageModel({
      providerRow: provider,
      providerRuntime,
      providerModelId: modelTarget.providerModelId,
    });
  } catch {
    return null;
  }
}

export function sumiModelAcceptsTemperature(modelTarget: ResolvedSumiModel): boolean {
  const provider = getProviderById(modelTarget.providerId);
  if (!provider) {
    return false;
  }

  const storedModel = getModelById(`${modelTarget.providerId}:${modelTarget.providerModelId}`);
  return getModelTemperatureMax(provider.catalogId as ProviderId, storedModel?.metadata) !== null;
}

/**
 * Keeps thinking as light as the model allows for a short task when the user left
 * it on "Default". Only trusts what the model's own metadata says, since some models
 * reject a request that disables thinking; the rest keep their default.
 */
export function withLightestThinking(modelTarget: ResolvedSumiModel): ResolvedSumiModel {
  if (modelTarget.reasoningEffort) return modelTarget;

  const metadata = getModelById(
    `${modelTarget.providerId}:${modelTarget.providerModelId}`,
  )?.metadata;
  const reasoning = metadata?.["reasoning"] as
    | { mandatory?: unknown; supported_efforts?: unknown }
    | null
    | undefined;
  const supported = reasoning?.supported_efforts;
  if (Array.isArray(supported)) {
    const lightest = LIGHT_EFFORTS.find((effort) => supported.includes(effort)) ?? null;
    return { ...modelTarget, reasoningEffort: lightest };
  }
  return reasoning?.mandatory === false ? { ...modelTarget, reasoningEffort: "none" } : modelTarget;
}

/**
 * The thinking part of a Sumi request, with its output limit. Without an effort the
 * request is the same as before there was one. With one the limit goes: most providers
 * count thinking towards it, and some models think a little even when told not to, so
 * a limit sized for the answer could cut it off.
 */
export function getSumiReasoningSettings(modelTarget: ResolvedSumiModel, maxOutputTokens?: number) {
  const { providerId, providerModelId, reasoningEffort } = modelTarget;
  const provider = reasoningEffort ? getProviderById(providerId) : null;
  if (!reasoningEffort || !provider) {
    return { maxOutputTokens };
  }

  // The provider may have changed what the model offers since the effort was picked.
  const catalogId = provider.catalogId as ProviderId;
  const metadata = getModelById(`${providerId}:${providerModelId}`)?.metadata;
  if (!getModelReasoningEfforts(catalogId, metadata).includes(reasoningEffort)) {
    return { maxOutputTokens };
  }

  return {
    reasoning: reasoningEffort,
    providerOptions: buildReasoningProviderOptions(catalogId, reasoningEffort),
  };
}
