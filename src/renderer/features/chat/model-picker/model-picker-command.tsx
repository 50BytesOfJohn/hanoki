import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { matchesKeyboardEvent, useFormatForDisplay } from "@tanstack/react-hotkeys";
import {
  ArrowRight01Icon,
  Clock01Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  GridViewIcon,
  LibraryIcon,
  ListViewIcon,
  Menu01Icon,
  PinIcon,
  PinOffIcon,
  SidebarLeftIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import {
  formatReasoningEffort,
  getEffortBarLevels,
  type ReasoningEffort,
} from "@shared/models/reasoning";

import { Button } from "@hanoki/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  KeyHint,
  KeyHints,
} from "@hanoki/ui/components/command";
import { Icon } from "@hanoki/ui/components/icon";
import { Island } from "@hanoki/ui/components/island";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
} from "@hanoki/ui/components/menu";
import { Row, RowEnd, RowIcon, RowLabel } from "@hanoki/ui/components/row";
import { Spacer } from "@hanoki/ui/components/stack";
import { Toggle } from "@hanoki/ui/components/toggle";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { getProviderIconById } from "@/lib/provider-icons";
import { listEnabledModelsQueryOptions, listRecentModelsQueryOptions } from "@/queries/models";
import { listProvidersQueryOptions } from "@/queries/providers";
import { cn } from "cn";

import {
  buildModelPickerSections,
  createModelSearchIndex,
  getModelLabel,
  getSectionSearchRows,
  isModelPinned,
  resolveModelPickerSection,
  searchModelPickerRows,
  type ModelPickerRow,
  type ModelPickerSection,
} from "./model-picker-data";
import { MODEL_PICKER_HOTKEYS, PINNED_SLOT_HOTKEYS } from "./model-picker-hotkeys";
import { ModelIcon } from "./model-picker-parts";
import { useModelPickerPreferences, type ModelPickerView } from "./model-picker-store";
import { useModelActions } from "./use-model-actions";
import type { ChatModelSelection } from "./use-chat-model-selection";

const EMPTY_RECENTS: never[] = [];

/** Rows rendered for a search; the sections still count every match. */
const MAX_SEARCH_ROWS = 200;

const VIEWS: { view: ModelPickerView; label: string; icon: typeof Menu01Icon }[] = [
  { view: "list", label: "List", icon: Menu01Icon },
  { view: "details", label: "Details", icon: ListViewIcon },
  { view: "grid", label: "Grid", icon: GridViewIcon },
];

const SECTION_ICONS = { all: DashboardSquare01Icon, pinned: PinIcon, recent: Clock01Icon };

interface ModelPickerCommandProps {
  selection: ChatModelSelection;
  onDone: () => void;
  onOpenLibrary: () => void;
}

/**
 * The model picker (DECISIONS.md, Model picker and thinking): sections on the frame, the list as
 * the page with its search as the first row, the shortcuts under it. The seal marks the model in
 * use; a row's thinking word (or ⌘E) opens every level beside the picker.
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
  const [thinking, setThinking] = React.useState<{
    row: ModelPickerRow;
    anchor: HTMLElement;
  } | null>(null);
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
  const counts = React.useMemo(
    () =>
      new Map(
        sections.map((section) => [
          section.id,
          isSearching ? getSectionSearchRows(section, ranked).length : section.rows.length,
        ]),
      ),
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
          ? getSectionSearchRows(activeSection, ranked).slice(0, MAX_SEARCH_ROWS)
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
    setHighlightedKey(findPreferredRowKey(sectionRows, currentModelId, selection.effort));
  };

  const openThinking = (row: ModelPickerRow) => {
    const anchor = rootRef.current?.querySelector<HTMLElement>(
      `[data-thinking="${CSS.escape(row.key)}"]`,
    );
    if (anchor) setThinking({ row, anchor });
  };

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

  const renderRow = (row: ModelPickerRow, index: number) => {
    const provider = providersById.get(row.model.providerId);
    const providerName =
      row.showProvider && hasSeveralProviders && provider ? provider.displayName : null;
    const thinkingWord = (
      <ThinkingWord row={row} effort={getRowEffort(row)} onOpen={() => openThinking(row)} />
    );
    const end = isPinnedSlots ? (
      index < PINNED_SLOT_HOTKEYS.length ? (
        <span className="w-6 text-end text-hk-label text-hk-muted">
          {formatForDisplay(PINNED_SLOT_HOTKEYS[index])}
        </span>
      ) : null
    ) : isModelPinned(row.model) && activeSection?.kind !== "pinned" ? (
      <Icon icon={PinIcon} size={14} className="text-hk-accent" label="Pinned" />
    ) : (
      <span className="w-3.5" />
    );

    if (view === "grid") {
      return (
        <CommandItem
          key={row.key}
          value={row.key}
          size="tile"
          current={isCurrent(row)}
          data-row-key={row.key}
        >
          <span className="mb-1.5 flex h-4.5 items-center justify-between">
            <ModelIcon model={row.model} provider={provider} />
            {end}
          </span>
          <span className="truncate">{getModelLabel(row.model)}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-hk-label text-hk-muted">
            <span className="truncate">
              {providerName ?? formatContext(row.model.contextLength)}
            </span>
            {thinkingWord}
          </span>
        </CommandItem>
      );
    }

    const details = view === "details" ? formatContext(row.model.contextLength) : null;
    return (
      <CommandItem
        key={row.key}
        value={row.key}
        size={view === "details" ? "l" : "m"}
        current={isCurrent(row)}
        data-row-key={row.key}
      >
        <ModelIcon model={row.model} provider={provider} />
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-baseline gap-2.5">
            <span className="truncate">{getModelLabel(row.model)}</span>
            {providerName ? (
              <span className="truncate text-hk-label text-hk-muted">{providerName}</span>
            ) : null}
          </span>
          {details ? <span className="truncate text-hk-label text-hk-muted">{details}</span> : null}
        </span>
        <Spacer />
        {thinkingWord}
        {end}
      </CommandItem>
    );
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "grid h-113 w-190 max-w-full gap-x-1.5",
        isFolded
          ? "grid-cols-[34px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_38px]"
          : "grid-cols-[172px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_38px]",
      )}
    >
      <nav
        aria-label="Sections"
        className={cn("flex min-h-0 flex-col pb-1.5", isFolded && "row-span-2")}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
          {[
            sections.filter((section) => section.kind !== "provider"),
            sections.filter((section) => section.kind === "provider"),
          ].map((group, groupIndex) =>
            group.length === 0 ? null : (
              <div key={groupIndex} className="flex flex-col gap-px">
                {group.map((section) => (
                  <SectionRow
                    key={section.id}
                    section={section}
                    count={counts.get(section.id) ?? 0}
                    isActive={section.id === activeSection?.id}
                    isDimmed={isSearching && counts.get(section.id) === 0}
                    isFolded={isFolded}
                    onShow={() => showSection(section)}
                  />
                ))}
              </div>
            ),
          )}
        </div>
        {isFolded ? (
          <div className="flex flex-col items-center gap-0.5 pt-1.5">
            <FoldToggle />
            <Button icon={LibraryIcon} label="Manage models" onClick={onOpenLibrary} />
          </div>
        ) : null}
      </nav>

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
            }}
            value={highlightedKey}
            onValueChange={setHighlightedKey}
            onAction={(key) => {
              const row = rowsByKey.get(key);
              if (row) choose(row);
            }}
            onKeyDown={handleKeyDown}
            className="h-full"
          >
            <CommandInput
              data-picker-search
              aria-label="Search models"
              placeholder="Search models"
              end={
                <Island orientation="horizontal">
                  {VIEWS.map((option) => (
                    <Toggle
                      key={option.view}
                      icon={option.icon}
                      label={option.label}
                      pressed={view === option.view}
                      onPressedChange={() => preferences.setView(option.view)}
                      // Keep the caret in the search field.
                      onMouseDown={(event) => event.preventDefault()}
                    />
                  ))}
                </Island>
              }
            />
            <CommandList
              aria-label={activeSection?.label ?? "Models"}
              className={cn(view === "grid" && "grid auto-rows-min grid-cols-3 gap-0.5")}
            >
              {rows.map(renderRow)}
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

      {isFolded ? null : (
        <div className="flex items-center gap-0.5">
          <FoldToggle />
          <Button variant="ghost" size="s" icon={LibraryIcon} onClick={onOpenLibrary}>
            Manage models
          </Button>
        </div>
      )}
      <KeyHints className="ps-3 pe-3.5">
        <KeyHint keys="↑↓">Choose</KeyHint>
        <KeyHint keys={formatForDisplay(MODEL_PICKER_HOTKEYS.editRowEffort)}>Thinking</KeyHint>
        <KeyHint keys={formatForDisplay(MODEL_PICKER_HOTKEYS.togglePin)}>Pin</KeyHint>
        <KeyHint keys="⇥">Sections</KeyHint>
        <KeyHint keys="↵">Use</KeyHint>
      </KeyHints>

      <ThinkingMenu
        thinking={thinking}
        effort={thinking ? getRowEffort(thinking.row) : null}
        onClose={() => setThinking(null)}
        onChoose={(effort) => {
          if (thinking) choose(thinking.row, effort);
        }}
        finalFocus={() => rootRef.current?.querySelector<HTMLElement>("[data-picker-search]")}
      />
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

function formatContext(tokens: number | null | undefined) {
  if (!tokens) return null;
  const size =
    tokens >= 1_000_000
      ? `${Number((tokens / 1_000_000).toFixed(1))}M`
      : `${Math.round(tokens / 1000)}K`;
  return `${size} context`;
}

function FoldToggle() {
  const isFolded = useModelPickerPreferences((state) => state.isFolded);
  const setIsFolded = useModelPickerPreferences((state) => state.setIsFolded);
  return (
    <Toggle
      icon={SidebarLeftIcon}
      label={isFolded ? "Show names" : "Logos only"}
      pressed={isFolded}
      onPressedChange={setIsFolded}
    />
  );
}

function SectionRow({
  section,
  count,
  isActive,
  isDimmed,
  isFolded,
  onShow,
}: {
  section: ModelPickerSection;
  count: number;
  isActive: boolean;
  isDimmed: boolean;
  isFolded: boolean;
  onShow: () => void;
}) {
  return (
    <Row
      render={
        <button
          type="button"
          aria-pressed={isActive}
          title={isFolded ? section.label : undefined}
          // Keep the caret in the search field.
          onMouseDown={(event) => event.preventDefault()}
          onClick={onShow}
        />
      }
      selected={isActive}
      className={cn("mx-0 h-7 w-full", isDimmed && "opacity-45")}
    >
      <RowIcon>
        <SectionIcon section={section} />
      </RowIcon>
      {isFolded ? null : (
        <>
          <RowLabel>{section.label}</RowLabel>
          <RowEnd>{count}</RowEnd>
        </>
      )}
    </Row>
  );
}

function SectionIcon({ section }: { section: ModelPickerSection }) {
  if (section.kind !== "provider") {
    return <Icon icon={SECTION_ICONS[section.kind]} size={15} />;
  }
  if (!section.provider) return null;
  const ProviderIcon = getProviderIconById(section.provider.catalogId);
  return <ProviderIcon className="size-4" />;
}

/** The level at a row's end: a word that opens every level beside the picker. */
function ThinkingWord({
  row,
  effort,
  onOpen,
}: {
  row: ModelPickerRow;
  effort: ReasoningEffort | null;
  onOpen: () => void;
}) {
  if ((row.model.reasoningEfforts?.length ?? 0) === 0) return null;

  return (
    <Button
      variant="ghost"
      size="s"
      iconEnd={ArrowRight01Icon}
      data-thinking={row.key}
      aria-haspopup="menu"
      aria-label={`Thinking: ${formatReasoningEffort(effort)}`}
      tabIndex={-1}
      className={cn("-my-1 shrink-0", effort === null && "text-hk-muted")}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onOpen();
      }}
    >
      {formatReasoningEffort(effort)}
    </Button>
  );
}

/** Every level for one model, as words with their digit; choosing one uses the model with it. */
function ThinkingMenu({
  thinking,
  effort,
  onClose,
  onChoose,
  finalFocus,
}: {
  thinking: { row: ModelPickerRow; anchor: HTMLElement } | null;
  effort: ReasoningEffort | null;
  onClose: () => void;
  onChoose: (effort: ReasoningEffort | null) => void;
  finalFocus: () => HTMLElement | null | undefined;
}) {
  const offered = thinking?.row.model.reasoningEfforts ?? [];
  const levels: (ReasoningEffort | null)[] = [null, ...offered];
  const steps = getEffortBarLevels(offered);
  const digitOf = (level: ReasoningEffort | null) =>
    level === null ? "⌫" : level === "none" ? "0" : String(steps.indexOf(level) + 1);

  return (
    <Menu
      open={thinking !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <MenuContent
        anchor={thinking?.anchor ?? null}
        side="right"
        align="start"
        sideOffset={14}
        finalFocus={finalFocus}
        className="min-w-48"
        aria-label={thinking ? `Thinking for ${getModelLabel(thinking.row.model)}` : undefined}
        onKeyDown={(event) => {
          const key = event.key === "Backspace" ? "⌫" : event.key;
          const level = levels.find((candidate) => digitOf(candidate) === key);
          if (level === undefined) return;
          event.preventDefault();
          onChoose(level);
        }}
      >
        <MenuRadioGroup
          value={effort ?? "default"}
          onValueChange={(value) =>
            onChoose(value === "default" ? null : (value as ReasoningEffort))
          }
        >
          {levels.map((level) => (
            <MenuRadioItem
              key={level ?? "default"}
              value={level ?? "default"}
              shortcut={digitOf(level)}
            >
              {formatReasoningEffort(level)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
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
