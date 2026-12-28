import { getSupportedProviderById } from "./catalog";

export const PROVIDER_NAME_MAX_LENGTH = 64;

type ParseProviderNameResult = { ok: true; value: string } | { ok: false; error: string };

export function parseProviderName(input: string): ParseProviderNameResult {
  const value = input.trim();
  if (!value) return { ok: false, error: "Enter a name." };
  if (value.length > PROVIDER_NAME_MAX_LENGTH) {
    return { ok: false, error: `Use ${PROVIDER_NAME_MAX_LENGTH} characters or fewer.` };
  }
  return { ok: true, value };
}

/** What a type of provider is called ("openrouter" → "OpenRouter"); null for an unknown one. */
export function getProviderTypeName(catalogId: string | null | undefined): string | null {
  return (catalogId && getSupportedProviderById(catalogId)?.name) || null;
}
