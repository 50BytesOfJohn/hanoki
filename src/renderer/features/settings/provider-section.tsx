import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDataTransferVerticalIcon,
  Cancel01Icon,
  FilterMailIcon,
  MoreHorizontalIcon,
  RefreshIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import type { ProviderBalance, ProviderInfo } from "@shared/ipc";
import { getSupportedProviderById } from "@shared/providers/catalog";
import { getProviderTypeName, parseProviderName } from "@shared/providers/provider-name";

import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@hanoki/ui/components/alert-dialog";
import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMark,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import { Spinner } from "@hanoki/ui/components/spinner";
import { formatPreciseAmount } from "@/lib/format-balance";
import { createSearchIndex } from "@/lib/fuzzy-search";
import { getProviderIconById } from "@/lib/provider-icons";
import { useSetProviderModelsEnabled, useUpdateModel } from "@/mutations/models";
import {
  useDeleteProvider,
  useRenameProvider,
  useSyncProviderModels,
  useUpdateProviderSecrets,
} from "@/mutations/providers";
import {
  listProviderModelsQueryOptions,
  listProvidersQueryOptions,
  providerBalanceQueryOptions,
} from "@/queries/providers";
import { decorateModel, ProviderModelsList, type DecoratedModel } from "./provider-models-list";
import { SectionNotFound } from "./section-not-found";
import { useSettingsNavigation } from "./settings-address";
import { useSettingsDirty } from "./settings-dirty";

export function ProviderSection({ providerId }: { providerId: string }) {
  const providersQuery = useQuery(listProvidersQueryOptions);
  const provider = providersQuery.data?.find((item) => item.id === providerId);
  // Prepaid providers report what is left on the key; the rest answer null.
  const balanceQuery = useQuery(providerBalanceQueryOptions(providerId));

  if (!provider) {
    return providersQuery.isPending ? null : <SectionNotFound what="This provider" />;
  }

  const ProviderIcon = getProviderIconById(provider.catalogId);
  const typeName = getProviderTypeName(provider.catalogId);

  return (
    <>
      <SettingsHeader
        leading={
          <SettingsMark>
            <ProviderIcon />
          </SettingsMark>
        }
        title={provider.displayName}
        description={
          <>
            {typeName !== provider.displayName ? typeName : null}
            {typeName !== provider.displayName && balanceQuery.data ? (
              <span aria-hidden="true"> · </span>
            ) : null}
            {balanceQuery.data ? <Balance balance={balanceQuery.data} /> : null}
          </>
        }
      />
      <SettingsGroup title="Name">
        <NameRow key={`${provider.id}:${provider.displayName}`} provider={provider} />
      </SettingsGroup>
      <ConnectionGroup key={provider.id} providerId={provider.id} catalogId={provider.catalogId} />
      <ModelsGroup providerId={provider.id} catalogId={provider.catalogId} />
      <RemoveGroup providerId={provider.id} name={provider.displayName} />
    </>
  );
}

function NameRow({ provider }: { provider: ProviderInfo }) {
  const renameProvider = useRenameProvider();
  const [value, setValue] = useState(provider.displayName);
  const [error, setError] = useState<string | null>(null);

  async function commit() {
    if (value.trim() === provider.displayName) {
      setValue(provider.displayName);
      setError(null);
      return;
    }
    const parsed = parseProviderName(value);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    try {
      await renameProvider.mutateAsync({ providerId: provider.id, displayName: parsed.value });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <SettingsRow
      title="Display name"
      htmlFor={`${provider.id}-name`}
      description="Shown in the model picker and everywhere else this provider appears."
      keywords="rename label"
      control={
        <Input
          id={`${provider.id}-name`}
          className="w-55"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          value={value}
          disabled={renameProvider.isPending}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape" && value !== provider.displayName) {
              event.stopPropagation();
              setValue(provider.displayName);
              setError(null);
            }
          }}
        />
      }
    >
      {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
    </SettingsRow>
  );
}

/** Replacing a key. The stored one is never shown; typing a new one replaces it. */
function ConnectionGroup({ providerId, catalogId }: { providerId: string; catalogId: string }) {
  const catalog = getSupportedProviderById(catalogId);
  const updateSecrets = useUpdateProviderSecrets();
  const [values, setValues] = useState<Record<string, string>>({});
  const [isSaved, setIsSaved] = useState(false);
  const fields = catalog ? Object.entries(catalog.configFields) : [];
  const secretFields = fields.filter(([, field]) => field.type === "secret");
  const hasTyped = secretFields.some(([key]) => values[key]?.trim());
  useSettingsDirty(hasTyped);

  if (!catalog) {
    return (
      <SettingsGroup title="Connection">
        <SettingsRow
          title="Not in this version"
          description="This provider is saved, but this build of Hanoki doesn't know it."
        />
      </SettingsGroup>
    );
  }
  if (fields.length === 0) return null;

  function save() {
    const missing = secretFields.find(([key, field]) => field.required && !values[key]?.trim());
    if (!hasTyped || missing) return;
    const config: Record<string, unknown> = {};
    for (const [key] of secretFields) config[key] = values[key] ?? "";
    return updateSecrets.mutateAsync(
      { providerId, config },
      {
        onSuccess: () => {
          setValues({});
          setIsSaved(true);
        },
      },
    );
  }

  return (
    <SettingsGroup title="Connection">
      {fields.map(([key, field]) =>
        field.type === "secret" ? (
          <SettingsRow
            key={key}
            title={field.label}
            htmlFor={`${providerId}-${key}`}
            description="Saved on this computer. Paste a new one to replace it."
            keywords="key secret"
            control={
              <Input
                id={`${providerId}-${key}`}
                className="w-55"
                type="password"
                autoComplete="off"
                placeholder="••••••••"
                value={values[key] ?? ""}
                onChange={(event) => {
                  setValues((current) => ({ ...current, [key]: event.target.value }));
                  setIsSaved(false);
                  updateSecrets.reset();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void save();
                }}
              />
            }
          />
        ) : (
          <SettingsRow
            key={key}
            title={field.label}
            description={field.description}
            control={<SettingsValue>Set</SettingsValue>}
          />
        ),
      )}
      {hasTyped ? (
        <div className="flex justify-end pt-1">
          <Button variant="primary" onClick={save}>
            Replace the key
          </Button>
        </div>
      ) : null}
      {updateSecrets.isError ? (
        <SettingsMessage tone="error" title="The key wasn't replaced">
          {errorMessage(updateSecrets.error)}
        </SettingsMessage>
      ) : null}
      {isSaved ? (
        <SettingsMessage tone="done">
          Replaced. The list of models refreshes in the background.
        </SettingsMessage>
      ) : null}
    </SettingsGroup>
  );
}

const SORT_ORDERS = {
  released: "Newest first",
  name: "Name",
  context: "Largest context",
  price: "Lowest price",
} as const;

type SortOrder = keyof typeof SORT_ORDERS;

function ModelsGroup({ providerId, catalogId }: { providerId: string; catalogId: string }) {
  const [search, setSearch] = useState("");
  const [onlyOn, setOnlyOn] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("released");
  const deferredSearch = useDeferredValue(search);
  const modelsQuery = useQuery(listProviderModelsQueryOptions(providerId));
  const updateModel = useUpdateModel();
  const setAllEnabled = useSetProviderModelsEnabled();
  const syncModels = useSyncProviderModels();
  const models = modelsQuery.data ?? [];

  // "codex" is the ChatGPT sign-in, not a lab: its models are OpenAI's.
  const fallbackCreator = catalogId === "codex" ? "openai" : catalogId;
  const decorated = useMemo(
    () => models.map((model) => decorateModel(model, fallbackCreator)),
    [models, fallbackCreator],
  );
  const searchIndex = useMemo(
    () =>
      createSearchIndex(decorated, (entry) => [
        { text: entry.name },
        { text: entry.model.providerModelId, weight: 0.9 },
        { text: entry.details.creator, weight: 0.7 },
      ]),
    [decorated],
  );
  const visible = useMemo(() => {
    // While searching, the best matches lead and the chosen order breaks ties.
    const ranked = searchIndex.search(deferredSearch, { compareTies: compareBy(sortOrder) });
    return onlyOn ? ranked.filter((entry) => entry.model.isEnabled) : ranked;
  }, [deferredSearch, searchIndex, onlyOn, sortOrder]);

  const enabledCount = models.filter((model) => model.isEnabled).length;
  const isMutating = setAllEnabled.isPending || updateModel.isPending;
  const sync = () => syncModels.mutateAsync(providerId);
  const error = syncModels.error ?? updateModel.error ?? setAllEnabled.error;

  return (
    <SettingsGroup title="Models">
      <SettingsRow
        title={
          modelsQuery.isPending
            ? "Loading models…"
            : `${models.length} models · ${enabledCount} turned on`
        }
        description="Models that are on appear in the model picker."
        keywords="models"
        control={
          <Button icon={RefreshIcon} onClick={sync}>
            Refresh
          </Button>
        }
      />
      {error ? (
        <SettingsMessage tone="error" title="That didn't work">
          {errorMessage(error)}
        </SettingsMessage>
      ) : null}
      {modelsQuery.isError ? (
        <SettingsMessage tone="error" title="The models couldn't load">
          {errorMessage(modelsQuery.error)}
        </SettingsMessage>
      ) : modelsQuery.isPending ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : models.length === 0 ? (
        <SettingsMessage>No models yet. Refresh to fetch them from the provider.</SettingsMessage>
      ) : (
        <>
          <div className="sticky top-0 z-10 -mx-2 flex items-center gap-1 bg-hk-surface px-2 py-2">
            <Input
              className="flex-1"
              icon={Search01Icon}
              type="text"
              role="searchbox"
              aria-label="Search models"
              placeholder="Search models"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              end={
                search ? (
                  <Button
                    size="s"
                    icon={Cancel01Icon}
                    label="Clear the search"
                    onClick={() => setSearch("")}
                  />
                ) : null
              }
            />
            <Menu>
              <MenuTrigger render={<Button icon={ArrowDataTransferVerticalIcon} label="Sort" />} />
              <MenuContent align="end">
                <MenuRadioGroup
                  value={sortOrder}
                  onValueChange={(value) => {
                    if (value in SORT_ORDERS) setSortOrder(value as SortOrder);
                  }}
                >
                  {Object.entries(SORT_ORDERS).map(([value, label]) => (
                    <MenuRadioItem key={value} value={value}>
                      {label}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuContent>
            </Menu>
            <Menu>
              <MenuTrigger render={<Button icon={FilterMailIcon} label="Show" />} />
              <MenuContent align="end">
                <MenuRadioGroup
                  value={onlyOn ? "on" : "all"}
                  onValueChange={(value) => setOnlyOn(value === "on")}
                >
                  <MenuRadioItem value="all">All models</MenuRadioItem>
                  <MenuRadioItem value="on">Only those turned on</MenuRadioItem>
                </MenuRadioGroup>
              </MenuContent>
            </Menu>
            <Menu>
              <MenuTrigger
                render={<Button icon={MoreHorizontalIcon} label="More" disabled={isMutating} />}
              />
              <MenuContent align="end">
                <MenuItem
                  value="all-on"
                  disabled={enabledCount === models.length}
                  onSelect={() => setAllEnabled.mutate({ providerId, isEnabled: true })}
                >
                  Turn all on
                </MenuItem>
                <MenuItem
                  value="all-off"
                  disabled={enabledCount === 0}
                  onSelect={() => setAllEnabled.mutate({ providerId, isEnabled: false })}
                >
                  Turn all off
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
          {visible.length === 0 ? (
            <SettingsMessage>
              Nothing matches. Try other words{onlyOn ? ", or show all models" : ""}.
            </SettingsMessage>
          ) : (
            <ProviderModelsList
              models={visible}
              areSwitchesDisabled={isMutating}
              onModelEnabledChange={(modelId, isEnabled) =>
                updateModel.mutate({ providerId, modelId, input: { isEnabled } })
              }
            />
          )}
        </>
      )}
    </SettingsGroup>
  );
}

function RemoveGroup({ providerId, name }: { providerId: string; name: string }) {
  const { go } = useSettingsNavigation();
  const deleteProvider = useDeleteProvider();

  async function remove() {
    try {
      await deleteProvider.mutateAsync(providerId);
      go("general");
    } catch {
      // Shown in the row.
    }
  }

  return (
    <SettingsGroup title="Remove">
      <AlertDialog
        onOpenChange={(open, { returnValue }) => {
          if (!open && returnValue === "confirm") void remove();
        }}
      >
        <SettingsRow
          title="Remove this provider"
          description="Its key and models leave Hanoki. Chats that used them keep their messages."
          keywords="delete"
          control={
            <AlertDialogTrigger render={<Button variant="danger" />}>Remove…</AlertDialogTrigger>
          }
        >
          {deleteProvider.isError ? (
            <SettingsMessage tone="error" title="It wasn't removed">
              {errorMessage(deleteProvider.error)}
            </SettingsMessage>
          ) : null}
        </SettingsRow>
        <AlertDialogContent>
          <AlertDialogTitle>Remove “{name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Its key and all its models are removed. This can't be undone.
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose>Cancel</AlertDialogClose>
            <AlertDialogClose variant="confirm" value="confirm">
              Remove
            </AlertDialogClose>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsGroup>
  );
}

function Balance({ balance }: { balance: ProviderBalance }) {
  return (
    <span className="tabular-nums">
      {formatPreciseAmount(balance.balance, balance.currency)} left
      {balance.spent !== null
        ? ` · ${formatPreciseAmount(balance.spent, balance.currency)} spent`
        : null}
    </span>
  );
}

function compareBy(sortOrder: SortOrder): (a: DecoratedModel, b: DecoratedModel) => number {
  switch (sortOrder) {
    case "released":
      // Models with no date sink below the dated ones.
      return (a, b) =>
        (b.details.releasedAt ?? -1) - (a.details.releasedAt ?? -1) || compareByName(a, b);
    case "context":
      return (a, b) =>
        (b.details.contextLength ?? -1) - (a.details.contextLength ?? -1) || compareByName(a, b);
    case "price":
      return (a, b) =>
        (a.details.pricing?.input ?? Number.POSITIVE_INFINITY) -
          (b.details.pricing?.input ?? Number.POSITIVE_INFINITY) || compareByName(a, b);
    case "name":
      return compareByName;
  }
}

function compareByName(a: DecoratedModel, b: DecoratedModel): number {
  return a.name.localeCompare(b.name);
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim() ? error.message : "Something went wrong.";
}
