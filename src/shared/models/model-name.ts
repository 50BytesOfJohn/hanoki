/**
 * The one place that decides what a model is called in the app. Anything people read goes
 * through `getModelName` (a known model) or `getModelNameFromId` (only its id is left).
 */

interface NamedModel {
  displayName: string | null;
  providerModelId: string;
}

/** Splits an app model id (`<provider id>:<provider's model id>`); null when it isn't one. */
export function parseModelId(
  modelId: string,
): { providerId: string; providerModelId: string } | null {
  const separator = modelId.indexOf(":");
  if (separator <= 0 || separator === modelId.length - 1) return null;
  return {
    providerId: modelId.slice(0, separator),
    providerModelId: modelId.slice(separator + 1),
  };
}

/** The provider's name for the model, or a readable form of its id when it has none. */
export function getModelName({ displayName, providerModelId }: NamedModel): string {
  const name = displayName?.trim();
  // Providers that report no names have the id stored in the name's place.
  return name && name !== providerModelId ? name : formatProviderModelId(providerModelId);
}

/** A readable name for a model that is no longer listed, e.g. one that wrote an old reply. */
export function getModelNameFromId(modelId: string): string {
  return formatProviderModelId(parseModelId(modelId)?.providerModelId ?? modelId);
}

/** Words whose casing can't be guessed. */
const WORDS = new Map(
  [
    "AI",
    "ChatGPT",
    "DeepSeek",
    "GLM",
    "GPT",
    "IT",
    "LFM",
    "MiMo",
    "MiniMax",
    "MoE",
    "OCR",
    "OLMo",
    "OSS",
    "RP",
    "TEE",
    "TTS",
    "VL",
  ].map((word) => [word.toLowerCase(), word]),
);

/**
 * "anthropic/claude-opus-5-6" → "Claude Opus 5.6", "openai/gpt-5.4:free" → "GPT-5.4 (free)".
 * Ids that already carry capitals ("zai-org/GLM-5.3") were named by a person, so only the
 * author is dropped.
 */
export function formatProviderModelId(providerModelId: string): string {
  const id = providerModelId.trim();
  const path = id.slice(id.lastIndexOf("/") + 1);
  const [base = "", ...tags] = path.split(":");
  const tag = tags.join(":");
  const name = /[A-Z]/.test(base) ? base : formatSlug(base);
  if (!name) return id;
  return tag && tag !== "latest" ? `${name} (${tag})` : name;
}

function formatSlug(slug: string): string {
  return (
    slug
      // A version split by a hyphen: "opus-5-6", "k3-1". Dates ("05-06", "2024-11-20") stay.
      .replace(/(^|[-_])([a-z]?[1-9]\d?)-(\d)(?=$|[-_])/g, "$1$2.$3")
      // Keep a full date in one piece.
      .replace(/(\d{4})-(\d{2})-(\d{2})(?=$|[-_])/g, "$1\u2011$2\u2011$3")
      .split(/[-_\s]+/)
      .filter(Boolean)
      .map(formatWord)
      .join(" ")
      .replaceAll("\u2011", "-")
      .replace(/\bGPT (?=\d)/g, "GPT-")
  );
}

function formatWord(word: string): string {
  const known = WORDS.get(word);
  if (known) return known;
  // Sizes: "27b", "a35b", "32k".
  if (/^[a-z]?\d+(\.\d+)?[bkmt]$/.test(word)) return word.toUpperCase();
  // OpenAI writes its o-series in lower case.
  if (/^o\d$/.test(word)) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}
