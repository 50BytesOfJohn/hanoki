import { previewWindow, useIsPreviewing } from "@/features/appearance/shown";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  DropletIcon,
  Globe02Icon,
  PaintBrush01Icon,
  QuillWrite01Icon,
  Search01Icon,
  SlidersHorizontalIcon,
  Wrench01Icon,
  Cancel01Icon,
  DashboardSquare01Icon,
  Store01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { WorkspaceInfo } from "@shared/ipc";

import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@hanoki/ui/components/alert-dialog";
import { Button } from "@hanoki/ui/components/button";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import { Icon } from "@hanoki/ui/components/icon";
import { Input } from "@hanoki/ui/components/input";
import { Page, PanelNote, PanelScroll, PanelSection } from "@hanoki/ui/components/panel";
import { Row, RowAction, RowEnd, RowIcon, RowItem, RowLabel } from "@hanoki/ui/components/row";
import {
  SettingsHeader,
  SettingsNavHeader,
  SettingsNavLabel,
  SettingsPage,
  SettingsSearch,
  matchesQuery,
} from "@hanoki/ui/components/settings";
import { WorkspaceAvatar } from "@/features/workspace/workspace-avatar";
import { getProviderIconById } from "@/lib/provider-icons";
import { listProvidersQueryOptions } from "@/queries/providers";
import { listWorkspacesQueryOptions } from "@/queries/workspaces";
import { AddProviderSection, ProviderSetupSection } from "./add-provider-section";
import { AppearanceSection } from "./appearance-section";
import { GeneralSection } from "./general-section";
import { MarketplacePluginSection, MarketplaceSection } from "./marketplace-section";
import { AddMcpServerSection, McpServerSection } from "./mcp-server-section";
import { ProviderSection } from "./provider-section";
import { RefinePresetSection, RefineSection } from "./refine-section";
import {
  DEFAULT_SETTINGS_ADDRESS,
  useSettingsAddress,
  useSettingsNavigation,
  type SettingsAddress,
} from "./settings-address";
import { SettingsDirtyContext } from "./settings-dirty";
import { SettingsScrollContext } from "./settings-scroll";
import { SumiSection } from "./sumi-section";
import { ToolsSection } from "./tools-section";
import { WebSection } from "./web-section";
import { WorkspaceAppearanceSection } from "./workspace-appearance-section";
import { NewWorkspaceSection, WorkspaceSection } from "./workspace-section";
import { WorkspacesSection } from "./workspaces-section";

/** The app's own sections, in the order the list shows them. Search covers these. */
const APP_SECTIONS: ReadonlyArray<{
  id: string;
  name: string;
  icon: IconSvgElement;
  Section: () => React.ReactNode;
}> = [
  { id: "general", name: "General", icon: SlidersHorizontalIcon, Section: GeneralSection },
  { id: "appearance", name: "Appearance", icon: PaintBrush01Icon, Section: AppearanceSection },
  { id: "sumi", name: "Sumi", icon: DropletIcon, Section: SumiSection },
  { id: "refine", name: "Refine", icon: QuillWrite01Icon, Section: RefineSection },
  { id: "web", name: "Web search", icon: Globe02Icon, Section: WebSection },
  { id: "tools", name: "Tools and MCP", icon: Wrench01Icon, Section: ToolsSection },
  { id: "marketplace", name: "Marketplace", icon: Store01Icon, Section: MarketplaceSection },
  {
    id: "workspaces",
    name: "Workspaces",
    icon: DashboardSquare01Icon,
    Section: WorkspacesSection,
  },
];

/**
 * Settings (DECISIONS.md, Settings · the container and round 1): a large dialog in the frame's
 * ground, the sections on the left, the open one on a page card. Its address lives in the
 * `settings` search parameter; ⌘, and the rail open the last section shown.
 */
export function SettingsDialog() {
  const address = useSettingsAddress();
  const { open, close } = useSettingsNavigation();
  const preview = useIsPreviewing();
  const [dirty, setDirty] = React.useState(false);
  const [asking, setAsking] = React.useState(false);

  useHotkey("Mod+,", () => open(), { ignoreInputs: false });

  return (
    <Dialog
      open={address !== null}
      onOpenChange={(next) => {
        if (!next && preview) previewWindow(null);
        else if (!next) close();
      }}
      dismissible={!dirty}
      onDismissAttempt={() => setAsking(true)}
    >
      <DialogContent size="l" ground="frame" preview={preview} aria-label="Settings">
        {preview ? (
          <Button autoFocus onClick={() => previewWindow(null)}>
            Back to Appearance
          </Button>
        ) : null}
        <SettingsDirtyContext.Provider value={setDirty}>
          {address !== null && !preview ? <SettingsWindow address={address} /> : null}
        </SettingsDirtyContext.Provider>
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogContent>
            <AlertDialogTitle>Discard what you typed?</AlertDialogTitle>
            <AlertDialogDescription>It hasn't been saved yet.</AlertDialogDescription>
            <AlertDialogActions>
              <AlertDialogClose>Keep editing</AlertDialogClose>
              <AlertDialogClose
                variant="confirm"
                action={() => {
                  setDirty(false);
                  close();
                }}
              >
                Discard
              </AlertDialogClose>
            </AlertDialogActions>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

function SettingsWindow({ address }: { address: SettingsAddress }) {
  const [query, setQuery] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const isSearching = query.trim().length > 0;
  const counts = useResultCounts(scrollRef, isSearching ? query : "");

  useHotkey("Mod+F", () => searchRef.current?.focus(), { ignoreInputs: false });

  // A result that opens a page of its own leaves the search for it.
  React.useEffect(() => setQuery(""), [address]);

  // A new section starts at its top.
  React.useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [address, isSearching]);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[232px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="flex min-h-0 flex-col">
        <SettingsNavHeader>
          <DialogTitle>Settings</DialogTitle>
        </SettingsNavHeader>
        <PanelSection className="pb-2.5">
          <Input
            ref={searchRef}
            icon={Search01Icon}
            type="text"
            role="searchbox"
            aria-label="Search settings"
            placeholder="Search settings"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                event.stopPropagation();
                setQuery("");
              }
            }}
            end={
              query ? (
                <Button
                  size="s"
                  icon={Cancel01Icon}
                  label="Clear the search"
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                />
              ) : null
            }
          />
        </PanelSection>
        <PanelScroll>
          <SectionList
            address={address}
            query={query.trim()}
            counts={counts}
            onPick={() => setQuery("")}
          />
        </PanelScroll>
      </nav>
      <Page className="my-1.5 me-1.5 h-auto">
        <DialogCloseButton label="Close settings" className="z-20" />
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <SettingsScrollContext.Provider value={scrollRef}>
            <SettingsPage>
              {isSearching ? (
                <SearchResults query={query} counts={counts} />
              ) : (
                <Section address={address} />
              )}
            </SettingsPage>
          </SettingsScrollContext.Provider>
        </div>
      </Page>
    </div>
  );
}

function SectionList({
  address,
  query,
  counts,
  onPick,
}: {
  address: SettingsAddress;
  query: string;
  counts: Record<string, number>;
  onPick: () => void;
}) {
  const { go } = useSettingsNavigation();
  const { data: workspaces = [] } = useQuery(listWorkspacesQueryOptions);
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const pick = (next: SettingsAddress) => {
    onPick();
    go(next);
  };
  const isCurrent = (target: SettingsAddress) =>
    !query && (address === target || address.startsWith(`${target}/`));

  const sections = APP_SECTIONS.filter((section) =>
    // Outside a search, Workspaces heads its own group below.
    query ? counts[section.id] || matchesQuery(query, section.name) : section.id !== "workspaces",
  );
  const shownWorkspaces = workspaces.filter((workspace) => matchesQuery(query, workspace.name));
  const shownProviders = providers.filter((provider) => matchesQuery(query, provider.displayName));
  // Adding a provider is a level under Providers: its row stays current there.
  const providersCurrent = (id: string) => isCurrent(`providers/${id}`) && id !== "new";

  return (
    <>
      {sections.map((section) => (
        <Row
          key={section.id}
          size="l"
          current={isCurrent(section.id)}
          render={<button type="button" onClick={() => pick(section.id)} />}
        >
          <RowIcon icon={section.icon} />
          <RowLabel>{section.name}</RowLabel>
          {query && counts[section.id] ? <RowEnd>{counts[section.id]}</RowEnd> : null}
        </Row>
      ))}

      {!query || shownWorkspaces.length > 0 ? (
        <>
          {query ? (
            <SettingsNavLabel>Workspaces</SettingsNavLabel>
          ) : (
            <ul className="mt-4">
              <RowItem>
                <Row
                  size="l"
                  current={address === "workspaces" || address === "workspaces/new"}
                  render={<button type="button" onClick={() => pick("workspaces")} />}
                >
                  <RowIcon icon={DashboardSquare01Icon} />
                  <RowLabel>Workspaces</RowLabel>
                </Row>
                <RowAction
                  className="top-1.25"
                  icon={Add01Icon}
                  label="New workspace"
                  onClick={() => pick("workspaces/new")}
                />
              </RowItem>
            </ul>
          )}
          {shownWorkspaces.map((workspace) => (
            <WorkspaceRows
              key={workspace.id}
              workspace={workspace}
              address={query ? null : address}
              onPick={pick}
            />
          ))}
        </>
      ) : null}

      {!query || shownProviders.length > 0 ? (
        <>
          <SettingsNavLabel
            className="mt-3"
            action={
              query ? null : (
                <Button
                  size="s"
                  icon={Add01Icon}
                  label="Add a provider"
                  onClick={() => pick("providers/new")}
                />
              )
            }
          >
            Providers
          </SettingsNavLabel>
          {shownProviders.map((provider) => {
            const ProviderIcon = getProviderIconById(provider.catalogId);
            return (
              <Row
                key={provider.id}
                size="l"
                current={providersCurrent(provider.id)}
                render={<button type="button" onClick={() => pick(`providers/${provider.id}`)} />}
              >
                <RowIcon>
                  <ProviderIcon className="size-3.5" />
                </RowIcon>
                <RowLabel>{provider.displayName}</RowLabel>
              </Row>
            );
          })}
          {!query && providers.length === 0 ? (
            <PanelNote>None yet. Add one to start chatting.</PanelNote>
          ) : null}
        </>
      ) : null}

      {query &&
      sections.length === 0 &&
      shownWorkspaces.length === 0 &&
      shownProviders.length === 0 ? (
        <PanelNote>Nothing matches.</PanelNote>
      ) : null}
    </>
  );
}

/** A workspace, with its pages under it while one of them is open. Picking it again folds them. */
function WorkspaceRows({
  workspace,
  address,
  onPick,
}: {
  workspace: WorkspaceInfo;
  /** Null while searching, when only names are listed. */
  address: SettingsAddress | null;
  onPick: (address: SettingsAddress) => void;
}) {
  const [isFolded, setIsFolded] = React.useState(false);
  const home = `workspaces/${workspace.id}`;
  const appearance = `${home}/appearance`;
  const isExpanded = address === appearance || (address === home && !isFolded);

  return (
    <>
      <Row
        size="l"
        current={address === home}
        render={
          <button
            type="button"
            aria-expanded={address === null ? undefined : isExpanded}
            onClick={() => {
              setIsFolded(address === home && !isFolded);
              onPick(home);
            }}
          />
        }
      >
        <RowIcon>
          <WorkspaceAvatar workspace={workspace} size="s" />
        </RowIcon>
        <RowLabel>{workspace.name}</RowLabel>
        {address === null ? null : (
          <RowEnd>
            <Icon icon={isExpanded ? ArrowDown01Icon : ArrowRight01Icon} size={14} />
          </RowEnd>
        )}
      </Row>
      {isExpanded ? (
        <Row
          size="l"
          level={1}
          current={address === appearance}
          render={<button type="button" onClick={() => onPick(appearance)} />}
        >
          <RowIcon icon={PaintBrush01Icon} />
          <RowLabel>Appearance</RowLabel>
        </Row>
      ) : null}
    </>
  );
}

function Section({ address }: { address: SettingsAddress }) {
  const [kind, id, rest] = address.split("/");
  const app = APP_SECTIONS.find((section) => section.id === address);
  if (app) return <app.Section />;
  if (kind === "refine" && id)
    return <RefinePresetSection key={id} presetId={id === "new" ? null : id} />;
  if (kind === "tools" && id === "new") return <AddMcpServerSection />;
  if (kind === "tools" && id) return <McpServerSection key={id} serverId={id} />;
  if (kind === "marketplace" && id) return <MarketplacePluginSection key={id} pluginId={id} />;
  if (kind === "workspaces" && id === "new") return <NewWorkspaceSection />;
  if (kind === "workspaces" && id && rest === "appearance")
    return <WorkspaceAppearanceSection key={id} workspaceId={id} />;
  if (kind === "workspaces" && id) return <WorkspaceSection workspaceId={id} />;
  if (kind === "providers" && id === "new" && rest)
    return <ProviderSetupSection catalogId={rest} />;
  if (kind === "providers" && id === "new") return <AddProviderSection />;
  if (kind === "providers" && id) return <ProviderSection providerId={id} />;
  return <Section address={DEFAULT_SETTINGS_ADDRESS} />;
}

/** Every app section, filtered to the rows that match; each section counts its own. */
function SearchResults({ query, counts }: { query: string; counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return (
    <>
      <SettingsHeader
        title={
          total > 0
            ? `${total} ${total === 1 ? "setting" : "settings"} for “${query.trim()}”`
            : `Nothing for “${query.trim()}”`
        }
        description={
          total > 0
            ? "Change them here, or pick a section to see them in place."
            : "Try another word, or look through the sections on the left."
        }
      />
      {APP_SECTIONS.map((section) => (
        <div
          key={section.id}
          data-settings-section={section.id}
          className="mt-8 first-of-type:mt-0 empty:hidden"
        >
          <SettingsSearch query={query} section={section.name}>
            <section.Section />
          </SettingsSearch>
        </div>
      ))}
    </>
  );
}

/**
 * How many rows each section shows for a search. Rows render (or don't) from the query, so they
 * are counted in the page after each change.
 */
function useResultCounts(
  scrollRef: React.RefObject<HTMLDivElement | null>,
  query: string,
): Record<string, number> {
  const [counts, setCounts] = React.useState<Record<string, number>>({});

  React.useEffect(() => {
    const root = scrollRef.current;
    if (!root || !query.trim()) {
      setCounts({});
      return;
    }
    const count = () => {
      const next: Record<string, number> = {};
      root.querySelectorAll<HTMLElement>("[data-settings-section]").forEach((element) => {
        next[element.dataset.settingsSection ?? ""] = element.querySelectorAll(
          "[data-slot=settings-row]",
        ).length;
      });
      setCounts((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    count();
    const observer = new MutationObserver(count);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [scrollRef, query]);

  return counts;
}
