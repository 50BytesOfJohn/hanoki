import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Add01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import type { ProviderCredentialTestResult } from "@shared/ipc";
import {
  SUPPORTED_PROVIDERS,
  getSupportedProviderById,
  type ProviderConfigFieldDefinition,
  type SupportedProviderDefinition,
} from "@shared/providers/catalog";

import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMark,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import { providerApi } from "@/api/providers";
import { getProviderIconById } from "@/lib/provider-icons";
import { queryKeys } from "@/queries/keys";
import { useSettingsNavigation } from "./settings-address";
import { useSettingsDirty } from "./settings-dirty";

export function AddProviderSection() {
  const { go } = useSettingsNavigation();

  return (
    <>
      <SettingsHeader
        title="Add a provider"
        description="Connect a provider to use its models in chats. Keys stay on this computer."
      />
      <SettingsGroup title="Providers">
        {SUPPORTED_PROVIDERS.map((provider) => {
          const ProviderIcon = getProviderIconById(provider.id);
          return (
            <SettingsRow
              key={provider.id}
              leading={<ProviderIcon className="size-4" />}
              title={provider.name}
              description={provider.description}
              control={
                provider.isAvailable ? (
                  <Button icon={Add01Icon} onClick={() => go(`providers/new/${provider.id}`)}>
                    Add
                  </Button>
                ) : (
                  <SettingsValue>Coming soon</SettingsValue>
                )
              }
            />
          );
        })}
      </SettingsGroup>
    </>
  );
}

export function ProviderSetupSection({ catalogId }: { catalogId: string }) {
  const { go } = useSettingsNavigation();
  const provider = getSupportedProviderById(catalogId);
  const back = (
    <Button variant="ghost" size="s" icon={ArrowLeft01Icon} onClick={() => go("providers/new")}>
      Add a provider
    </Button>
  );

  if (!provider) {
    return (
      <SettingsHeader
        back={back}
        title="Not in this version"
        description="This provider isn't available in this build of Hanoki yet."
      />
    );
  }
  return <ProviderSetup provider={provider} back={back} />;
}

function ProviderSetup({
  provider,
  back,
}: {
  provider: SupportedProviderDefinition;
  back: React.ReactNode;
}) {
  const { go } = useSettingsNavigation();
  const queryClient = useQueryClient();
  const ProviderIcon = getProviderIconById(provider.id);
  const [values, setValues] = useState<Record<string, unknown>>(() => initialValues(provider));
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ProviderCredentialTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const fields = Object.entries(provider.configFields);
  const isComplete = fields.every(([key, field]) => hasRequiredValue(field, values[key]));
  const hasTyped = fields.some(
    ([key, field]) => field.type !== "host+port" && typeof values[key] === "string" && values[key],
  );
  useSettingsDirty(hasTyped && !isSaved);

  function change(key: string, value: unknown) {
    setValues((current) => ({ ...current, [key]: value }));
    setTestResult(null);
    setTestError(null);
    setSaveError(null);
  }

  async function test() {
    if (!isComplete) {
      setTestError("Fill in the fields above first.");
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    setTestError(null);
    try {
      setTestResult(await providerApi.testCredentials({ providerId: provider.id, config: values }));
    } catch (error) {
      setTestError(errorMessage(error));
    } finally {
      setIsTesting(false);
    }
  }

  async function save() {
    if (!isComplete) {
      setSaveError("Fill in the fields above first.");
      return;
    }
    setSaveError(null);
    try {
      const saved = await providerApi.saveProvider({ catalogId: provider.id, config: values });
      setIsSaved(true);
      await queryClient.invalidateQueries({ queryKey: queryKeys.providers.list() });
      go(`providers/${saved.id}`);
    } catch (error) {
      setSaveError(errorMessage(error));
    }
  }

  return (
    <>
      <SettingsHeader
        back={back}
        leading={
          <SettingsMark>
            <ProviderIcon />
          </SettingsMark>
        }
        title={provider.name}
        description={provider.description}
      />
      <SettingsGroup title={fields.length > 0 ? "Connection" : undefined}>
        {fields.length === 0 ? (
          <SettingsMessage>
            Nothing to fill in: this provider uses what's already set up on this computer.
          </SettingsMessage>
        ) : null}
        {fields.map(([key, field]) => (
          <SettingsRow
            key={key}
            title={field.label}
            htmlFor={`${provider.id}-${key}`}
            description={field.description}
            control={
              field.type === "host+port" ? (
                <HostPortInput
                  id={`${provider.id}-${key}`}
                  value={hostPort(values[key], field.defaultHost, field.defaultPort)}
                  defaultHost={field.defaultHost}
                  defaultPort={field.defaultPort}
                  onChange={(value) => change(key, value)}
                />
              ) : (
                <Input
                  id={`${provider.id}-${key}`}
                  className="w-55"
                  type={field.type === "secret" ? "password" : "url"}
                  inputMode={field.type === "url" ? "url" : undefined}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={field.placeholder}
                  value={typeof values[key] === "string" ? values[key] : ""}
                  onChange={(event) => change(key, event.target.value)}
                />
              )
            }
          />
        ))}
      </SettingsGroup>

      {testError ? (
        <SettingsMessage tone="error" title="The test didn't run">
          {testError}
        </SettingsMessage>
      ) : null}
      {testResult ? (
        <SettingsMessage
          tone={testResult.ok ? "done" : "error"}
          title={testResult.ok ? "It works" : "The provider said no"}
        >
          {testResult.message}
        </SettingsMessage>
      ) : null}
      {saveError ? (
        <SettingsMessage tone="error" title="It wasn't saved">
          {saveError}
        </SettingsMessage>
      ) : null}

      <div className="mt-4 flex items-center justify-end gap-1.5">
        {provider.supportsCredentialTest ? (
          <Button aria-disabled={isTesting || undefined} onClick={() => void test()}>
            {isTesting ? "Testing…" : "Test"}
          </Button>
        ) : null}
        <Button variant="primary" onClick={() => save()}>
          Add {provider.name}
        </Button>
      </div>
      <SettingsMessage className="mt-2">
        Its models are fetched in the background once it's added.
        {provider.supportsCredentialTest ? "" : " This provider can't be tested before it's added."}
      </SettingsMessage>
    </>
  );
}

function HostPortInput({
  id,
  value,
  defaultHost,
  defaultPort,
  onChange,
}: {
  id: string;
  value: { host: string; port: string };
  defaultHost?: string;
  defaultPort?: number;
  onChange: (value: { host: string; port: string }) => void;
}) {
  return (
    <div className="flex w-55 gap-1">
      <Input
        id={id}
        className="min-w-0 flex-1"
        aria-label="Host"
        autoComplete="off"
        spellCheck={false}
        placeholder={defaultHost ?? "127.0.0.1"}
        value={value.host}
        onChange={(event) => onChange({ ...value, host: event.target.value })}
      />
      <Input
        className="w-18"
        aria-label="Port"
        type="number"
        inputMode="numeric"
        min={1}
        max={65535}
        autoComplete="off"
        placeholder={String(defaultPort ?? 11434)}
        value={value.port}
        onChange={(event) => onChange({ ...value, port: event.target.value })}
      />
    </div>
  );
}

function initialValues(provider: SupportedProviderDefinition): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(provider.configFields)) {
    values[key] =
      field.type === "host+port"
        ? { host: field.defaultHost ?? "127.0.0.1", port: String(field.defaultPort ?? 11434) }
        : "";
  }
  return values;
}

function hasRequiredValue(field: ProviderConfigFieldDefinition, value: unknown): boolean {
  if (!field.required) return true;
  switch (field.type) {
    case "secret":
      return typeof value === "string" && value.trim().length > 0;
    case "host+port":
      return isValidHostPort(value);
    case "url":
      return isValidHttpUrl(value);
  }
}

function isValidHttpUrl(value: unknown): boolean {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidHostPort(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { host, port } = value as { host?: unknown; port?: unknown };
  if (typeof host !== "string" || !host.trim()) return false;
  const parsed =
    typeof port === "number" ? port : typeof port === "string" && port.trim() ? Number(port) : NaN;
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65_535;
}

function hostPort(value: unknown, defaultHost?: string, defaultPort?: number) {
  const fallback = { host: defaultHost ?? "", port: defaultPort ? String(defaultPort) : "" };
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const { host, port } = value as { host?: unknown; port?: unknown };
  return {
    host: typeof host === "string" ? host : fallback.host,
    port: typeof port === "number" ? String(port) : typeof port === "string" ? port : fallback.port,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Something went wrong.";
}
