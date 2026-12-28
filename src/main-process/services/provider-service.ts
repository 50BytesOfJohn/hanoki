/**
 * Provider credential tests are implemented per provider method on purpose.
 * Each provider function should own its endpoint URL, timeout, request shape,
 * and response/status interpretation so adding new providers does not create
 * shared abstractions that leak provider-specific behavior.
 */
import type {
  ProviderBalance,
  ProviderInfo,
  ProviderCredentialTestInput,
  ProviderCredentialTestResult,
  ProviderModelInfo,
  SaveProviderInput,
  SaveProviderResult,
  RenameProviderInput,
  UpdateProviderSecretsInput,
} from "@shared/ipc";
import type {
  ProviderModelSyncStatus,
  ProvidersStartupModelSyncCompletedEvent,
} from "@shared/events";
import {
  getSupportedProviderById,
  type ProviderHostPortConfigValue,
  type ProviderId,
  type SupportedProviderDefinition,
} from "@shared/providers/catalog";
import { getProviderTypeName, parseProviderName } from "@shared/providers/provider-name";
import { createUuidV7 } from "../db/uuidv7";
import {
  listModelsByProviderId,
  syncProviderModels,
  type ProviderModelSyncContext,
  type SyncProviderModelInput,
} from "../models/repository";
import { getCodexCredentials } from "../providers/codex-auth";
import { fetchCodexModels } from "../providers/codex-models";
import { buildOllamaBaseUrl } from "../providers/ollama-base-url";
import { normalizeOpenAiCompatibleBaseUrl } from "../providers/openai-compatible-base-url";
import {
  createProvider,
  deleteProvider as deleteStoredProvider,
  getProviderById,
  listProviders as listStoredProviders,
  renameProvider as renameStoredProvider,
  updateProviderConfig,
  updateProviderMetadataModelSync,
  updateProviderModelsSyncStatus,
  type ProviderTableRow,
} from "../providers/repository";
import {
  resolveProviderRuntimeContext,
  type ParsedProviderRuntimeConfig,
} from "../providers/runtime-config";
import { AppError } from "../ipc/core/errors";
import {
  buildOpenAiCompatibleModelsRequest,
  getSdkProviderRegistryEntry,
  parseOpenAiCompatibleModels,
  ProviderHttpError,
  type ApiKeyProviderId,
  type ProviderRequestSpec,
} from "../server/providers/sdk-provider-registry";
import { encryptString, isEncryptionAvailable } from "./safe-storage";

export interface ProviderService {
  listProviders(): ProviderInfo[];
  listProviderModels(providerId: string): ProviderModelInfo[];
  syncProviderModels(providerId: string): Promise<void>;
  testCredentials(input: ProviderCredentialTestInput): Promise<ProviderCredentialTestResult>;
  saveProvider(input: SaveProviderInput): Promise<SaveProviderResult>;
  renameProvider(input: RenameProviderInput): ProviderInfo;
  updateProviderSecrets(input: UpdateProviderSecretsInput): Promise<ProviderInfo>;
  deleteProvider(providerId: string): void;
  getProviderBalance(providerId: string): Promise<ProviderBalance | null>;
  syncProvidersOnStartup(): Promise<void>;
}

type ProviderModelSyncResult = { status: "succeeded" } | { status: "failed"; error: string };

interface ProviderModelSyncCompletedPayload {
  providerId: string;
  status: ProviderModelSyncStatus;
}

interface ProvidersStartupModelSyncCompletedPayload extends Omit<
  ProvidersStartupModelSyncCompletedEvent,
  "type"
> {}

interface ProviderServiceOptions {
  onModelSyncCompleted?: (payload: ProviderModelSyncCompletedPayload) => void;
  onStartupSyncCompleted?: (payload: ProvidersStartupModelSyncCompletedPayload) => void;
}

export function createProviderService(options?: ProviderServiceOptions): ProviderService {
  const inFlightModelSyncProviderIds = new Set<string>();

  return {
    listProviders() {
      return listStoredProviders().map((row) => ({
        id: row.id,
        displayName: row.displayName,
        catalogId: row.catalogId as ProviderId,
      }));
    },

    listProviderModels(providerId) {
      return listModelsByProviderId(providerId).map((row) => ({
        id: row.id,
        providerId: row.providerId,
        providerModelId: row.providerModelId,
        displayName: row.displayName,
        isEnabled: row.isEnabled,
        status: row.lifecycleStatus as ProviderModelInfo["status"],
        metadata: row.metadata,
      }));
    },

    async syncProviderModels(providerId) {
      if (!getProviderById(providerId)) {
        throw AppError.notFound("This provider no longer exists.");
      }

      const result = await syncProviderModelsInBackground(providerId, "manual");
      if (!result) {
        throw AppError.badRequest("Models are already syncing for this provider.");
      }

      if (result.status === "failed") {
        throw AppError.internal(result.error);
      }
    },

    async testCredentials(input) {
      const provider = getSupportedProviderById(input.providerId);
      if (!provider || !provider.isAvailable) {
        throw AppError.notFound(
          `${getProviderTypeName(input.providerId) ?? "This provider"} is not available.`,
        );
      }

      if (!provider.supportsCredentialTest) {
        throw AppError.badRequest(
          `${getProviderTypeName(input.providerId) ?? "This provider"} does not support credential testing.`,
        );
      }

      const config = parseProviderDraftConfig(provider, input.config);

      if (input.providerId === "ollama") {
        return testOllamaCredentials(getRequiredDraftHostPortConfigValue(config, "endpoint"));
      }

      if (input.providerId === "codex") {
        return testCodexCredentials();
      }

      if (input.providerId === "openai-compatible") {
        return testSdkProviderCredentials(
          provider,
          buildOpenAiCompatibleModelsRequest(
            getRequiredDraftSecretConfigValue(config, "baseUrl"),
            getOptionalDraftSecretConfigValue(config, "apiKey"),
          ),
          parseOpenAiCompatibleModels,
        );
      }

      if (input.providerId === "openrouter") {
        return testOpenRouterCredentials(getRequiredDraftSecretConfigValue(config, "apiKey"));
      }

      const providerEntry = getSdkProviderRegistryEntry(input.providerId);
      if (!providerEntry) {
        throw AppError.badRequest(
          `${getProviderTypeName(input.providerId) ?? "This provider"} does not support credential testing.`,
        );
      }

      return testSdkProviderCredentials(
        provider,
        providerEntry.buildModelsRequest(getRequiredDraftSecretConfigValue(config, "apiKey")),
        providerEntry.parseModels,
      );
    },

    async saveProvider(input) {
      const catalogEntry = getSupportedProviderById(input.catalogId);
      if (!catalogEntry || !catalogEntry.isAvailable) {
        throw AppError.notFound(
          `${getProviderTypeName(input.catalogId) ?? "This provider"} is not available.`,
        );
      }

      const config = parseProviderDraftConfig(catalogEntry, input.config);

      if (!(await isEncryptionAvailable())) {
        throw AppError.internal("Encryption is not available. Cannot securely store credentials.");
      }
      const id = createUuidV7();
      const displayName =
        input.displayName?.trim() || getDefaultProviderDisplayName(catalogEntry, config);

      const row = createProvider({
        id,
        displayName,
        catalogId: input.catalogId,
        config: await buildStoredProviderConfig(catalogEntry, config),
      });

      void syncProviderModelsInBackground(row.id, "provider-added");

      return {
        id: row.id,
        displayName: row.displayName,
        catalogId: row.catalogId as ProviderId,
      };
    },

    renameProvider(input) {
      const name = parseProviderName(input.displayName);
      if (!name.ok) {
        throw AppError.badRequest(name.error);
      }

      const renamed = renameStoredProvider(input.providerId, name.value);
      if (!renamed) {
        throw AppError.notFound("This provider no longer exists.");
      }

      return {
        id: renamed.id,
        displayName: renamed.displayName,
        catalogId: renamed.catalogId as ProviderId,
      };
    },

    async updateProviderSecrets(input) {
      const existing = getProviderById(input.providerId);
      if (!existing) {
        throw AppError.notFound("This provider no longer exists.");
      }

      const catalogEntry = getSupportedProviderById(existing.catalogId);
      if (!catalogEntry || !catalogEntry.isAvailable) {
        throw AppError.notFound(
          `${getProviderTypeName(existing.catalogId) ?? "This provider"} is not available.`,
        );
      }

      if (!(await isEncryptionAvailable())) {
        throw AppError.internal("Encryption is not available. Cannot securely store credentials.");
      }

      const config = parseProviderSecretDraftConfig(catalogEntry, input.config);
      const storedSecrets = await buildStoredProviderConfig(catalogEntry, config);

      // Read after encrypting: the row may have changed while waiting on the keychain.
      const latest = getProviderById(existing.id);
      if (!latest) {
        throw AppError.notFound("This provider no longer exists.");
      }

      const updated = updateProviderConfig(latest.id, {
        ...parseStoredProviderConfigObject(latest.config),
        ...storedSecrets,
      });

      void syncProviderModelsInBackground(updated.id, "provider-added");

      return {
        id: updated.id,
        displayName: updated.displayName,
        catalogId: updated.catalogId as ProviderId,
      };
    },

    deleteProvider(providerId) {
      const existing = getProviderById(providerId);
      if (!existing) {
        throw AppError.notFound("This provider no longer exists.");
      }

      deleteStoredProvider(providerId);
    },

    async getProviderBalance(providerId) {
      const providerRow = getProviderById(providerId);
      if (!providerRow) {
        throw AppError.notFound("This provider no longer exists.");
      }

      const { providerDef, parsedConfig } = await resolveProviderRuntimeContext(providerRow);
      const providerEntry = getSdkProviderRegistryEntry(providerDef.id);
      if (!providerEntry?.fetchBalance) {
        return null;
      }

      return providerEntry.fetchBalance(
        getRequiredParsedSecretConfigValue(parsedConfig, "apiKey"),
        (request) =>
          fetchJsonWithTimeout(request, `${getProviderTypeName(providerDef.id)} balance fetch`),
      );
    },

    async syncProvidersOnStartup() {
      const providerRows = listStoredProviders();
      const results = await Promise.all(
        providerRows.map((providerRow) =>
          syncProviderModelsInBackground(providerRow.id, "startup"),
        ),
      );

      let succeededProviders = 0;
      let failedProviders = 0;

      for (const result of results) {
        if (result?.status === "succeeded") {
          succeededProviders += 1;
          continue;
        }

        if (result?.status === "failed") {
          failedProviders += 1;
        }
      }

      emitStartupSyncCompleted(options?.onStartupSyncCompleted, {
        totalProviders: providerRows.length,
        succeededProviders,
        failedProviders,
      });
    },
  };

  async function syncProviderModelsInBackground(
    providerId: string,
    syncContext: ProviderModelSyncContext,
  ): Promise<ProviderModelSyncResult | null> {
    if (inFlightModelSyncProviderIds.has(providerId)) {
      return null;
    }

    inFlightModelSyncProviderIds.add(providerId);
    try {
      return await runProviderModelSync(providerId, syncContext, options?.onModelSyncCompleted);
    } catch (error) {
      console.error(`Provider model sync crashed for provider "${providerId}".`, error);
      return { status: "failed", error: formatModelSyncErrorMessage(error) };
    } finally {
      inFlightModelSyncProviderIds.delete(providerId);
    }
  }
}

type ProviderDraftConfigValue = string | ProviderHostPortConfigValue;
type ProviderDraftConfig = Record<string, ProviderDraftConfigValue>;

interface StoredSecretConfigValue {
  $secret: string;
}

function parseProviderDraftConfig(
  provider: SupportedProviderDefinition,
  rawConfig: Record<string, unknown>,
): ProviderDraftConfig {
  const config = rawConfig;
  const allowedKeys = new Set(Object.keys(provider.configFields));

  for (const key of Object.keys(config)) {
    if (!allowedKeys.has(key)) {
      throw AppError.badRequest(`Unsupported config field "${key}" for provider "${provider.id}".`);
    }
  }

  const draft: ProviderDraftConfig = {};

  for (const [key, field] of Object.entries(provider.configFields)) {
    switch (field.type) {
      case "secret": {
        const rawValue = config[key];

        if (rawValue == null || rawValue === "") {
          if (field.required) {
            throw AppError.badRequest(`${field.label} is required.`);
          }
          continue;
        }

        if (typeof rawValue !== "string") {
          throw AppError.badRequest(`${field.label} must be a string.`);
        }

        const value = rawValue.trim();
        if (!value) {
          if (field.required) {
            throw AppError.badRequest(`${field.label} is required.`);
          }
          continue;
        }

        draft[key] = value;
        break;
      }
      case "host+port": {
        const parsed = parseDraftHostPortConfigValue(config[key], field.label, field.required);
        if (!parsed) {
          continue;
        }

        draft[key] = parsed;
        break;
      }
      case "url": {
        const rawValue = config[key];

        if (rawValue == null || (typeof rawValue === "string" && !rawValue.trim())) {
          if (field.required) {
            throw AppError.badRequest(`${field.label} is required.`);
          }
          continue;
        }

        if (typeof rawValue !== "string") {
          throw AppError.badRequest(`${field.label} must be a string.`);
        }

        try {
          draft[key] = normalizeOpenAiCompatibleBaseUrl(rawValue);
        } catch (error) {
          throw AppError.badRequest(
            error instanceof Error ? error.message : `${field.label} is invalid.`,
          );
        }
        break;
      }
    }
  }

  return draft;
}

function getDefaultProviderDisplayName(
  provider: SupportedProviderDefinition,
  draftConfig: ProviderDraftConfig,
): string {
  const baseUrl = draftConfig.baseUrl;
  if (provider.id === "openai-compatible" && typeof baseUrl === "string") {
    return new URL(baseUrl).host;
  }

  return provider.name;
}

function parseProviderSecretDraftConfig(
  provider: SupportedProviderDefinition,
  rawConfig: Record<string, unknown>,
): ProviderDraftConfig {
  const secretFields = Object.entries(provider.configFields).filter(
    ([, field]) => field.type === "secret",
  );

  if (secretFields.length === 0) {
    throw AppError.badRequest(`Provider "${provider.id}" does not have secret config fields.`);
  }

  const allowedKeys = new Set(secretFields.map(([key]) => key));
  for (const key of Object.keys(rawConfig)) {
    if (!allowedKeys.has(key)) {
      throw AppError.badRequest(
        `Unsupported secret config field "${key}" for provider "${provider.id}".`,
      );
    }
  }

  const draft: ProviderDraftConfig = {};

  for (const [key, field] of secretFields) {
    const rawValue = rawConfig[key];

    if (rawValue == null || rawValue === "") {
      if (field.required) {
        throw AppError.badRequest(`${field.label} is required.`);
      }
      continue;
    }

    if (typeof rawValue !== "string") {
      throw AppError.badRequest(`${field.label} must be a string.`);
    }

    const value = rawValue.trim();
    if (!value) {
      if (field.required) {
        throw AppError.badRequest(`${field.label} is required.`);
      }
      continue;
    }

    draft[key] = value;
  }

  return draft;
}

async function buildStoredProviderConfig(
  provider: SupportedProviderDefinition,
  draftConfig: ProviderDraftConfig,
): Promise<Record<string, unknown>> {
  const storedConfig: Record<string, unknown> = {};

  for (const [key, field] of Object.entries(provider.configFields)) {
    const value = draftConfig[key];
    if (value == null) {
      continue;
    }

    switch (field.type) {
      case "secret": {
        if (typeof value !== "string") {
          throw AppError.badRequest(`Expected string config value for "${key}".`);
        }

        const secretValue: StoredSecretConfigValue = {
          $secret: await encryptString(value),
        };
        storedConfig[key] = secretValue;
        break;
      }
      case "host+port": {
        if (!isProviderHostPortConfigValue(value)) {
          throw AppError.badRequest(`Expected host+port config value for "${key}".`);
        }

        storedConfig[key] = value;
        break;
      }
      case "url": {
        if (typeof value !== "string") {
          throw AppError.badRequest(`Expected string config value for "${key}".`);
        }

        storedConfig[key] = value;
        break;
      }
    }
  }

  return storedConfig;
}

function parseStoredProviderConfigObject(rawConfig: unknown): Record<string, unknown> {
  if (!rawConfig || typeof rawConfig !== "object" || Array.isArray(rawConfig)) {
    throw AppError.internal("Stored provider config has invalid format.");
  }

  return rawConfig as Record<string, unknown>;
}

function parseDraftHostPortConfigValue(
  rawValue: unknown,
  fieldLabel: string,
  required?: boolean,
): ProviderHostPortConfigValue | null {
  if (rawValue == null || rawValue === "") {
    if (required) {
      throw AppError.badRequest(`${fieldLabel} is required.`);
    }
    return null;
  }

  if (!rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) {
    throw AppError.badRequest(`${fieldLabel} must be an object with host and port.`);
  }

  const hostValue = (rawValue as { host?: unknown }).host;
  if (typeof hostValue !== "string" || !hostValue.trim()) {
    throw AppError.badRequest(`${fieldLabel} host is required.`);
  }

  const portValue = parsePortNumber((rawValue as { port?: unknown }).port);
  if (portValue === null) {
    throw AppError.badRequest(`${fieldLabel} port must be an integer between 1 and 65535.`);
  }

  return {
    host: hostValue.trim(),
    port: portValue,
  };
}

function isProviderHostPortConfigValue(value: unknown): value is ProviderHostPortConfigValue {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as { host?: unknown }).host === "string" &&
    Number.isInteger((value as { port?: unknown }).port)
  );
}

function getRequiredDraftSecretConfigValue(config: ProviderDraftConfig, key: string): string {
  const value = config[key];
  if (typeof value !== "string" || !value) {
    throw AppError.badRequest(`Missing required config field "${key}".`);
  }
  return value;
}

function getOptionalDraftSecretConfigValue(
  config: ProviderDraftConfig,
  key: string,
): string | undefined {
  const value = config[key];
  return typeof value === "string" && value ? value : undefined;
}

function getRequiredDraftHostPortConfigValue(
  config: ProviderDraftConfig,
  key: string,
): ProviderHostPortConfigValue {
  const value = config[key];
  if (!isProviderHostPortConfigValue(value) || value.port < 1 || value.port > 65_535) {
    throw AppError.badRequest(`Missing required config field "${key}".`);
  }

  return { host: value.host.trim(), port: value.port };
}

async function runProviderModelSync(
  providerId: string,
  syncContext: ProviderModelSyncContext,
  onModelSyncCompleted?: (payload: ProviderModelSyncCompletedPayload) => void,
): Promise<ProviderModelSyncResult> {
  const providerRow = getProviderById(providerId);
  if (!providerRow) {
    return { status: "failed", error: "This provider no longer exists." };
  }

  const startedAt = Date.now();
  updateProviderModelsSyncStatus(providerId, "syncing");
  updateProviderMetadataModelSync(providerId, {
    error: null,
    started_at: startedAt,
    ended_at: null,
    duration: null,
  });

  try {
    const { providerDef, parsedConfig } = await resolveProviderRuntimeContext(providerRow);
    const normalizedModels = await fetchModelsForProviderSync({
      providerRow,
      providerDef,
      parsedConfig,
    });

    syncProviderModels(providerId, normalizedModels, { context: syncContext });

    const endedAt = Date.now();
    updateProviderModelsSyncStatus(providerId, "succeeded");
    updateProviderMetadataModelSync(providerId, {
      error: null,
      ended_at: endedAt,
      duration: endedAt - startedAt,
    });

    emitModelSyncCompleted(onModelSyncCompleted, {
      providerId,
      status: "succeeded",
    });
    return { status: "succeeded" };
  } catch (error) {
    const endedAt = Date.now();
    const errorMessage = formatModelSyncErrorMessage(error);
    updateProviderModelsSyncStatus(providerId, "failed");
    updateProviderMetadataModelSync(providerId, {
      error: errorMessage,
      ended_at: endedAt,
      duration: endedAt - startedAt,
    });

    console.error(`Provider model sync failed for provider "${providerId}".`, error);

    emitModelSyncCompleted(onModelSyncCompleted, {
      providerId,
      status: "failed",
    });
    return { status: "failed", error: errorMessage };
  }
}

function emitModelSyncCompleted(
  handler: ((payload: ProviderModelSyncCompletedPayload) => void) | undefined,
  payload: ProviderModelSyncCompletedPayload,
): void {
  if (!handler) {
    return;
  }

  try {
    handler(payload);
  } catch (error) {
    console.error("Provider model sync completion callback failed.", error);
  }
}

function emitStartupSyncCompleted(
  handler: ((payload: ProvidersStartupModelSyncCompletedPayload) => void) | undefined,
  payload: ProvidersStartupModelSyncCompletedPayload,
): void {
  if (!handler) {
    return;
  }

  try {
    handler(payload);
  } catch (error) {
    console.error("Provider startup model sync completion callback failed.", error);
  }
}

interface ProviderModelSyncHandlerInput {
  providerRow: ProviderTableRow;
  providerDef: SupportedProviderDefinition;
  parsedConfig: ParsedProviderRuntimeConfig;
}

async function fetchModelsForProviderSync(
  input: ProviderModelSyncHandlerInput,
): Promise<SyncProviderModelInput[]> {
  if (input.providerDef.id === "ollama") {
    return fetchOllamaModelsForSync(input);
  }

  if (input.providerDef.id === "codex") {
    return fetchCodexModelsForSync();
  }

  if (input.providerDef.id === "openai-compatible") {
    const apiKey = input.parsedConfig.apiKey;
    return fetchSdkProviderModelsForSync(
      input.providerDef.id,
      buildOpenAiCompatibleModelsRequest(
        normalizeOpenAiCompatibleBaseUrl(
          getRequiredParsedSecretConfigValue(input.parsedConfig, "baseUrl"),
        ),
        typeof apiKey === "string" && apiKey ? apiKey : undefined,
      ),
      parseOpenAiCompatibleModels,
    );
  }

  const providerEntry = getSdkProviderRegistryEntry(input.providerDef.id);
  if (!providerEntry) {
    throw new Error(`Provider "${input.providerDef.id}" does not support model sync.`);
  }

  return fetchSdkProviderModelsForSync(
    input.providerDef.id,
    providerEntry.buildModelsRequest(
      getRequiredParsedSecretConfigValue(input.parsedConfig, "apiKey"),
    ),
    providerEntry.parseModels,
    providerEntry.buildCatalogRequest?.(),
  );
}

async function fetchOllamaModelsForSync({
  parsedConfig,
}: ProviderModelSyncHandlerInput): Promise<SyncProviderModelInput[]> {
  const endpointConfig = getRequiredParsedHostPortConfigValue(parsedConfig, "endpoint");
  const endpoint = `${buildOllamaBaseUrl(endpointConfig)}/api/tags`;
  const timeoutMs = 15_000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Ollama model fetch failed with status ${response.status}.`);
    }

    const body = (await response.json()) as unknown;
    const models = extractOllamaModelsArray(body);
    const seenProviderModelIds = new Set<string>();
    const normalized: SyncProviderModelInput[] = [];

    for (const rawModel of models) {
      if (!rawModel || typeof rawModel !== "object" || Array.isArray(rawModel)) {
        continue;
      }

      const providerModelId = readTrimmedString((rawModel as Record<string, unknown>).name);
      if (!providerModelId || seenProviderModelIds.has(providerModelId)) {
        continue;
      }

      seenProviderModelIds.add(providerModelId);

      normalized.push({
        providerModelId,
        canonicalModelId: "unknown",
        displayName: providerModelId,
        metadata: rawModel as Record<string, unknown>,
        lifecycleStatus: "active",
      });
    }

    return normalized;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Ollama model fetch timed out.", { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchCodexModelsForSync(): Promise<SyncProviderModelInput[]> {
  const credentials = await getCodexCredentials();
  const models = await fetchCodexModels(credentials, { forceRefresh: true });

  return models.map((model) => ({
    providerModelId: model.slug,
    canonicalModelId: "unknown",
    displayName: model.displayName,
    metadata: model.metadata,
    lifecycleStatus: "active",
  }));
}

async function testCodexCredentials(): Promise<ProviderCredentialTestResult> {
  try {
    const credentials = await getCodexCredentials();
    const models = await fetchCodexModels(credentials, { forceRefresh: true });
    const account = credentials.email ?? "your ChatGPT account";
    const plan = credentials.planType ? ` (${credentials.planType} plan)` : "";

    return {
      providerId: "codex",
      ok: true,
      message: `Using the Codex CLI sign-in for ${account}${plan}. ${models.length} models available.`,
    };
  } catch (error) {
    return {
      providerId: "codex",
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Codex sign-in check failed due to an unknown error.",
    };
  }
}

function extractOllamaModelsArray(body: unknown): unknown[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("Ollama model response must be an object.");
  }

  const models = (body as { models?: unknown }).models;
  if (!Array.isArray(models)) {
    throw new Error("Ollama model response is missing a models array.");
  }

  return models;
}

function readTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function getRequiredParsedSecretConfigValue(
  config: ParsedProviderRuntimeConfig,
  key: string,
): string {
  const value = config[key];
  if (typeof value !== "string" || !value) {
    throw new Error(`Missing required parsed config field "${key}".`);
  }
  return value;
}

function getRequiredParsedHostPortConfigValue(
  config: ParsedProviderRuntimeConfig,
  key: string,
): ProviderHostPortConfigValue {
  const value = config[key];
  if (
    !isProviderHostPortConfigValue(value) ||
    !value.host.trim() ||
    value.port < 1 ||
    value.port > 65_535
  ) {
    throw new Error(`Missing required parsed config field "${key}".`);
  }

  return { host: value.host.trim(), port: value.port };
}

function parsePortNumber(value: unknown): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65_535) {
    return null;
  }

  return parsed;
}

function formatModelSyncErrorMessage(error: unknown): string {
  const maxLength = 1000;
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : String(error);
  return message.length > maxLength ? `${message.slice(0, maxLength - 3)}...` : message;
}

async function testOpenRouterCredentials(apiKey: string): Promise<ProviderCredentialTestResult> {
  const endpoint = "https://openrouter.ai/api/v1/key";
  const timeoutMs = 10_000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (response.ok) {
      return {
        providerId: "openrouter",
        ok: true,
        message: "OpenRouter API key is valid.",
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        providerId: "openrouter",
        ok: false,
        message: "OpenRouter rejected the API key.",
      };
    }

    return {
      providerId: "openrouter",
      ok: false,
      message: `OpenRouter credential test failed with status ${response.status}.`,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        providerId: "openrouter",
        ok: false,
        message: "OpenRouter credential test timed out.",
      };
    }

    if (error instanceof Error) {
      return {
        providerId: "openrouter",
        ok: false,
        message: `OpenRouter credential test failed: ${error.message}`,
      };
    }

    return {
      providerId: "openrouter",
      ok: false,
      message: "OpenRouter credential test failed due to an unknown error.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function testSdkProviderCredentials(
  provider: SupportedProviderDefinition,
  request: ProviderRequestSpec,
  parseModels: (body: unknown) => SyncProviderModelInput[],
): Promise<ProviderCredentialTestResult> {
  try {
    const body = await fetchJsonWithTimeout(request);
    const models = parseModels(body);

    return {
      providerId: provider.id,
      ok: true,
      message:
        provider.id === "openai-compatible"
          ? `Connected successfully. ${models.length} models available.`
          : `${provider.name} API key is valid.`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        providerId: provider.id,
        ok: false,
        message: `${provider.name} credential test failed: ${error.message}`,
      };
    }

    return {
      providerId: provider.id,
      ok: false,
      message: `${provider.name} credential test failed due to an unknown error.`,
    };
  }
}

async function testOllamaCredentials(
  endpointConfig: ProviderHostPortConfigValue,
): Promise<ProviderCredentialTestResult> {
  const endpoint = `${buildOllamaBaseUrl(endpointConfig)}/api/tags`;
  const timeoutMs = 10_000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (response.ok) {
      return {
        providerId: "ollama",
        ok: true,
        message: "Connected to Ollama successfully.",
      };
    }

    return {
      providerId: "ollama",
      ok: false,
      message: `Ollama credential test failed with status ${response.status}.`,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        providerId: "ollama",
        ok: false,
        message: "Ollama credential test timed out.",
      };
    }

    if (error instanceof Error) {
      return {
        providerId: "ollama",
        ok: false,
        message: `Ollama credential test failed: ${error.message}`,
      };
    }

    return {
      providerId: "ollama",
      ok: false,
      message: "Ollama credential test failed due to an unknown error.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchSdkProviderModelsForSync(
  providerId: ApiKeyProviderId | "openai-compatible",
  request: ProviderRequestSpec,
  parseModels: (body: unknown, catalogBody?: unknown) => SyncProviderModelInput[],
  catalogRequest?: ProviderRequestSpec,
): Promise<SyncProviderModelInput[]> {
  const providerName = getProviderTypeName(providerId);
  const [body, catalogBody] = await Promise.all([
    fetchJsonWithTimeout(request, `${providerName} model fetch`),
    // The catalog only enriches the list; sync without it rather than fail.
    catalogRequest
      ? fetchJsonWithTimeout(catalogRequest, `${providerName} catalog fetch`).catch(() => undefined)
      : undefined,
  ]);
  return parseModels(body, catalogBody);
}

async function fetchJsonWithTimeout(
  request: ProviderRequestSpec,
  operationName = "Provider request",
): Promise<unknown> {
  const timeoutMs = request.timeoutMs ?? 15_000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(request.url, {
      ...request.init,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ProviderHttpError(
        `${operationName} failed with status ${response.status}.`,
        response.status,
      );
    }

    return (await response.json()) as unknown;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`${operationName} timed out.`, { cause: error });
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
