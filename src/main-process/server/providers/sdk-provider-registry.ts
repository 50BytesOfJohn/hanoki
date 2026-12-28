import type { LanguageModelV4, SharedV4ProviderOptions } from "@ai-sdk/provider";
import type { LanguageModel } from "ai";
import { getProviderTypeName } from "@shared/providers/provider-name";
import type { ProviderBalance } from "@shared/ipc";
import type { ProviderId } from "@shared/providers/catalog";
import {
  SAYGM_API_ORIGIN,
  getSayGmApiRoute,
  getSayGmReasoningEfforts,
  parseSayGmCreditBalance,
} from "@shared/providers/saygm";
import type { SyncProviderModelInput } from "../../models/repository";

type ActiveModelLifecycleStatus = SyncProviderModelInput["lifecycleStatus"];
export type ApiKeyProviderId = Exclude<ProviderId, "ollama" | "codex" | "openai-compatible">;

export interface ProviderRequestSpec {
  url: string;
  init: RequestInit;
  timeoutMs?: number;
}

interface SdkProviderRegistryEntry {
  createLanguageModel: (apiKey: string, providerModelId: string) => Promise<LanguageModel>;
  buildModelsRequest: (apiKey: string) => ProviderRequestSpec;
  /** A public catalog fetched beside the model list to fill in what that list leaves out. */
  buildCatalogRequest?: () => ProviderRequestSpec;
  /** `catalogBody` is absent during credential tests and when the catalog fetch failed. */
  parseModels: (body: unknown, catalogBody?: unknown) => SyncProviderModelInput[];
  /**
   * For prepaid providers that report the key's remaining credit. Null when this
   * key isn't allowed to see it.
   */
  fetchBalance?: (apiKey: string, fetchJson: FetchProviderJson) => Promise<ProviderBalance | null>;
}

/** Resolves with the JSON body; a non-2xx answer throws `ProviderHttpError`. */
type FetchProviderJson = (request: ProviderRequestSpec) => Promise<unknown>;

export class ProviderHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ProviderHttpError";
  }
}

export const sdkProviderRegistry = {
  openrouter: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createOpenRouter } = await import("@openrouter/ai-sdk-provider");
      return createOpenRouter({
        apiKey,
        appName: "Hanoki",
        appUrl: "https://hanoki.app",
        headers: { "X-OpenRouter-Categories": "general-chat" },
      })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://openrouter.ai/api/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList(
        "openrouter",
        extractArrayFromResponse(body, ["data"], "OpenRouter"),
        {
          getLifecycleStatus(rawModel) {
            return hasTruthyFlag(rawModel, "deprecated") || hasTruthyFlag(rawModel, "archived")
              ? "deprecated"
              : "active";
          },
        },
      );
    },
    fetchBalance: fetchOpenRouterBalance,
  },
  openai: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createOpenAI } = await import("@ai-sdk/openai");
      return createOpenAI({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.openai.com/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList("openai", extractArrayFromResponse(body, ["data"], "OpenAI"));
    },
  },
  anthropic: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createAnthropic } = await import("@ai-sdk/anthropic");
      return createAnthropic({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return {
        url: "https://api.anthropic.com/v1/models",
        init: {
          method: "GET",
          headers: {
            Accept: "application/json",
            "anthropic-version": "2023-06-01",
            "x-api-key": apiKey,
          },
        },
      };
    },
    parseModels(body) {
      return normalizeModelList(
        "anthropic",
        extractArrayFromResponse(body, ["data"], "Anthropic"),
        {
          getDisplayName(rawModel, providerModelId) {
            return (
              readTrimmedString(rawModel.name) ??
              readTrimmedString(rawModel.display_name) ??
              providerModelId
            );
          },
        },
      );
    },
  },
  google: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createGoogle } = await import("@ai-sdk/google");
      return createGoogle({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return {
        url: "https://generativelanguage.googleapis.com/v1beta/models",
        init: {
          method: "GET",
          headers: {
            Accept: "application/json",
            "x-goog-api-key": apiKey,
          },
        },
      };
    },
    parseModels(body) {
      return normalizeModelList(
        "google",
        extractArrayFromResponse(body, ["models"], "Google Generative AI"),
        {
          getProviderModelId(rawModel) {
            const rawName = readTrimmedString(rawModel.name);
            if (!rawName) {
              return null;
            }

            return rawName.startsWith("models/") ? rawName.slice("models/".length) : rawName;
          },
          getDisplayName(rawModel, providerModelId) {
            return readTrimmedString(rawModel.displayName) ?? providerModelId;
          },
          include(rawModel) {
            const supportedGenerationMethods = readStringArray(rawModel.supportedGenerationMethods);
            return (
              supportedGenerationMethods.length === 0 ||
              supportedGenerationMethods.includes("generateContent")
            );
          },
        },
      );
    },
  },
  groq: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createGroq } = await import("@ai-sdk/groq");
      return createGroq({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.groq.com/openai/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList("groq", extractArrayFromResponse(body, ["data"], "Groq"));
    },
  },
  xai: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createXai } = await import("@ai-sdk/xai");
      return createXai({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.x.ai/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList("xai", extractArrayFromResponse(body, ["data"], "xAI"));
    },
  },
  mistral: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createMistral } = await import("@ai-sdk/mistral");
      return createMistral({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.mistral.ai/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList("mistral", extractArrayFromResponse(body, ["data"], "Mistral"), {
        getLifecycleStatus(rawModel) {
          return hasTruthyFlag(rawModel, "archived") ? "deprecated" : "active";
        },
      });
    },
  },
  togetherai: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createTogetherAI } = await import("@ai-sdk/togetherai");
      return createTogetherAI({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.together.xyz/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList(
        "togetherai",
        extractArrayFromResponse(body, ["data"], "Together AI"),
      );
    },
  },
  deepseek: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createDeepSeek } = await import("@ai-sdk/deepseek");
      return createDeepSeek({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://api.deepseek.com/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList("deepseek", extractArrayFromResponse(body, ["data"], "DeepSeek"));
    },
    async fetchBalance(apiKey, fetchJson) {
      const body = await fetchJson(
        buildBearerRequest("https://api.deepseek.com/user/balance", apiKey),
      );
      return parseDeepSeekBalance(body);
    },
  },
  cohere: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createCohere } = await import("@ai-sdk/cohere");
      return createCohere({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest(
        "https://api.cohere.com/v1/models?page_size=1000&endpoint=chat",
        apiKey,
      );
    },
    parseModels(body) {
      return normalizeModelList("cohere", extractArrayFromResponse(body, ["models"], "Cohere"), {
        getProviderModelId(rawModel) {
          return readTrimmedString(rawModel.name);
        },
        getDisplayName(rawModel, providerModelId) {
          return providerModelId;
        },
        getLifecycleStatus(rawModel) {
          return hasTruthyFlag(rawModel, "is_deprecated") ? "deprecated" : "active";
        },
      });
    },
  },
  huggingface: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createHuggingFace } = await import("@ai-sdk/huggingface");
      return createHuggingFace({ apiKey })(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest("https://router.huggingface.co/v1/models", apiKey);
    },
    parseModels(body) {
      return normalizeModelList(
        "huggingface",
        extractArrayFromResponse(body, ["data"], "Hugging Face"),
      );
    },
  },
  featherless: {
    async createLanguageModel(apiKey, providerModelId) {
      const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
      return createOpenAICompatible({
        name: "featherless",
        baseURL: "https://api.featherless.ai/v1",
        apiKey,
        includeUsage: true,
      }).chatModel(providerModelId);
    },
    buildModelsRequest(apiKey) {
      // Without paging params Featherless returns the whole catalog (20k+ models, ~7 MB)
      // in one response, so allow longer than the default timeout.
      // Featherless answers 404 to Node's default `User-Agent: node`, so send our own.
      return {
        ...buildBearerRequest("https://api.featherless.ai/v1/models", apiKey, {
          "User-Agent": "Hanoki",
        }),
        timeoutMs: 60_000,
      };
    },
    parseModels(body) {
      return normalizeModelList(
        "featherless",
        extractArrayFromResponse(body, ["data"], "Featherless"),
        {
          include(rawModel) {
            // Skip text-to-speech and classifier models; they can't chat.
            const features = rawModel.features;
            if (!features || typeof features !== "object") {
              return true;
            }

            // SAFETY: checked above that `features` is a non-null object.
            const featureFlags = features as Record<string, unknown>;
            return (
              !hasTruthyFlag(featureFlags, "audio_output") &&
              !hasTruthyFlag(featureFlags, "classifier")
            );
          },
        },
      );
    },
  },
  outrun: {
    async createLanguageModel(apiKey, providerModelId) {
      // Claude speaks Anthropic Messages natively there; over Chat Completions the
      // cheaper "-2" routes reject `reasoning_effort` and thinking never comes back.
      if (providerModelId.startsWith("claude-")) {
        const { createAnthropic } = await import("@ai-sdk/anthropic");
        return createAnthropic({ apiKey, baseURL: OUTRUN_API_URL })(providerModelId);
      }

      const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
      return createOpenAICompatible({
        name: "outrun",
        baseURL: OUTRUN_API_URL,
        apiKey,
        includeUsage: true,
      }).chatModel(providerModelId);
    },
    buildModelsRequest(apiKey) {
      return buildBearerRequest(`${OUTRUN_API_URL}/models`, apiKey);
    },
    buildCatalogRequest() {
      return {
        url: "https://api.outrun.to/pricing",
        init: { method: "GET", headers: { Accept: "application/json" } },
      };
    },
    parseModels(body, catalogBody?: unknown) {
      return parseOutrunModels(body, catalogBody);
    },
    async fetchBalance(apiKey, fetchJson) {
      const body = readRecord(
        await fetchJson(buildBearerRequest(`${OUTRUN_API_URL}/account`, apiKey)),
      );
      return {
        balance: readAmount(body?.credit, "Outrun"),
        currency: readTrimmedString(body?.currency) ?? "USD",
        spent: null,
      };
    },
  },
  saygm: {
    createLanguageModel(apiKey, providerModelId) {
      return createSayGmLanguageModel(apiKey, providerModelId, undefined);
    },
    buildModelsRequest(apiKey) {
      // The catalog is public, but a bad key still gets a 401, which the credential test needs.
      return buildBearerRequest(`${SAYGM_API_ORIGIN}/v1/models`, apiKey);
    },
    parseModels(body) {
      return parseSayGmModels(body);
    },
    async fetchBalance(apiKey, fetchJson) {
      const body = await fetchJson(buildBearerRequest(`${SAYGM_API_ORIGIN}/v1/credits`, apiKey));
      return { ...parseSayGmCreditBalance(body), currency: "USD" };
    },
  },
} satisfies Record<ApiKeyProviderId, SdkProviderRegistryEntry>;

/**
 * Each SayGM model goes over the format that carries the most of it; see
 * `getSayGmApiRoute`. `metadata` is the stored catalog entry, which names the
 * formats a model accepts.
 */
export async function createSayGmLanguageModel(
  apiKey: string,
  providerModelId: string,
  metadata: Record<string, unknown> | undefined,
): Promise<LanguageModel> {
  const baseURL = `${SAYGM_API_ORIGIN}/v1`;

  switch (getSayGmApiRoute(providerModelId, metadata)) {
    case "messages": {
      const { createAnthropic } = await import("@ai-sdk/anthropic");
      return createAnthropic({ apiKey, baseURL })(providerModelId);
    }
    case "responses": {
      const { createOpenAI } = await import("@ai-sdk/openai");
      // Without a summary request, Responses thinks silently.
      return withDefaultProviderOptions(
        createOpenAI({ apiKey, baseURL }).responses(providerModelId),
        {
          openai: { reasoningSummary: "auto" },
        },
      );
    }
    case "gemini": {
      const { createGoogle } = await import("@ai-sdk/google");
      // SayGM drops thought text today; asking costs nothing and shows it if that changes.
      return withDefaultProviderOptions(
        createGoogle({ apiKey, baseURL: `${SAYGM_API_ORIGIN}/v1beta` })(providerModelId),
        { google: { thinkingConfig: { includeThoughts: true } } },
      );
    }
    default: {
      const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
      return createOpenAICompatible({
        name: "saygm",
        baseURL,
        apiKey,
        includeUsage: true,
      }).chatModel(providerModelId);
    }
  }
}

async function withDefaultProviderOptions(
  model: LanguageModelV4,
  providerOptions: SharedV4ProviderOptions,
): Promise<LanguageModel> {
  const { defaultSettingsMiddleware, wrapLanguageModel } = await import("ai");
  return wrapLanguageModel({
    model,
    middleware: defaultSettingsMiddleware({ settings: { providerOptions } }),
  });
}

/** USD per million tokens, in billionths of a dollar. */
const NANO_USD_PER_MTOK_TO_USD_PER_TOKEN = 1e-15;

/**
 * `/v1/models` lists image and video models too; only those with a chat
 * format are kept. Prices are stored the OpenRouter way (USD per token) so
 * the picker shows them and replies get a cost estimate when the billed
 * cost is missing.
 */
function parseSayGmModels(body: unknown): SyncProviderModelInput[] {
  const rawModels: Record<string, unknown>[] = [];

  for (const rawEntry of extractArrayFromResponse(body, ["data"], "SayGM")) {
    const rawModel = readRecord(rawEntry);
    const id = readTrimmedString(rawModel?.id);
    if (!rawModel || !id || rawModel.available === false) {
      continue;
    }
    if (getSayGmApiRoute(id, rawModel) === null) {
      continue;
    }

    const dimensions = readRecord(readRecord(rawModel.pricing)?.dimensions);
    const perToken = (key: string) => {
      const value = dimensions?.[key];
      return typeof value === "number" ? value * NANO_USD_PER_MTOK_TO_USD_PER_TOKEN : undefined;
    };
    const capabilities = readRecord(rawModel.capabilities);

    rawModels.push({
      ...rawModel,
      // Keep the catalog's own price block; `pricing` is what the app reads.
      saygm_pricing: rawModel.pricing,
      pricing: {
        prompt: perToken("input_per_mtok_ndollars"),
        completion: perToken("output_per_mtok_ndollars"),
        input_cache_read: perToken("cache_read_per_mtok_ndollars"),
      },
      supported_parameters: [
        ...(capabilities?.tools === true ? ["tools"] : []),
        ...(getSayGmReasoningEfforts(rawModel).length > 0 ? ["reasoning"] : []),
      ],
    });
  }

  return normalizeModelList("saygm", rawModels, {
    getDisplayName(rawModel, providerModelId) {
      const name = readTrimmedString(rawModel.display_name) ?? providerModelId;
      // "-tee" models run in a confidential enclave and share the plain model's name.
      return rawModel.confidential === true ? `${name} (TEE)` : name;
    },
  });
}

/**
 * A key can carry its own spending cap below the account's credit, so the lower
 * of the two is what is really left. Keys that may not read the account's
 * credits (403, organization members) fall back to the cap.
 */
async function fetchOpenRouterBalance(
  apiKey: string,
  fetchJson: FetchProviderJson,
): Promise<ProviderBalance | null> {
  const [creditsBody, keyBody] = await Promise.all([
    fetchJson(buildBearerRequest("https://openrouter.ai/api/v1/credits", apiKey)).catch(
      (error: unknown) => {
        if (error instanceof ProviderHttpError && error.status === 403) return null;
        throw error;
      },
    ),
    fetchJson(buildBearerRequest("https://openrouter.ai/api/v1/key", apiKey)),
  ]);

  const key = readRecord(readRecord(keyBody)?.data);
  const keyBalance: ProviderBalance | null =
    typeof key?.limit_remaining === "number"
      ? {
          balance: key.limit_remaining,
          currency: "USD",
          spent: typeof key.usage === "number" ? key.usage : null,
        }
      : null;
  if (creditsBody === null) {
    return keyBalance;
  }

  const credits = readRecord(readRecord(creditsBody)?.data);
  const spent = readAmount(credits?.total_usage, "OpenRouter");
  const accountBalance: ProviderBalance = {
    balance: readAmount(credits?.total_credits, "OpenRouter") - spent,
    currency: "USD",
    spent,
  };
  return keyBalance && keyBalance.balance < accountBalance.balance ? keyBalance : accountBalance;
}

/** An account can hold USD and CNY side by side; show USD unless only CNY has money in it. */
function parseDeepSeekBalance(body: unknown): ProviderBalance {
  const balances = extractArrayFromResponse(body, ["balance_infos"], "DeepSeek")
    .map((entry) => {
      const record = readRecord(entry);
      return {
        balance: readAmount(record?.total_balance, "DeepSeek"),
        currency: readTrimmedString(record?.currency) ?? "USD",
        spent: null,
      };
    })
    .sort((a, b) => Number(b.currency === "USD") - Number(a.currency === "USD"));

  const balance = balances.find((entry) => entry.balance > 0) ?? balances[0];
  if (!balance) {
    throw new Error("DeepSeek response does not contain a balance.");
  }
  return balance;
}

/** Amounts arrive as numbers or, from DeepSeek, as decimal strings. */
function readAmount(value: unknown, providerName: string): number {
  const amount = typeof value === "string" && value.trim() ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new Error(`${providerName} response does not contain a balance.`);
  }
  return amount;
}

const OUTRUN_API_URL = "https://api.outrun.to/v1";

/** Model makers by id prefix; Outrun reports nearly every model as `owned_by: "openai"`. */
const OUTRUN_CREATORS_BY_PREFIX: ReadonlyArray<readonly [string, string]> = [
  ["claude-", "anthropic"],
  ["gpt-", "openai"],
  ["gemini-", "google"],
  ["grok-", "xai"],
  ["deepseek-", "deepseek"],
  ["glm-", "zhipu"],
  ["kimi-", "moonshot"],
  ["minimax-", "minimax"],
  ["qwen", "qwen"],
  ["mimo-", "xiaomimimo"],
  ["hermes-", "nousresearch"],
  ["nemotron-", "nvidia"],
  ["mercury-", "inception"],
  ["outrun-", "outrun"],
];

/** Models that answer 400 to any `reasoning_effort`; they think on their own. */
const OUTRUN_FIXED_REASONING_MODELS = new Set(["mimo-v2.6-flash-uncensored-thinking"]);

/**
 * `/v1/models` is the key-scoped list but carries only ids, and it also lists
 * image, video and speech models plus a few ids that answer 404. The public
 * price list names each model and says what kind it is, so when it is there,
 * only text models present in both are kept.
 */
function parseOutrunModels(body: unknown, catalogBody: unknown): SyncProviderModelInput[] {
  const catalog = new Map<string, Record<string, unknown>>();
  const catalogEntries = readRecord(catalogBody)?.models;
  for (const entry of Array.isArray(catalogEntries) ? catalogEntries : []) {
    const record = readRecord(entry);
    const id = readTrimmedString(record?.id);
    if (record && id) {
      catalog.set(id, record);
    }
  }

  const rawModels: Record<string, unknown>[] = [];
  for (const rawEntry of extractArrayFromResponse(body, ["data"], "Outrun")) {
    const rawModel = readRecord(rawEntry);
    if (!rawModel) {
      continue;
    }

    const id = readTrimmedString(rawModel.id) ?? "";
    const catalogEntry = catalog.get(id);
    const isChatModel =
      catalog.size > 0
        ? catalogEntry?.kind === "text" && !id.endsWith("-stt")
        : // Without the catalog, at least skip the video task models.
          rawModel.owned_by !== "task plugin";
    if (!isChatModel) {
      continue;
    }

    const lowerId = id.toLowerCase();
    const creator =
      OUTRUN_CREATORS_BY_PREFIX.find(([prefix]) => lowerId.startsWith(prefix))?.[1] ?? null;
    const [firstTier] = Array.isArray(catalogEntry?.tiers) ? catalogEntry.tiers : [];
    const prices = readRecord(readRecord(firstTier)?.prices);

    const metadata: Record<string, unknown> = {
      ...rawModel,
      ...catalogEntry,
      owned_by: creator,
      description: readTrimmedString(catalogEntry?.warning),
    };
    if (prices) {
      // USD per 1M tokens; the tiers after the first only apply to long prompts.
      metadata.pricing = {
        input: prices.input,
        output: prices.output,
        cached_input: prices.cache_read,
      };
    }
    if (OUTRUN_FIXED_REASONING_MODELS.has(id)) {
      // A non-empty capability list without "reasoning" hides the effort menu.
      metadata.supported_parameters = ["tools"];
    }

    rawModels.push(metadata);
  }

  return normalizeModelList("outrun", rawModels);
}

export function getSdkProviderRegistryEntry(
  providerId: ProviderId,
): SdkProviderRegistryEntry | null {
  if (providerId === "ollama" || providerId === "codex" || providerId === "openai-compatible") {
    return null;
  }

  return sdkProviderRegistry[providerId];
}

export function buildOpenAiCompatibleModelsRequest(
  baseUrl: string,
  apiKey: string | undefined,
): ProviderRequestSpec {
  const url = `${baseUrl}/models`;
  if (apiKey) {
    return buildBearerRequest(url, apiKey);
  }

  return {
    url,
    init: {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    },
  };
}

export function parseOpenAiCompatibleModels(body: unknown): SyncProviderModelInput[] {
  return normalizeModelList(
    "openai-compatible",
    extractArrayFromResponse(body, ["data", "models"], "OpenAI-compatible"),
  );
}

function buildBearerRequest(
  url: string,
  apiKey: string,
  extraHeaders?: Record<string, string>,
): ProviderRequestSpec {
  return {
    url,
    init: {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
    },
  };
}

function extractArrayFromResponse(
  body: unknown,
  keys: readonly string[],
  providerName: string,
): unknown[] {
  if (Array.isArray(body)) {
    return body;
  }

  if (body && typeof body === "object") {
    for (const key of keys) {
      const value = (body as Record<string, unknown>)[key];
      if (Array.isArray(value)) {
        return value;
      }
    }
  }

  throw new Error(`${providerName} model response does not contain a supported model list.`);
}

function normalizeModelList(
  providerId: ProviderId,
  rawModels: unknown[],
  options?: {
    getProviderModelId?: (rawModel: Record<string, unknown>) => string | null;
    getDisplayName?: (rawModel: Record<string, unknown>, providerModelId: string) => string | null;
    getLifecycleStatus?: (rawModel: Record<string, unknown>) => ActiveModelLifecycleStatus;
    include?: (rawModel: Record<string, unknown>, providerModelId: string) => boolean;
  },
): SyncProviderModelInput[] {
  const seenProviderModelIds = new Set<string>();
  const normalized: SyncProviderModelInput[] = [];

  for (const rawEntry of rawModels) {
    if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
      continue;
    }

    const rawModel = rawEntry as Record<string, unknown>;
    const providerModelId =
      options?.getProviderModelId?.(rawModel) ?? readTrimmedString(rawModel.id);
    if (!providerModelId || seenProviderModelIds.has(providerModelId)) {
      continue;
    }

    if (options?.include && !options.include(rawModel, providerModelId)) {
      continue;
    }

    seenProviderModelIds.add(providerModelId);

    normalized.push({
      providerModelId,
      canonicalModelId: "unknown",
      displayName:
        options?.getDisplayName?.(rawModel, providerModelId) ??
        readTrimmedString(rawModel.name) ??
        providerModelId,
      metadata: rawModel,
      lifecycleStatus: options?.getLifecycleStatus?.(rawModel) ?? "active",
    });
  }

  if (normalized.length === 0) {
    throw new Error(`${getProviderTypeName(providerId) ?? "The provider"} returned no models.`);
  }

  return normalized;
}

function hasTruthyFlag(rawModel: Record<string, unknown>, key: string): boolean {
  return rawModel[key] === true;
}

function readTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => readTrimmedString(item))
    .filter((item): item is string => item !== null);
}
