import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { create } from "zustand";
import type { MarketplaceCatalogInfo } from "@shared/ipc";
import type { MarketplaceComponent, MarketplacePlugin } from "@shared/marketplace/catalog";

import { Button } from "@hanoki/ui/components/button";
import { Empty } from "@hanoki/ui/components/empty";
import { Input } from "@hanoki/ui/components/input";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsLink,
  SettingsLinkText,
  SettingsMark,
  SettingsMessage,
  SettingsPicture,
  SettingsRow,
  SettingsValue,
  matchesQuery,
  useSettingsSearch,
} from "@hanoki/ui/components/settings";
import { useAddMarketplaceServer } from "@/mutations/mcp-servers";
import { listMcpServersQueryOptions } from "@/queries/mcp-servers";
import { PluginIcon } from "./marketplace-icon";
import { SignInMessages, errorMessage, useSignInWait } from "./mcp-sign-in";
import { OptionSelect } from "./option-select";
import { useSettingsNavigation } from "./settings-address";
import { findAddedServer, useMarketplace } from "./use-marketplace";

const ALL = "all";

interface MarketplaceView {
  query: string;
  category: string;
  /** The plugin whose page was opened from the list, to come back to. */
  openedId: string | null;
}

/** Outlives the list, so coming back from a plugin finds it as it was left. */
export const useMarketplaceView = create<MarketplaceView>()(() => ({
  query: "",
  category: ALL,
  openedId: null,
}));

export function MarketplaceSection() {
  const { query: settingsQuery } = useSettingsSearch();
  // Searching settings looks through every section, which is no reason to go online.
  const { catalog, error, isFetching, retry } = useMarketplace({ isOnline: !settingsQuery });

  if (settingsQuery) {
    return catalog ? <FoundPlugins catalog={catalog} query={settingsQuery} /> : null;
  }
  return (
    <>
      <SettingsHeader
        title="Marketplace"
        description="Connect services you use, so models can work with them in your chats."
      />
      {catalog ? (
        <>
          {error ? (
            <OutdatedMessage savedAt={catalog.savedAt} isRetrying={isFetching} onRetry={retry} />
          ) : null}
          <PluginBrowser catalog={catalog} />
        </>
      ) : error ? (
        <Empty
          size="page"
          className="mt-16"
          title="The marketplace didn't load"
          action={
            <Button onClick={retry} busyLabel={isFetching ? "Trying again…" : undefined}>
              Try again
            </Button>
          }
        >
          {errorMessage(error)} Check your connection.
        </Empty>
      ) : (
        <SettingsMessage>Loading the marketplace…</SettingsMessage>
      )}
    </>
  );
}

function OutdatedMessage({
  savedAt,
  isRetrying,
  onRetry,
}: {
  savedAt: number;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const date = new Date(savedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
  return (
    <div className="mb-3 flex items-center gap-3">
      <SettingsMessage className="min-w-0 flex-1">
        Hanoki couldn't reach the marketplace. This is the copy saved on {date}.
      </SettingsMessage>
      <Button size="s" onClick={onRetry} busyLabel={isRetrying ? "Trying again…" : undefined}>
        Try again
      </Button>
    </div>
  );
}

function PluginBrowser({ catalog }: { catalog: MarketplaceCatalogInfo }) {
  const { go } = useSettingsNavigation();
  const { data: servers = [] } = useQuery(listMcpServersQueryOptions);
  const { query, category, openedId } = useMarketplaceView();
  const searchRef = React.useRef<HTMLInputElement>(null);
  const openedRef = React.useRef<HTMLButtonElement>(null);

  // Settings puts each page at its top first, so this has to come after layout effects.
  React.useEffect(() => {
    openedRef.current?.focus();
    useMarketplaceView.setState({ openedId: null });
  }, []);

  const categories = [
    { id: ALL, label: "All categories" },
    ...catalog.categories
      .filter(({ id }) => catalog.plugins.some((plugin) => plugin.categories.includes(id)))
      .map(({ id, name }) => ({ id, label: name })),
  ];
  // A newer catalog may have dropped the category that was picked.
  const shownCategory = categories.some(({ id }) => id === category) ? category : ALL;
  const plugins = catalog.plugins.filter(
    (plugin) =>
      (shownCategory === ALL || plugin.categories.includes(shownCategory)) &&
      matchesQuery(query.trim(), plugin.name, plugin.description, plugin.author.name),
  );

  function clear() {
    useMarketplaceView.setState({ query: "", category: ALL });
    searchRef.current?.focus();
  }

  return (
    <>
      <div className="mb-4 flex gap-1.5">
        <Input
          ref={searchRef}
          className="min-w-0 flex-1"
          icon={Search01Icon}
          role="searchbox"
          aria-label="Search the marketplace"
          placeholder="Search the marketplace"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => useMarketplaceView.setState({ query: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              event.stopPropagation();
              useMarketplaceView.setState({ query: "" });
            }
          }}
          end={
            query ? (
              <Button
                size="s"
                icon={Cancel01Icon}
                label="Clear the marketplace search"
                onClick={() => {
                  useMarketplaceView.setState({ query: "" });
                  searchRef.current?.focus();
                }}
              />
            ) : null
          }
        />
        <OptionSelect
          label="Category"
          value={shownCategory}
          options={categories}
          onChange={(next) => useMarketplaceView.setState({ category: next })}
        />
      </div>
      <p aria-live="polite" className="sr-only">
        {plugins.length === 1 ? "1 plugin" : `${plugins.length} plugins`}
      </p>
      {plugins.length === 0 ? (
        <Empty
          size="page"
          className="mt-16"
          title="Nothing matches"
          action={<Button onClick={clear}>Show everything</Button>}
        >
          You can add any other server by its address in Tools and MCP.
        </Empty>
      ) : (
        <ul className="-mx-3 grid gap-x-2 @min-[600px]:grid-cols-2">
          {plugins.map((plugin) => (
            <li key={plugin.id} className="min-w-0">
              <SettingsLink
                ref={plugin.id === openedId ? openedRef : undefined}
                size="l"
                onClick={() => {
                  useMarketplaceView.setState({ openedId: plugin.id });
                  go(`marketplace/${plugin.id}`);
                }}
              >
                <SettingsMark>
                  <PluginIcon src={plugin.icon} />
                </SettingsMark>
                <SettingsLinkText title={plugin.name} description={plugin.description} />
                {plugin.components.every((component) =>
                  findAddedServer(servers, plugin.id, component),
                ) ? (
                  <SettingsValue>Added</SettingsValue>
                ) : null}
              </SettingsLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** By name only: descriptions share words such as “search” with half of the settings. */
function FoundPlugins({ catalog, query }: { catalog: MarketplaceCatalogInfo; query: string }) {
  const { go } = useSettingsNavigation();
  return (
    <SettingsGroup title="Plugins">
      {catalog.plugins
        .filter((plugin) => matchesQuery(query, plugin.name))
        .map((plugin) => (
          <SettingsRow
            key={plugin.id}
            leading={<PluginIcon src={plugin.icon} />}
            title={plugin.name}
            description={plugin.description}
            control={
              <Button
                aria-label={`Open ${plugin.name}`}
                onClick={() => go(`marketplace/${plugin.id}`)}
              >
                Open
              </Button>
            }
          />
        ))}
    </SettingsGroup>
  );
}

export function MarketplacePluginSection({ pluginId }: { pluginId: string }) {
  const { catalog, error, isFetching, retry } = useMarketplace({ isOnline: true });
  const plugin = catalog?.plugins.find(({ id }) => id === pluginId);

  if (plugin && catalog) return <PluginPage plugin={plugin} catalog={catalog} />;
  if (isFetching && !error) {
    return (
      <>
        <SettingsHeader back={<BackButton />} title="Marketplace" />
        <SettingsMessage>Loading the marketplace…</SettingsMessage>
      </>
    );
  }
  return (
    <SettingsHeader
      back={<BackButton />}
      title={error ? "The marketplace didn't load" : "Not in the marketplace any more"}
      description={
        error
          ? `${errorMessage(error)} Check your connection.`
          : "If you added it, it's still in Tools and MCP and keeps working."
      }
      actions={
        error ? (
          <Button onClick={retry} busyLabel={isFetching ? "Trying again…" : undefined}>
            Try again
          </Button>
        ) : null
      }
    />
  );
}

function PluginPage({
  plugin,
  catalog,
}: {
  plugin: MarketplacePlugin;
  catalog: MarketplaceCatalogInfo;
}) {
  const [picture] = plugin.images;
  const [failedPicture, setFailedPicture] = React.useState<string | null>(null);
  const categories = catalog.categories
    .filter(({ id }) => plugin.categories.includes(id))
    .map(({ name }) => name);

  return (
    <>
      <SettingsHeader
        back={<BackButton />}
        leading={
          <SettingsMark>
            <PluginIcon src={plugin.icon} />
          </SettingsMark>
        }
        title={plugin.name}
        description={plugin.description}
      />
      <SettingsGroup title="What it adds">
        {plugin.components.map((component) => (
          <ComponentRow key={component.id} plugin={plugin} component={component} />
        ))}
        <SettingsMessage>
          You sign in in your browser, and the sign-in is kept encrypted on this computer. Tools the
          server marks as read-only run without asking; the others ask you first.
        </SettingsMessage>
      </SettingsGroup>
      {picture && picture.src !== failedPicture ? (
        <SettingsPicture
          className="mt-6"
          src={picture.src}
          alt={picture.alt}
          onError={() => setFailedPicture(picture.src)}
        />
      ) : null}
      <SettingsGroup title="About">
        <SettingsRow
          title="Made by"
          inline
          control={
            plugin.author.url ? (
              <WebLink href={plugin.author.url}>{plugin.author.name}</WebLink>
            ) : (
              <SettingsValue>{plugin.author.name}</SettingsValue>
            )
          }
        />
        {categories.length > 0 ? (
          <SettingsRow
            title={categories.length === 1 ? "Category" : "Categories"}
            inline
            control={<SettingsValue>{categories.join(", ")}</SettingsValue>}
          />
        ) : null}
        <SettingsRow
          title="Links"
          control={
            <>
              {plugin.links.website ? <WebLink href={plugin.links.website}>Website</WebLink> : null}
              {plugin.links.docs ? <WebLink href={plugin.links.docs}>Guide</WebLink> : null}
              {plugin.links.repository ? (
                <WebLink href={plugin.links.repository}>Source code</WebLink>
              ) : null}
            </>
          }
        />
      </SettingsGroup>
    </>
  );
}

function ComponentRow({
  plugin,
  component,
}: {
  plugin: MarketplacePlugin;
  component: MarketplaceComponent;
}) {
  const { go } = useSettingsNavigation();
  const { data: servers } = useQuery(listMcpServersQueryOptions);
  const addServer = useAddMarketplaceServer();
  const signIn = useSignInWait(addServer);
  const server = findAddedServer(servers ?? [], plugin.id, component);

  return (
    <SettingsRow
      title="MCP server"
      description={<span className="break-all">{component.url}</span>}
      control={
        server ? (
          <>
            <SettingsValue>{server.needsSignIn ? "Signed out" : "Added"}</SettingsValue>
            <Button onClick={() => go(`tools/${server.id}`)}>
              {server.needsSignIn ? "Sign in again" : "Manage"}
            </Button>
          </>
        ) : (
          <>
            {addServer.isPending ? <Button onClick={signIn.cancel}>Cancel</Button> : null}
            <Button
              variant="primary"
              disabled={!servers}
              busyLabel={addServer.isPending ? "Signing in…" : undefined}
              onClick={() => void signIn.start({ pluginId: plugin.id, componentId: component.id })}
            >
              Add and sign in
            </Button>
          </>
        )
      }
    >
      {server && addServer.isSuccess ? (
        <SettingsMessage tone="done" title={`${plugin.name} is added`}>
          Turn it on in a chat, beside its other tools, to use it there.
        </SettingsMessage>
      ) : signIn.isPending || signIn.error ? (
        <SignInMessages signIn={signIn} title="It wasn't added" />
      ) : null}
    </SettingsRow>
  );
}

function BackButton() {
  const { go } = useSettingsNavigation();
  return (
    <Button variant="ghost" size="s" icon={ArrowLeft01Icon} onClick={() => go("marketplace")}>
      Marketplace
    </Button>
  );
}

function WebLink({ href, children }: { href: string; children: string }) {
  return (
    <Button
      variant="ghost"
      iconEnd={ArrowUpRight01Icon}
      render={<a href={href} target="_blank" rel="noreferrer" />}
    >
      {children}
    </Button>
  );
}
