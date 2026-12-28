import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { matchesKeyboardEvent, useFormatForDisplay } from "@tanstack/react-hotkeys";
import {
  Copy01Icon,
  GridViewIcon,
  ListViewIcon,
  Menu01Icon,
  PinIcon,
  PinOffIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { getModelName } from "@shared/models/model-name";
import type { ReasoningEffort } from "@shared/models/reasoning";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
  KeyHint,
  KeyHints,
} from "@hanoki/ui/components/command";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
  createMenuController,
} from "@hanoki/ui/components/menu";
import { Toggle, ToggleGroup } from "@hanoki/ui/components/toggle";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { listEnabledModelsQueryOptions, listRecentModelsQueryOptions } from "@/queries/models";
import { listProvidersQueryOptions } from "@/queries/providers";
import { cn } from "cn";

import {
  buildModelPickerSections,
  createModelSearchIndex,
  getSectionSearchRows,
  isModelPinned,
  resolveModelPickerSection,
  searchModelPickerRows,
  type ModelPickerRow,
  type ModelPickerSection,
} from "./model-picker-data";
import { MODEL_PICKER_HOTKEYS, PINNED_SLOT_HOTKEYS } from "./model-picker-hotkeys";
import { ModelPickerItem } from "./model-picker-item";
import { ModelPickerFoldButton, ModelPickerSections } from "./model-picker-sections";
import { useModelPickerPreferences, type ModelPickerView } from "./model-picker-store";
import { ThinkingMenuContent } from "./thinking-menu";
import { useModelActions } from "./use-model-actions";
import type { ChatModelSelection } from "./use-chat-model-selection";

const EMPTY_RECENTS: never[] = [];

/** Rows drawn at once; reaching the last one draws as many again. */
const PAGE_SIZE = 60;

const VIEWS: { view: ModelPickerView; label: string; icon: typeof Menu01Icon }[] = [
  { view: "list", label: "List", icon: Menu01Icon },
  { view: "details", label: "Details", icon: ListViewIcon },
  { view: "grid", label: "Grid", icon: GridViewIcon },
];

interface ModelPickerCommandProps {
  selection: ChatModelSelection;
  onDone: () => void;
  onOpenLibrary: () => void;
}

/**
 * The model picker (DECISIONS.md, Model picker and thinking): sections on the frame, the list as
 * the page with its search as the first row, the shortcuts under it. A soft ground marks the model
 * in use; a row's thinking word (or ⌘E) opens every level beside the picker.
 */
export function ModelPickerCommand({ selection, onDone, onOpenLibrary }: ModelPickerCommandProps) {
  const { data: models = [] } = useQuery(listEnabledModelsQueryOptions);
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const { data: recents = EMPTY_RECENTS } = useQuery(listRecentModelsQueryOptions);
  const actions = useModelActions();
  const preferences = useModelPickerPreferences();
  const formatHotkey = useFormatForDisplay();
  const formatForDisplay = (hotkey: Parameters<typeof formatHotkey>[0]) =>
    formatHotkey(hotkey).replaceAll(" ", "");
  const [search, setSearch] = React.useState("");
  // Where a search is narrowed to; every new search starts across all models.
  const [searchSectionId, setSearchSectionId] = React.useState("all");
  const [contextRowKey, setContextRowKey] = React.useState<string | null>(null);
  const [thinkingRow, setThinkingRow] = React.useState<ModelPickerRow | null>(null);
  // A controller, not `open`: only opening through it moves focus into the menu.
  const [thinkingMenu] = React.useState(() => createMenuController());
  const rootRef = React.useRef<HTMLDivElement>(null);

  const { view, isFolded } = preferences;
  const currentModelId = selection.model?.id ?? null;
  const deferredSearch = React.useDeferredValue(search);
  const isSearching = deferredSearch.trim().length > 0;
  const searchIndex = React.useMemo(
    () => createModelSearchIndex(models, providers),
    [models, providers],
  );
  const sections = React.useMemo(
    () => buildModelPickerSections({ models, providers, recents }),
    [models, providers, recents],
  );
  const ranked = React.useMemo(
    () => (isSearching ? searchModelPickerRows({ index: searchIndex, query: deferredSearch }) : []),
    [deferredSearch, isSearching, searchIndex],
  );
  const matches = React.useMemo(
    () =>
      isSearching
        ? new Map(
            sections.map((section) => [section.id, getSectionSearchRows(section, ranked).length]),
          )
        : null,
    [isSearching, ranked, sections],
  );

  const activeSection = isSearching
    ? (sections.find((section) => section.id === searchSectionId) ?? sections[0])
    : resolveModelPickerSection(sections, preferences.pickerSectionId, currentModelId);
  const rows = React.useMemo(
    () =>
      !activeSection
        ? []
        : isSearching
          ? getSectionSearchRows(activeSection, ranked)
          : activeSection.rows,
    [activeSection, isSearching, ranked],
  );
  const rowsByKey = React.useMemo(() => new Map(rows.map((row) => [row.key, row])), [rows]);
  const providersById = React.useMemo(
    () => new Map(providers.map((provider) => [provider.id, provider])),
    [providers],
  );
  const pinnedRows = sections.find((section) => section.kind === "pinned")?.rows ?? [];
  // With a single provider account its name on every row is noise.
  const hasSeveralProviders = sections.filter((section) => section.kind === "provider").length > 1;
  const isPinnedSlots = activeSection?.kind === "pinned" && !isSearching;

  const [highlightedKey, setHighlightedKey] = React.useState<string | null>(() =>
    findPreferredRowKey(rows, currentModelId, selection.effort),
  );
  const [shown, setShown] = React.useState(() => countRowsToShow(rows, highlightedKey));
  const highlightedRow = highlightedKey ? rowsByKey.get(highlightedKey) : undefined;
  const contextRow = contextRowKey ? rowsByKey.get(contextRowKey) : undefined;

  const getRowEffort = (row: ModelPickerRow): ReasoningEffort | null =>
    row.effort !== undefined ? row.effort : selection.getEffortFor(row.model);

  const isCurrent = (row: ModelPickerRow) =>
    row.model.id === currentModelId && (!row.isRecent || (row.effort ?? null) === selection.effort);

  const choose = useStableCallback((row: ModelPickerRow, effort?: ReasoningEffort | null) => {
    selection.selectModel(row.model, effort === undefined ? getRowEffort(row) : effort);
    onDone();
  });

  const showSection = (section: ModelPickerSection) => {
    if (isSearching) {
      setSearchSectionId(section.id);
    } else {
      preferences.setPickerSectionId(section.id);
    }
    const sectionRows = isSearching ? getSectionSearchRows(section, ranked) : section.rows;
    const key = findPreferredRowKey(sectionRows, currentModelId, selection.effort);
    setHighlightedKey(key);
    setShown(countRowsToShow(sectionRows, key));
  };

  const openThinking = useStableCallback((row: ModelPickerRow) => {
    const anchor = rootRef.current?.querySelector<HTMLElement>(
      `[data-thinking="${CSS.escape(row.key)}"]`,
    );
    if (!anchor) return;
    setThinkingRow(row);
    void thinkingMenu.open({ anchor, focus: "first" });
  });

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const nativeEvent = event.nativeEvent;

    if (event.key === "Tab" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      const index = sections.findIndex((section) => section.id === activeSection?.id);
      const step = event.shiftKey ? -1 : 1;
      const next = sections[(index + step + sections.length) % sections.length];
      if (next) showSection(next);
      return;
    }

    if (matchesKeyboardEvent(nativeEvent, MODEL_PICKER_HOTKEYS.openLibrary)) {
      event.preventDefault();
      onOpenLibrary();
      return;
    }

    const slot = PINNED_SLOT_HOTKEYS.findIndex((hotkey) =>
      matchesKeyboardEvent(nativeEvent, hotkey),
    );
    if (slot !== -1) {
      const row = pinnedRows[slot];
      if (row) {
        event.preventDefault();
        choose(row);
      }
      return;
    }

    if (!highlightedRow) return;

    if (matchesKeyboardEvent(nativeEvent, MODEL_PICKER_HOTKEYS.editRowEffort)) {
      event.preventDefault();
      openThinking(highlightedRow);
    } else if (matchesKeyboardEvent(nativeEvent, MODEL_PICKER_HOTKEYS.togglePin)) {
      event.preventDefault();
      actions.togglePinned(highlightedRow.model);
    } else if (matchesKeyboardEvent(nativeEvent, MODEL_PICKER_HOTKEYS.hide)) {
      event.preventDefault();
      if (highlightedRow.isRecent) {
        actions.forgetRecent(highlightedRow.model, highlightedRow.effort ?? null);
      } else {
        actions.hide(highlightedRow.model);
      }
    }
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "grid h-113 w-190 max-w-full gap-x-1.5",
        "grid-rows-[minmax(0,1fr)_38px]",
        isFolded ? "grid-cols-[34px_minmax(0,1fr)]" : "grid-cols-[172px_minmax(0,1fr)]",
      )}
    >
      <ModelPickerSections
        sections={sections}
        activeId={activeSection?.id ?? null}
        matches={matches}
        isFolded={isFolded}
        onShow={showSection}
        onOpenLibrary={onOpenLibrary}
      />

      <Menu
        onOpenChange={(open) => {
          if (!open) setContextRowKey(null);
        }}
      >
        <MenuContextTrigger
          render={<div className="flex min-h-0 min-w-0 flex-col pb-0" />}
          onContextMenu={(event) => {
            const key =
              event.target instanceof Element
                ? event.target.closest("[data-row-key]")?.getAttribute("data-row-key")
                : null;
            if (!key) {
              event.preventDefault();
              return;
            }
            setContextRowKey(key);
            setHighlightedKey(key);
          }}
        >
          <Command
            filter={false}
            loop
            query={search}
            onQueryChange={(value) => {
              if (!search.trim() && value.trim()) setSearchSectionId("all");
              setSearch(value);
              setShown(PAGE_SIZE);
            }}
            value={highlightedKey}
            onValueChange={setHighlightedKey}
            onAction={(key) => {
              const row = rowsByKey.get(key);
              if (row) choose(row);
            }}
            onLoadMore={() =>
              setShown((count) => (count < rows.length ? count + PAGE_SIZE : count))
            }
            onKeyDown={handleKeyDown}
            className="h-full"
          >
            <CommandInput
              data-picker-search
              aria-label="Search models"
              placeholder="Search models"
              end={
                <ToggleGroup
                  aria-label="View"
                  value={[view]}
                  deselectable={false}
                  // SAFETY: every toggle in the group has a view as its value.
                  onValueChange={([next]) => preferences.setView(next as ModelPickerView)}
                >
                  {VIEWS.map((option) => (
                    <Toggle
                      key={option.view}
                      size="s"
                      value={option.view}
                      icon={option.icon}
                      label={option.label}
                      // Keep the caret in the search field.
                      onMouseDown={(event) => event.preventDefault()}
                    />
                  ))}
                </ToggleGroup>
              }
            />
            <CommandList
              aria-label={activeSection?.label ?? "Models"}
              className={cn(view === "grid" && "grid auto-rows-min grid-cols-3 gap-0.5")}
            >
              {rows.slice(0, shown).map((row, index) => {
                const slot = isPinnedSlots ? PINNED_SLOT_HOTKEYS[index] : undefined;
                return (
                  <ModelPickerItem
                    key={row.key}
                    row={row}
                    provider={providersById.get(row.model.providerId)}
                    view={view}
                    effort={getRowEffort(row)}
                    current={isCurrent(row)}
                    namesProvider={row.showProvider && hasSeveralProviders}
                    marksPin={activeSection?.kind !== "pinned"}
                    shortcut={slot ? formatForDisplay(slot) : undefined}
                    onOpenThinking={openThinking}
                  />
                );
              })}
            </CommandList>
            <CommandEmpty>
              {isSearching ? `No models match “${deferredSearch.trim()}”` : "No models here yet"}
            </CommandEmpty>
          </Command>
        </MenuContextTrigger>
        {contextRow ? (
          <ModelRowMenu
            row={contextRow}
            onTogglePin={() => actions.togglePinned(contextRow.model)}
            onHide={() => actions.hide(contextRow.model)}
            onForgetRecent={
              contextRow.isRecent
                ? () => actions.forgetRecent(contextRow.model, contextRow.effort ?? null)
                : undefined
            }
          />
        ) : null}
      </Menu>

      <ModelPickerFoldButton />
      <KeyHints className="ps-3 pe-3.5">
        <KeyHint keys={formatForDisplay(MODEL_PICKER_HOTKEYS.editRowEffort)}>Thinking</KeyHint>
        <KeyHint keys={formatForDisplay(MODEL_PICKER_HOTKEYS.togglePin)}>Pin</KeyHint>
        <KeyHint keys="⇥">Sections</KeyHint>
        <KeyHint keys="↵">Use</KeyHint>
      </KeyHints>

      <Menu controller={thinkingMenu}>
        <ThinkingMenuContent
          offered={thinkingRow?.model.reasoningEfforts ?? []}
          value={thinkingRow ? getRowEffort(thinkingRow) : null}
          onChoose={(effort) => {
            if (thinkingRow) choose(thinkingRow, effort);
          }}
          side="right"
          align="start"
          sideOffset={14}
          finalFocus="[data-picker-search]"
          className="min-w-48"
          aria-label={thinkingRow ? `Thinking for ${getModelName(thinkingRow.model)}` : undefined}
        />
      </Menu>
    </div>
  );
}

/** Highlights the model in use when the section has it, else the first row. */
function findPreferredRowKey(
  rows: readonly ModelPickerRow[],
  modelId: string | null,
  effort: ReasoningEffort | null,
) {
  const matches = rows.filter((row) => row.model.id === modelId);

  return (
    matches.find((row) => !row.isRecent || (row.effort ?? null) === effort)?.key ??
    rows[0]?.key ??
    null
  );
}

/** Enough rows for the highlighted one to be drawn, with a page after it. */
function countRowsToShow(rows: readonly ModelPickerRow[], key: string | null) {
  return (
    Math.max(
      0,
      rows.findIndex((row) => row.key === key),
    ) + PAGE_SIZE
  );
}

function ModelRowMenu({
  row,
  onTogglePin,
  onHide,
  onForgetRecent,
}: {
  row: ModelPickerRow;
  onTogglePin: () => void;
  onHide: () => void;
  onForgetRecent: (() => void) | undefined;
}) {
  const pinned = isModelPinned(row.model);

  return (
    <MenuContent>
      <MenuItem
        icon={pinned ? PinOffIcon : PinIcon}
        shortcut={MODEL_PICKER_HOTKEYS.togglePin.toLowerCase()}
        onClick={onTogglePin}
      >
        {pinned ? "Unpin" : "Pin"}
      </MenuItem>
      {onForgetRecent ? (
        <MenuItem icon={ViewOffIcon} onClick={onForgetRecent}>
          Remove from recent
        </MenuItem>
      ) : null}
      <MenuItem icon={ViewOffIcon} onClick={onHide}>
        Hide model
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        icon={Copy01Icon}
        onClick={() => void navigator.clipboard.writeText(row.model.providerModelId)}
      >
        Copy model ID
      </MenuItem>
    </MenuContent>
  );
}
