import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormatForDisplay, useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { DashboardSquare01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { getModelName } from "@shared/models/model-name";
import type { ProviderModelInfo } from "@shared/ipc";
import {
  getEffortForBarCount,
  formatReasoningEffort,
  type ReasoningEffort,
} from "@shared/models/reasoning";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@hanoki/ui/components/popover";
import { Button as HkButton } from "@hanoki/ui/components/button";
import { Menu, MenuTrigger } from "@hanoki/ui/components/menu";
import { SheetControls } from "@hanoki/ui/components/sheet";
import { useIsActiveChatPane } from "@/features/chat/chat-pane-context";
import { useChatId } from "@/features/chat/chat-context";
import { useModelPickerOpen } from "./model-picker-store";
import { listEnabledModelsQueryOptions, listRecentModelsQueryOptions } from "@/queries/models";
import { listProvidersQueryOptions } from "@/queries/providers";
import { cn } from "cn";

import { getPinnedModels, getRecentRows } from "./model-picker-data";
import { ModelPickerCommand } from "./model-picker-command";
import { EffortMenuItems } from "./effort-control";
import { EFFORT_LEVEL_HOTKEYS, MODEL_PICKER_HOTKEYS } from "./model-picker-hotkeys";
import { CURRENT_ITEM_CLASS, EffortBars, EffortLabel, ModelIcon } from "./model-picker-parts";
import { ModelLibraryDialog } from "./model-library-dialog";
import { ThinkingMenuContent } from "./thinking-menu";
import { useChatModelSelection, type ChatModelSelection } from "./use-chat-model-selection";

const COMPOSER_INPUT_SELECTOR = '[data-chat-composer-input="true"] [contenteditable="true"]';

/**
 * The composer's model and effort controls. The model button opens the picker
 * (Mod+/) and right-click on it a quick switcher; the effort button opens a
 * slider (Mod+Shift+E) and right-click on it lists every level. Mod+Alt+0–9
 * sets the effort by how many bars it lights.
 *
 * Nothing locks them: a pick made mid-reply or while editing a message applies
 * to the next request, including the one saving an edit as a new branch sends.
 */
export function ModelPicker({
  selection,
  pickerId,
}: {
  selection: ChatModelSelection;
  /** Tells this picker from the others on screen: the chat's id, or the new tab's. */
  pickerId: string;
}) {
  const formatForDisplay = useFormatForDisplay();
  const isActivePane = useIsActiveChatPane();
  // Open from the composer or from This chat's Model field; only the focused pane's picker opens.
  const isOpen = useModelPickerOpen((state) => state.openChatId === pickerId) && isActivePane;
  const setIsOpen = (open: boolean) =>
    useModelPickerOpen.getState().setOpenChatId(open ? pickerId : null);
  const [isLibraryOpen, setIsLibraryOpen] = React.useState(false);
  const [isThinkingOpen, setIsThinkingOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const returnFocusToEditorRef = React.useRef(false);
  // The editor typed in when a control opened: the composer or a message being edited.
  const focusedEditorRef = React.useRef<HTMLElement | null>(null);
  // The library takes focus as the picker closes; handing it back would steal it.
  const isHandingOffToLibraryRef = React.useRef(false);

  const { model, effort } = selection;
  const offered = model?.reasoningEfforts ?? [];

  const getComposerInput = () =>
    triggerRef.current
      ?.closest("[data-chat-composer-shell]")
      ?.querySelector<HTMLElement>(COMPOSER_INPUT_SELECTOR) ?? null;

  const rememberFocusedEditor = () => {
    const active = document.activeElement;
    focusedEditorRef.current =
      active instanceof HTMLElement && active.isContentEditable ? active : null;
  };

  const getEditorToRefocus = () =>
    focusedEditorRef.current?.isConnected ? focusedEditorRef.current : getComposerInput();

  const setOpen = (open: boolean) => {
    if (open) {
      // Typing resumes where it was if the picker was summoned from an editor.
      rememberFocusedEditor();
      returnFocusToEditorRef.current = focusedEditorRef.current !== null;
    }
    setIsOpen(open);
  };

  const openLibrary = () => {
    isHandingOffToLibraryRef.current = isOpen;
    setIsOpen(false);
    setIsLibraryOpen(true);
  };

  const getPickerFinalFocus = () => {
    if (isHandingOffToLibraryRef.current) {
      isHandingOffToLibraryRef.current = false;
      return null;
    }

    return returnFocusToEditorRef.current ? getEditorToRefocus() : triggerRef.current;
  };

  useHotkey(
    MODEL_PICKER_HOTKEYS.open,
    (event) => {
      event.preventDefault();
      setOpen(!isOpen);
    },
    {
      enabled: isActivePane,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
      meta: { name: "Switch model", description: "Open the model picker" },
    },
  );

  useHotkey(
    MODEL_PICKER_HOTKEYS.openEffort,
    (event) => {
      event.preventDefault();
      setIsThinkingOpen((open) => !open);
    },
    {
      enabled: isActivePane && offered.length > 0,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
      meta: { name: "Thinking", description: "Open the thinking levels" },
    },
  );

  useHotkeys(
    EFFORT_LEVEL_HOTKEYS.map((hotkey, count) => ({
      hotkey,
      callback: (event: KeyboardEvent) => {
        const next = getEffortForBarCount(count, offered);
        if (next === undefined) return;
        event.preventDefault();
        selection.setEffort(next);
      },
    })),
    {
      enabled: isActivePane && offered.length > 0,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
      requireReset: true,
      meta: { name: "Set effort", description: "Light that many effort bars" },
    },
  );

  return (
    <>
      <SheetControls>
        <ContextMenu>
          <ContextMenuTrigger render={<div className="flex min-w-0" />}>
            <Popover open={isOpen} onOpenChange={setOpen}>
              <PopoverTrigger
                render={
                  <HkButton
                    ref={triggerRef}
                    variant="ghost"
                    size="s"
                    word
                    aria-label="Model"
                    title={`Switch model (${formatForDisplay(MODEL_PICKER_HOTKEYS.open)})`}
                    className="max-w-64 min-w-0 shrink"
                  />
                }
              >
                {model ? (
                  <span className="truncate">{getModelName(model)}</span>
                ) : (
                  <span className="truncate">Select model</span>
                )}
              </PopoverTrigger>
              <PopoverContent
                frame
                initialFocus="[data-picker-search]"
                side="top"
                align="start"
                sideOffset={8}
                finalFocus={getPickerFinalFocus}
              >
                <ModelPickerCommand
                  selection={selection}
                  onDone={() => {
                    returnFocusToEditorRef.current = true;
                    setIsOpen(false);
                  }}
                  onOpenLibrary={openLibrary}
                />
              </PopoverContent>
            </Popover>
          </ContextMenuTrigger>
          <ModelQuickMenu selection={selection} onOpenLibrary={openLibrary} />
        </ContextMenu>
        {/* Model and level read as one word, “Sonnet 5.5 High”, but the level is its own button. */}
        {offered.length > 0 ? (
          <Menu open={isThinkingOpen} onOpenChange={setIsThinkingOpen}>
            <MenuTrigger
              render={
                <HkButton
                  variant="toggle"
                  size="s"
                  word
                  aria-label={`Thinking: ${formatReasoningEffort(effort)}`}
                  title={`Thinking (${formatForDisplay(MODEL_PICKER_HOTKEYS.openEffort)})`}
                />
              }
            >
              {formatReasoningEffort(effort)}
            </MenuTrigger>
            <ThinkingMenuContent
              offered={offered}
              value={effort}
              onChoose={(next) => {
                selection.setEffort(next);
                setIsThinkingOpen(false);
              }}
              side="top"
              align="start"
              className="min-w-48"
              aria-label="Thinking"
            />
          </Menu>
        ) : null}
      </SheetControls>

      <ModelLibraryDialog
        open={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        currentModelId={model?.id ?? null}
        finalFocus={() => getEditorToRefocus() ?? true}
        onUseModel={(nextModel) => selection.selectModel(nextModel)}
      />
    </>
  );
}

/** The picker for the chat around it. */
export function ChatModelPicker() {
  return <ModelPicker selection={useChatModelSelection()} pickerId={useChatId()} />;
}

/** Right-click on the model: switch without searching, or change the effort. */
function ModelQuickMenu({
  selection,
  onOpenLibrary,
}: {
  selection: ChatModelSelection;
  onOpenLibrary: () => void;
}) {
  const { data: models = [] } = useQuery(listEnabledModelsQueryOptions);
  const { data: recents = [] } = useQuery(listRecentModelsQueryOptions);
  const { data: providers = [] } = useQuery(listProvidersQueryOptions);
  const { model, effort } = selection;
  const offered = model?.reasoningEfforts ?? [];
  const pinned = React.useMemo(() => getPinnedModels(models), [models]);
  const recentRows = React.useMemo(() => getRecentRows(models, recents), [models, recents]);
  const providersById = React.useMemo(
    () => new Map(providers.map((provider) => [provider.id, provider])),
    [providers],
  );

  const renderModelItem = (
    key: string,
    candidate: ProviderModelInfo,
    candidateEffort: ReasoningEffort | null,
    isCurrent: boolean,
  ) => {
    const candidateOffered = candidate.reasoningEfforts ?? [];

    return (
      <ContextMenuItem
        key={key}
        className={cn("gap-2 pr-2", isCurrent && CURRENT_ITEM_CLASS)}
        onClick={() => selection.selectModel(candidate, candidateEffort)}
      >
        <ModelIcon model={candidate} provider={providersById.get(candidate.providerId)} />
        <span className="truncate">{getModelName(candidate)}</span>
        {candidateOffered.length > 0 && candidateEffort !== null ? (
          <ContextMenuShortcut className="flex items-center gap-1.5 tracking-normal">
            <EffortBars effort={candidateEffort} offered={candidateOffered} />
            <EffortLabel effort={candidateEffort} />
          </ContextMenuShortcut>
        ) : null}
      </ContextMenuItem>
    );
  };

  return (
    <ContextMenuContent side="top" align="start" className="w-72">
      {pinned.length > 0 ? (
        <ContextMenuGroup>
          <ContextMenuLabel>Pinned</ContextMenuLabel>
          {pinned.map((candidate) =>
            renderModelItem(
              `pinned:${candidate.id}`,
              candidate,
              selection.getEffortFor(candidate),
              candidate.id === model?.id,
            ),
          )}
        </ContextMenuGroup>
      ) : null}
      {recentRows.length > 0 ? (
        <>
          {pinned.length > 0 ? <ContextMenuSeparator /> : null}
          <ContextMenuGroup>
            <ContextMenuLabel>Recent</ContextMenuLabel>
            {recentRows.map((row) =>
              renderModelItem(
                row.key,
                row.model,
                row.effort ?? null,
                row.model.id === model?.id && (row.effort ?? null) === effort,
              ),
            )}
          </ContextMenuGroup>
        </>
      ) : null}
      {offered.length > 0 ? (
        <>
          {pinned.length > 0 || recentRows.length > 0 ? <ContextMenuSeparator /> : null}
          <ContextMenuGroup>
            <ContextMenuSub>
              <ContextMenuSubTrigger className="gap-2">
                <EffortBars effort={effort} offered={offered} />
                Effort
                <span className="ml-auto text-muted-foreground">
                  <EffortLabel effort={effort} />
                </span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-48">
                <EffortMenuItems
                  offered={offered}
                  value={effort}
                  onValueChange={selection.setEffort}
                />
              </ContextMenuSubContent>
            </ContextMenuSub>
          </ContextMenuGroup>
        </>
      ) : null}
      <ContextMenuSeparator />
      <ContextMenuGroup>
        <ContextMenuItem onClick={onOpenLibrary}>
          <HugeiconsIcon icon={DashboardSquare01Icon} />
          All models
        </ContextMenuItem>
      </ContextMenuGroup>
    </ContextMenuContent>
  );
}
