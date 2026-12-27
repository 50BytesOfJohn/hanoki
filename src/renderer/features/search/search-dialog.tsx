import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import { Folder01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@hanoki/ui/components/button";
import {
  Command,
  CommandBar,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandMatch,
  KeyHint,
  KeyHints,
} from "@hanoki/ui/components/command";
import { Dialog, DialogContent } from "@hanoki/ui/components/dialog";
import { Empty } from "@hanoki/ui/components/empty";
import { Icon } from "@hanoki/ui/components/icon";
import { Spacer } from "@hanoki/ui/components/stack";
import { Toggle, ToggleGroup } from "@hanoki/ui/components/toggle";
import type { ChatTreeSnapshot, TextSearchMatch } from "@shared/ipc";

import { chatTreeApi } from "@/api/chat-tree";
import { formatAge, selectActiveItemId } from "@/features/chat/chat-sidebar-tree";
import { requestMessageReveal } from "@/features/chat/message-reveal";
import { requestSidebarFolderReveal } from "@/features/chat/sidebar-reveal";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_NAMES,
  ITEM_TYPE_PLURALS,
} from "@/features/items/item-type-icon";
import { useShellPreferences } from "@/features/shell/shell-store";
import { getFrontEditor } from "@/features/workspace/front-pane";
import { useWorkspaceStore } from "@/features/workspace/store";
import { getMatchRanges } from "@/lib/fuzzy-search";
import { queryKeys } from "@/queries/keys";
import {
  createEntryIndex,
  getSearchEntries,
  SEARCH_FILTERS,
  searchEntries,
  type SearchEntry,
  type SearchFilter,
  TEXT_SEARCH_FILTERS,
} from "./search-data";
import { MIN_TEXT_QUERY_LENGTH, useTextMatches } from "./use-text-matches";

/** Rows drawn at once; reaching the last one draws as many again. */
const PAGE_SIZE = 60;

const FILTER_NAMES = {
  all: "Everything",
  ...ITEM_TYPE_PLURALS,
  folder: "Folders",
} satisfies Record<SearchFilter, string>;

/**
 * Search (DECISIONS.md, Search): ⌘K over the window. Finds every item and folder in the workspace
 * by name, forgiving typos, and looks inside chats and notes when asked to. Mounted by the shell, so it works with the sidebar closed.
 */
export function SearchDialog() {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const open = useShellPreferences((state) => state.searchOpen);
  const setOpen = useShellPreferences((state) => state.setSearchOpen);
  // Leaving with an item puts the cursor in it; closing without one goes back to where you were.
  const [openedItem, setOpenedItem] = React.useState(false);
  const { data: snapshot } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId ?? ""),
    queryFn: () => chatTreeApi.getTree(workspaceId ?? ""),
    enabled: open && workspaceId !== null,
  });

  const toggle = (next: boolean) => {
    setOpenedItem(false);
    setOpen(next);
  };

  useHotkey(
    "Mod+K",
    () => {
      // Nothing behind a dialog changes while it is open (DECISIONS.md, Dialogs · Scope).
      if (open || !document.querySelector('[data-slot="dialog-content"][data-open]')) {
        toggle(!open);
      }
    },
    { ignoreInputs: false },
  );

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogContent
        size="command"
        ground="frame"
        aria-label="Search"
        initialFocus="[data-search-field]"
        finalFocus={openedItem ? getFrontEditor : "trigger"}
      >
        <SearchCommand
          workspaceId={workspaceId}
          snapshot={snapshot}
          onDone={(entry) => {
            setOpenedItem(entry.type !== "folder");
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

interface SearchResult {
  entry: SearchEntry;
  /** Where the text was found; only when looking inside. */
  match?: TextSearchMatch;
}

function SearchCommand({
  workspaceId,
  snapshot,
  onDone,
}: {
  workspaceId: string | null;
  snapshot: ChatTreeSnapshot | undefined;
  onDone: (entry: SearchEntry) => void;
}) {
  const formatHotkey = useFormatForDisplay();
  const openItemId = useWorkspaceStore(selectActiveItemId);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<SearchFilter>("all");
  // Off each time search opens: names are what is usually meant, and text matches far more.
  const [isInside, setIsInside] = React.useState(false);
  // Enter pressed before the text matches for what is typed were in; opens the best once they are.
  const [enter, setEnter] = React.useState<{ inNewTab: boolean } | null>(null);
  // Null until an arrow or the pointer picks a row: the best one is highlighted.
  const [pickedId, setPickedId] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState(PAGE_SIZE);

  const index = React.useMemo(
    () => createEntryIndex(snapshot ? getSearchEntries(snapshot) : []),
    [snapshot],
  );
  // Not deferred: Enter has to open the best match for what is typed, not for a letter ago.
  const { entries, counts } = React.useMemo(
    () => searchEntries(index, query, filter),
    [filter, index, query],
  );
  const trimmedQuery = query.trim();
  const text = useTextMatches(
    workspaceId,
    trimmedQuery,
    filter === "chat" || filter === "markdown" ? filter : null,
    isInside,
  );
  const entriesById = React.useMemo(
    () => new Map(index.items.map((entry) => [entry.id, entry])),
    [index],
  );
  const results: SearchResult[] = isInside
    ? text.matches.flatMap((match) => {
        const entry = entriesById.get(match.itemId);
        return entry ? { entry, match } : [];
      })
    : entries.map((entry) => ({ entry }));
  const rows = results.slice(0, shown);
  // Before typing, ⌘K ↵ goes back to the item before this one.
  const best = trimmedQuery
    ? rows[0]
    : (rows.find(({ entry }) => entry.id !== openItemId) ?? rows[0]);
  const highlightedId = rows.some(({ entry }) => entry.id === pickedId)
    ? pickedId
    : (best?.entry.id ?? null);

  const startOver = () => {
    setPickedId(null);
    setShown(PAGE_SIZE);
    setEnter(null);
  };
  const showFilter = (next: SearchFilter) => {
    setFilter(next);
    startOver();
  };

  const lookInside = (next: boolean) => {
    setIsInside(next);
    if (next && !isTextFilter(filter)) setFilter("all");
    startOver();
  };

  const openResult = ({ entry, match }: SearchResult, inNewTab: boolean) => {
    const { id, type, folderIds } = entry;
    const { openItem, openTab, setSidebarViewMode } = useWorkspaceStore.getState();
    if (type === "folder") {
      setSidebarViewMode("tree");
      useShellPreferences.getState().setLeftOpen(true);
      requestSidebarFolderReveal({ folderId: id, ancestorFolderIds: folderIds });
    } else if (inNewTab) {
      openTab({ type, itemId: id });
    } else {
      openItem(id, type);
    }
    if (match?.messageId) {
      const { messageId, excerpt, ranges } = match;
      const word = ranges[0] ? excerpt.slice(...ranges[0]) : undefined;
      requestMessageReveal({ chatId: id, messageId, word, behavior: "instant" });
    }
    onDone(entry);
  };

  const openBest = React.useEffectEvent((inNewTab: boolean) => {
    setEnter(null);
    if (best) openResult(best, inNewTab);
  });
  React.useEffect(() => {
    if (enter && text.isReady) openBest(enter.inNewTab);
  }, [enter, text.isReady]);

  const filters: readonly SearchFilter[] = isInside ? TEXT_SEARCH_FILTERS : SEARCH_FILTERS;

  return (
    <>
      <Command
        filter={false}
        loop
        query={query}
        onQueryChange={(next) => {
          setQuery(next);
          startOver();
        }}
        value={highlightedId}
        onValueChange={(id, { reason }) => {
          if (reason === "list-navigation" || reason === "item-hover") setPickedId(id);
        }}
        onAction={(id, { event }) => {
          const result = rows.find(({ entry }) => entry.id === id);
          if (!result) return;
          // SAFETY: Enter and clicks carry these keys; any other event reads as neither.
          const { metaKey = false, ctrlKey = false } = event as Partial<KeyboardEvent>;
          openResult(result, metaKey || ctrlKey);
        }}
        onLoadMore={() => setShown((count) => (count < results.length ? count + PAGE_SIZE : count))}
        onKeyDown={(event) => {
          const hasMod = event.metaKey || event.ctrlKey;
          if (hasMod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "f") {
            event.preventDefault();
            if (!event.repeat) lookInside(!isInside);
            return;
          }
          if (event.key === "Enter" && !text.isReady) {
            event.preventDefault();
            setEnter({ inNewTab: hasMod });
            return;
          }
          if (event.key !== "Tab" || event.metaKey || event.ctrlKey || event.altKey) return;
          event.preventDefault();
          const step = event.shiftKey ? -1 : 1;
          const position = filters.indexOf(filter) + step;
          showFilter(filters.at(position % filters.length) ?? "all");
        }}
        className="flex-1"
      >
        <CommandInput
          data-search-field
          aria-label="Search"
          placeholder={isInside ? "Search inside chats and notes" : "Search by name"}
        />
        <CommandBar>
          <ToggleGroup
            aria-label="Show"
            value={[filter]}
            deselectable={false}
            // SAFETY: every toggle in the group has a filter as its value.
            onValueChange={([next]) => showFilter(next as SearchFilter)}
          >
            {filters.map((option) => (
              <Toggle
                key={option}
                size="s"
                value={option}
                // No counts: they would push the filters about with every letter.
                className={
                  !isInside && trimmedQuery && counts[option] === 0 ? "opacity-45" : undefined
                }
                // Keep the caret in the search field.
                onMouseDown={(event) => event.preventDefault()}
              >
                {FILTER_NAMES[option]}
              </Toggle>
            ))}
          </ToggleGroup>
          <Spacer />
          <Toggle
            size="s"
            pressed={isInside}
            onPressedChange={lookInside}
            onMouseDown={(event) => event.preventDefault()}
          >
            Inside text
          </Toggle>
        </CommandBar>
        <CommandList aria-label={trimmedQuery ? "Results" : "Recent"}>
          {rows.map(({ entry, match }) => (
            <SearchRow
              key={entry.id}
              entry={entry}
              match={match}
              query={trimmedQuery}
              current={entry.id === openItemId}
            />
          ))}
        </CommandList>
        <CommandEmpty>
          {isInside ? (
            text.isReady ? (
              <NothingInside query={trimmedQuery} filter={filter} failed={text.error !== null} />
            ) : null
          ) : snapshot ? (
            <NothingFound
              query={trimmedQuery}
              filter={filter}
              others={counts.all}
              onShowEverything={() => showFilter("all")}
              onLookInside={isTextFilter(filter) ? () => lookInside(true) : undefined}
            />
          ) : null}
        </CommandEmpty>
      </Command>
      <KeyHints className="h-9.5 shrink-0 px-3.5">
        <KeyHint keys="↑↓">Choose</KeyHint>
        <KeyHint keys="⇥">Filter</KeyHint>
        <KeyHint keys={formatHotkey("Mod+F").replaceAll(" ", "")}>
          {isInside ? "Names" : "Inside text"}
        </KeyHint>
        <KeyHint keys={formatHotkey("Mod+Enter").replaceAll(" ", "")}>New tab</KeyHint>
        <KeyHint keys="↵">Open</KeyHint>
      </KeyHints>
    </>
  );
}

// Memoized: moving the highlight re-renders the list on every arrow key.
const SearchRow = React.memo(function SearchRow({
  entry,
  match,
  query,
  current,
}: {
  entry: SearchEntry;
  match?: TextSearchMatch;
  query: string;
  current: boolean;
}) {
  const { id, type, title, path, updatedAt } = entry;
  return (
    <CommandItem value={id} size={match ? "l" : "m"} current={current} title={title}>
      <Icon
        icon={type === "folder" ? Folder01Icon : ITEM_TYPE_ICONS[type]}
        size={15}
        label={type === "folder" ? "Folder" : ITEM_TYPE_NAMES[type]}
        className="text-hk-muted"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2.5">
          <CommandMatch text={title} ranges={match ? [] : getMatchRanges(title, query)} />
          {path ? (
            <span className="max-w-[45%] shrink-0 truncate text-hk-label text-hk-muted">
              {path}
            </span>
          ) : null}
        </span>
        {match ? (
          <CommandMatch
            text={match.excerpt}
            ranges={match.ranges}
            className="text-hk-label text-hk-muted"
          />
        ) : null}
      </span>
      {type === "folder" ? null : (
        <span className="shrink-0 text-hk-label text-hk-muted tabular-nums">
          {formatAge(updatedAt)}
        </span>
      )}
    </CommandItem>
  );
});

function NothingFound({
  query,
  filter,
  others,
  onShowEverything,
  onLookInside,
}: {
  query: string;
  filter: SearchFilter;
  /** Matches of every type, so a filter that hides them can say so. */
  others: number;
  onShowEverything: () => void;
  /** Absent for what has no text to look inside. */
  onLookInside?: () => void;
}) {
  const names = filter === "all" ? "Nothing" : `No ${FILTER_NAMES[filter].toLowerCase()}`;
  if (!query) {
    return (
      <Empty size="page" title={filter === "all" ? "Nothing here yet" : `${names} yet`}>
        What you make in this workspace can be found here.
      </Empty>
    );
  }
  return (
    <Empty
      size="page"
      title={`${names} called “${query}”`}
      action={
        filter !== "all" && others > 0 ? (
          <Button variant="secondary" onClick={onShowEverything}>
            Show everything
          </Button>
        ) : onLookInside ? (
          <Button variant="secondary" onClick={onLookInside}>
            Look inside text
          </Button>
        ) : null
      }
    >
      {filter !== "all" && others > 0
        ? `${others} ${others === 1 ? "match" : "matches"} in other types.`
        : "Try fewer letters, or another name."}
    </Empty>
  );
}

function NothingInside({
  query,
  filter,
  failed,
}: {
  query: string;
  filter: SearchFilter;
  failed: boolean;
}) {
  if (failed) {
    return (
      <Empty size="page" title="Search didn’t work">
        Type again to retry. Searching by name still works.
      </Empty>
    );
  }
  if (query.length < MIN_TEXT_QUERY_LENGTH) {
    return (
      <Empty size="page" title="Search what was written">
        Type at least {MIN_TEXT_QUERY_LENGTH} letters.
      </Empty>
    );
  }
  const names = filter === "all" ? "Nothing" : `No ${FILTER_NAMES[filter].toLowerCase()}`;
  return (
    <Empty size="page" title={`${names} with “${query}” inside`}>
      Every word has to be there, spelled as it was written.
    </Empty>
  );
}

function isTextFilter(filter: SearchFilter): boolean {
  return TEXT_SEARCH_FILTERS.some((option) => option === filter);
}
