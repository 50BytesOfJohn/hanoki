import type { ProviderId } from "../providers/catalog";
import { getModelInputModalities } from "./model-details";

export interface ModelFileSupport {
  /** False only when it's certain; a provider that doesn't say gets the image and may refuse it. */
  images: boolean;
  /** Takes the PDF itself, with its layout and pictures. Otherwise its text is sent. */
  pdf: boolean;
}

/** Providers whose AI SDK package and API take a PDF inside the request. */
const PDF_PROVIDERS: ReadonlySet<ProviderId> = new Set([
  "anthropic",
  "google",
  "mistral",
  "openai",
]);

/** OpenAI lists its models without saying what they take; these older ones are text only. */
const OPENAI_TEXT_ONLY = /^(gpt-3\.5|gpt-4($|-\d{4}|-turbo-preview)|o1-mini|o1-preview|o3-mini)/;

export function getModelFileSupport(
  providerId: ProviderId,
  providerModelId: string,
  metadata: Record<string, unknown> | null | undefined,
): ModelFileSupport {
  if (providerId === "openai" && OPENAI_TEXT_ONLY.test(providerModelId)) {
    return { images: false, pdf: false };
  }
  const modalities = getModelInputModalities(metadata);
  const images = modalities?.has("image") ?? true;
  // OpenRouter would run a paid parser for models that don't take files themselves.
  if (providerId === "openrouter") return { images, pdf: modalities?.has("file") ?? false };
  return { images, pdf: PDF_PROVIDERS.has(providerId) && images };
}

/**
 * What a tool may open for the model. A model that isn't known to see pictures gets none: unlike a
 * file the user adds, one a tool opened would make a text-only model refuse the whole chat.
 */
export function getToolFileSupport(
  providerId: ProviderId,
  providerModelId: string,
  metadata: Record<string, unknown> | null | undefined,
): ModelFileSupport {
  const support = getModelFileSupport(providerId, providerModelId, metadata);
  const inResult = getToolResultFileSupport(providerId, providerModelId, metadata);
  // Google doesn't say, but its chat models all see pictures.
  const isKnown = providerId === "google" || getModelInputModalities(metadata) !== null;
  return isKnown ? support : inResult;
}

/**
 * Which files a tool result itself can hold. Elsewhere the AI SDK, or the provider, turns them into
 * text: a picture as thousands of tokens of base64. OpenRouter passes pictures on to the same models.
 */
export function getToolResultFileSupport(
  providerId: ProviderId,
  providerModelId: string,
  metadata: Record<string, unknown> | null | undefined,
): ModelFileSupport {
  const support = getModelFileSupport(providerId, providerModelId, metadata);
  if (providerId === "openrouter") {
    const takesPictures = /^~?(anthropic\/|openai\/|google\/gemini-([3-9]|\d\d))/.test(
      providerModelId,
    );
    return { images: support.images && takesPictures, pdf: false };
  }
  const takesFiles =
    providerId === "anthropic" ||
    providerId === "openai" ||
    providerId === "codex" ||
    (providerId === "google" && /^(models\/)?gemini-([3-9]|\d\d)/.test(providerModelId));
  return takesFiles ? support : { images: false, pdf: false };
}
