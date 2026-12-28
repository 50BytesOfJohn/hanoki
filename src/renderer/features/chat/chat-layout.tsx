import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import type { IconSvgElement } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Cancel01Icon,
  PencilEdit01Icon,
  SourceCodeIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";

import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hanoki/ui/components/menu";
import { Page, PageHeader } from "@hanoki/ui/components/panel";
import { Toggle, ToggleGroup } from "@hanoki/ui/components/toggle";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { toastManager } from "@/components/ui/toast";
import { markdownApi } from "@/api/markdown";
import { chatTreeApi } from "@/api/chat-tree";
import { queryKeys } from "@/queries/keys";
import { useRenameChatTreeItem } from "@/mutations/chat-tree";
import { ChatSidebarTree } from "@/features/chat/chat-sidebar-tree";
import { ChatScrollActionsProvider } from "@/features/chat/chat-scroll-actions-context";
import { AppShell } from "@/features/shell/app-shell";
import { ChatViewHotkeys } from "@/features/chat/chat-view-hotkeys";
import { getItemQueryOptions } from "@/queries/items";
import {
  isMarkdownMode,
  MARKDOWN_MODES,
  MARKDOWN_MODE_IDS,
  MarkdownPaneProvider,
  useMarkdownPane,
  type MarkdownMode,
} from "@/features/markdown/markdown-pane-context";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { useIsWorkspaceHydrated, useWorkspaceStore } from "@/features/workspace/store";
import { cn } from "cn";
import { selectAiServerPort, useSystemStore } from "@/stores/system-store";
import {
  isItemType,
  type ChatTreeFolderNode,
  type ItemInfo,
  type ItemLayoutNode,
  type ItemPaneState,
  type ItemType,
  type TabStateItem,
} from "@shared/ipc";
import {
  findPaneByItemId,
  getPanes,
  HOME_NEW_TAB_ID,
  type PaneDropPosition,
} from "@/features/workspace/store/layout-tree";
import { CHAT_DRAG_FORMAT, DraggedTab } from "./chat-tabs";
import {
  layoutCollision,
  placeDragged,
  type LayoutDragData,
  type LayoutDropData,
} from "./tab-drag";
import { PaneDropOverlay, type PaneDropIntent } from "./chat-pane-drop-overlay";
import { NewTabPage } from "../new-tab/new-tab-page";
import { ChatPaneProvider } from "./chat-pane-context";
import { ActiveChatView } from "./chat-page";
import { isReplaceableItemTitle } from "@shared/markdown/title-source";
import { generateSumiItemTitle } from "../items/sumi-item-title-generation";
import "@/stores/preview-tab-retention";

// Split heavy pane views (xterm, xyflow/dagre, Tiptap StarterKit, secondary chat views)
// out of the initial `/chat` layout chunk so app startup only parses what it renders.
const TerminalPane = React.lazy(() =>
  import("@/features/terminal/terminal-pane").then((mod) => ({ default: mod.TerminalPane })),
);
const MarkdownPane = React.lazy(() =>
  import("@/features/markdown/markdown-pane").then((mod) => ({ default: mod.MarkdownPane })),
);
const WorkflowEditorPane = React.lazy(() =>
  import("@/features/workflow/workflow-editor").then((mod) => ({
    default: mod.WorkflowEditorPane,
  })),
);

export type NativeChatDrag =
  | { kind: "unsupported" }
  | { kind: "item"; itemId: string; itemType: ItemType };

// Reads the sidebar's drag payload at `dragstart`, while the DataTransfer is still readable.
// A folder-only drag carries the format with an empty chat list — panes can't host folders, so
// it gets a "not here" overlay instead of drop zones.
function readChatDrag(event: DragEvent): NativeChatDrag | null {
  const data = event.dataTransfer;
  if (!data?.types.includes(CHAT_DRAG_FORMAT)) return null;
  let draggedItems: Array<{ id: string; type: ItemType }> = [];
  try {
    const parsed = JSON.parse(data.getData(CHAT_DRAG_FORMAT) || "[]") as unknown[];
    draggedItems = parsed.flatMap((entry) => {
      if (typeof entry === "string") return [{ id: entry, type: "chat" as const }];
      if (!entry || typeof entry !== "object") return [];
      const item = entry as Record<string, unknown>;
      return typeof item.id === "string" && isItemType(item.type)
        ? [{ id: item.id, type: item.type }]
        : [];
    });
  } catch {
    draggedItems = [];
  }
  const item = draggedItems[0];
  return item ? { kind: "item", itemId: item.id, itemType: item.type } : { kind: "unsupported" };
}

const OVERLAY_MODIFIERS = [placeDragged];

export function ChatLayout() {
  return <ChatLayoutFrame />;
}

function ChatLayoutFrame() {
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const isHydrated = useIsWorkspaceHydrated();
  // Defer mounting inactive persisted tabs until the user visits them; once visited,
  // they stay mounted so switching back is instant.
  const [visitedTabIds, setVisitedTabIds] = React.useState<ReadonlySet<string>>(() =>
    activeTabId ? new Set([activeTabId]) : new Set(),
  );
  const [drag, setDrag] = React.useState<LayoutDragData | null>(null);
  const [nativeDrag, setNativeDrag] = React.useState<NativeChatDrag | null>(null);

  React.useEffect(() => {
    setVisitedTabIds((previous) => {
      const openIds = new Set(tabs.map((tab) => tab.id));
      let changed = false;

      if (activeTabId && openIds.has(activeTabId) && !previous.has(activeTabId)) {
        changed = true;
      }
      if (!changed) {
        for (const id of previous) {
          if (!openIds.has(id)) {
            changed = true;
            break;
          }
        }
      }
      if (!changed) return previous;

      const next = new Set<string>();
      for (const id of previous) {
        if (openIds.has(id)) next.add(id);
      }
      if (activeTabId && openIds.has(activeTabId)) {
        next.add(activeTabId);
      }
      return next;
    });
  }, [activeTabId, tabs]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  // Sidebar chats use native HTML5 drag, which dnd-kit does not participate in.
  // `dragstart` must be observed while bubbling — the source sets the chat payload in
  // its own handler, so a capture listener would still see an empty dataTransfer.
  // `dragend`/`drop` reset in capture, since the drop handler stops propagation and the
  // drag source can re-render before its bubbling `dragend` is delivered.
  React.useEffect(() => {
    const onStart = (event: DragEvent) => setNativeDrag(readChatDrag(event));
    const onStop = () => setNativeDrag(null);
    window.addEventListener("dragstart", onStart);
    window.addEventListener("dragend", onStop, true);
    window.addEventListener("drop", onStop, true);
    return () => {
      window.removeEventListener("dragstart", onStart);
      window.removeEventListener("dragend", onStop, true);
      window.removeEventListener("drop", onStop, true);
    };
  }, []);

  const finishDrag = (event: DragEndEvent) => {
    const source = event.active.data.current as LayoutDragData;
    const target = event.over?.data.current as LayoutDropData | undefined;
    setDrag(null);
    if (!activeTabId || !target) return;
    const store = useWorkspaceStore.getState();

    if (source.type === "tab") {
      if (target.type === "tab") {
        const toIndex = store.tabs.findIndex((tab) => tab.id === target.tabId);
        if (toIndex !== -1) store.moveTab(source.tabId, toIndex);
      } else if (target.type === "zone" && target.position !== "center") {
        store.mergeTab(source.tabId, activeTabId, target.paneId, target.position);
      }
      return;
    }
    if (target.type === "strip") store.detachPane(activeTabId, source.paneId);
    if (target.type === "zone" && target.paneId !== source.paneId) {
      store.movePane(activeTabId, source.paneId, target.paneId, target.position);
    }
  };
  const draggedTab =
    drag?.type === "tab" ? tabs.find((candidate) => candidate.id === drag.tabId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={layoutCollision}
      onDragStart={(event) => setDrag(event.active.data.current as LayoutDragData)}
      onDragCancel={() => setDrag(null)}
      onDragEnd={finishDrag}
    >
      <AppShell leftSidebar={<ChatSidebarTree />}>
        <ChatViewHotkeys />
        {tabs.length > 0 ? (
          <div className="relative h-full min-h-0 w-full min-w-0">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              if (!isActive && !visitedTabIds.has(tab.id)) {
                return null;
              }
              return (
                <TabPanel
                  key={tab.id}
                  tab={tab}
                  isActive={isActive}
                  drag={isActive ? drag : null}
                  nativeDrag={isActive ? nativeDrag : null}
                />
              );
            })}
          </div>
        ) : isHydrated ? (
          <HomePage drag={nativeDrag} />
        ) : null}
      </AppShell>
      <DragOverlay dropAnimation={null} modifiers={OVERLAY_MODIFIERS}>
        {draggedTab ? (
          <DraggedTab tab={draggedTab} />
        ) : drag?.type === "pane" ? (
          <div className="flex w-fit cursor-grabbing items-center gap-2 whitespace-nowrap rounded-lg bg-surface-secondary/90 px-2.5 py-1.5 text-[11px] font-medium shadow-2xl ring-1 ring-border backdrop-blur-md">
            <span className="grid h-3.5 w-4.5 grid-cols-2 gap-[2px]">
              <span className="rounded-[1.5px] bg-focus" />
              <span className="rounded-[1.5px] bg-foreground/20" />
            </span>
            Moving pane
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

// With no tabs open: the new tab page, without a tab. Items dragged from the sidebar open here.
function HomePage({ drag }: { drag: NativeChatDrag | null }) {
  const openTab = useWorkspaceStore((state) => state.openTab);
  const isArmed = drag?.kind === "item";

  return (
    <Page>
      <NewTabPage newTabId={HOME_NEW_TAB_ID} />
      {/* Stays mounted: the drag is over by the time the drop reaches it. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 z-30 grid place-items-center rounded-hk-page bg-hk-active text-hk-ui text-hk-ink",
          !isArmed && "pointer-events-none opacity-0",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={(event) => {
          event.preventDefault();
          const item = readChatDrag(event.nativeEvent);
          if (item?.kind === "item") openTab({ type: item.itemType, itemId: item.itemId });
        }}
      >
        Drop to open
      </div>
    </Page>
  );
}

// Every open tab stays mounted, so without the memo each switch re-renders all of their chats.
const TabPanel = React.memo(function TabPanel({
  tab,
  isActive,
  drag,
  nativeDrag,
}: {
  tab: TabStateItem;
  isActive: boolean;
  drag: LayoutDragData | null;
  nativeDrag: NativeChatDrag | null;
}) {
  return (
    <div
      aria-hidden={!isActive}
      className={cn("h-full min-h-0 w-full min-w-0", !isActive && "hidden")}
    >
      <PaneTree tab={tab} node={tab.layout} drag={drag} nativeDrag={nativeDrag} />
    </div>
  );
});

function PaneTree({
  tab,
  node,
  drag,
  nativeDrag,
}: {
  tab: TabStateItem;
  node: ItemLayoutNode;
  drag: LayoutDragData | null;
  nativeDrag: NativeChatDrag | null;
}) {
  const resizeSplit = useWorkspaceStore((state) => state.resizeSplit);
  if (node.type === "pane") {
    return <ItemPane tab={tab} pane={node} drag={drag} nativeDrag={nativeDrag} />;
  }

  const defaultLayout = Object.fromEntries(
    node.children.map((child, index) => [
      child.id,
      node.sizes[index] ?? 100 / node.children.length,
    ]),
  );
  return (
    <ResizablePanelGroup
      id={node.id}
      orientation={node.orientation}
      defaultLayout={defaultLayout}
      resizeTargetMinimumSize={{ fine: 10, coarse: 20 }}
      onLayoutChanged={(layout, meta) => {
        if (meta.isUserInteraction) resizeSplit(tab.id, node.id, layout);
      }}
      className="min-h-0 min-w-0"
    >
      {node.children.map((child, index) => (
        <React.Fragment key={child.id}>
          {index > 0 ? (
            <ResizableHandle className="group/resize w-1.5! shrink-0 cursor-col-resize bg-transparent after:w-3 before:absolute before:inset-y-1.5 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-separator before:transition-colors hover:before:bg-focus active:before:bg-focus aria-[orientation=horizontal]:h-1.5! aria-[orientation=horizontal]:cursor-row-resize aria-[orientation=horizontal]:after:h-3 aria-[orientation=horizontal]:before:inset-x-1.5 aria-[orientation=horizontal]:before:inset-y-auto aria-[orientation=horizontal]:before:top-1/2 aria-[orientation=horizontal]:before:h-px aria-[orientation=horizontal]:before:w-auto aria-[orientation=horizontal]:before:-translate-y-1/2 aria-[orientation=horizontal]:before:translate-x-0" />
          ) : null}
          <ResizablePanel id={child.id} defaultSize={`${node.sizes[index] ?? 50}%`} minSize="280px">
            <PaneTree tab={tab} node={child} drag={drag} nativeDrag={nativeDrag} />
          </ResizablePanel>
        </React.Fragment>
      ))}
    </ResizablePanelGroup>
  );
}

function ItemPane({
  tab,
  pane,
  drag,
  nativeDrag,
}: {
  tab: TabStateItem;
  pane: ItemPaneState;
  drag: LayoutDragData | null;
  nativeDrag: NativeChatDrag | null;
}) {
  const focusPane = useWorkspaceStore((state) => state.focusPane);
  const splitPane = useWorkspaceStore((state) => state.splitPane);
  const openItemInFocusedPane = useWorkspaceStore((state) => state.openItemInFocusedPane);
  const isFocused = tab.focusedPaneId === pane.id;
  const dropIntent = React.useMemo<PaneDropIntent | null>(() => {
    // A pane is never its own drop target.
    if (drag?.type === "pane") return drag.paneId === pane.id ? null : "pane";
    // Nor is a tab dropped into itself.
    if (drag?.type === "tab") return drag.tabId === tab.id ? null : "tab";
    if (!nativeDrag) return null;
    if (nativeDrag.kind === "unsupported") return "unsupported";
    // A tab can't hold the same chat twice — `splitPane` would just refocus the existing pane,
    // so point at that pane instead of promising a split.
    const existing = findPaneByItemId(tab.layout, nativeDrag.itemId);
    if (!existing) return "chat";
    return existing.id === pane.id ? "already-here" : "already-open";
  }, [drag, nativeDrag, pane.id, tab.id, tab.layout]);
  const paneContextValue = React.useMemo(
    () => ({ tabId: tab.id, paneId: pane.id, chatId: pane.itemId }),
    [pane.itemId, pane.id, tab.id],
  );

  const handleChatDrop = React.useCallback(
    (event: React.DragEvent, position: PaneDropPosition) => {
      event.preventDefault();
      event.stopPropagation();
      let draggedItems: Array<{ id: string; type: ItemType }> = [];
      try {
        const parsed = JSON.parse(event.dataTransfer.getData(CHAT_DRAG_FORMAT)) as unknown[];
        draggedItems = parsed.flatMap((entry) => {
          if (typeof entry === "string") return [{ id: entry, type: "chat" as const }];
          if (!entry || typeof entry !== "object") return [];
          const item = entry as Record<string, unknown>;
          return typeof item.id === "string" && isItemType(item.type)
            ? [{ id: item.id, type: item.type }]
            : [];
        });
      } catch {
        return;
      }
      const item = draggedItems[0];
      if (!item) return;
      focusPane(tab.id, pane.id);
      if (position === "center") openItemInFocusedPane(item.id, item.type);
      else splitPane(tab.id, pane.id, item.id, item.type, position);
    },
    [focusPane, openItemInFocusedPane, pane.id, splitPane, tab.id],
  );

  const panel = (
    <ChatScrollActionsProvider>
      <Page
        data-pane-id={pane.id}
        data-focused={isFocused || undefined}
        className={drag?.type === "pane" && drag.paneId === pane.id ? "opacity-50" : undefined}
        onPointerDownCapture={() => focusPane(tab.id, pane.id)}
        onFocusCapture={() => {
          // A late autofocus from a tab just left must not pull the user back to it.
          if (useWorkspaceStore.getState().activeTabId === tab.id) focusPane(tab.id, pane.id);
        }}
      >
        <ItemPanelHeader
          pane={pane}
          isFocused={isFocused}
          onClose={
            getPanes(tab.layout).length > 1
              ? () => useWorkspaceStore.getState().closePane(tab.id, pane.id)
              : undefined
          }
        />
        <PaneContent tabId={tab.id} pane={pane} />
        <PaneDropOverlay
          paneId={pane.id}
          intent={dropIntent}
          isFocused={isFocused}
          onDropChat={handleChatDrop}
        />
      </Page>
    </ChatScrollActionsProvider>
  );
  return pane.itemType === "chat" || pane.itemType === "new" ? (
    <ChatPaneProvider value={paneContextValue}>{panel}</ChatPaneProvider>
  ) : pane.itemType === "markdown" ? (
    <MarkdownPaneProvider key={pane.itemId}>{panel}</MarkdownPaneProvider>
  ) : (
    panel
  );
}

const PANE_FALLBACK = <div className="flex-1" />;

function PaneContent({ tabId, pane }: { tabId: string; pane: ItemPaneState }) {
  if (pane.itemType === "new") {
    return <NewTabPage key={pane.itemId} newTabId={pane.itemId} folderId={pane.folderId} />;
  }
  if (pane.itemType === "terminal") {
    return (
      <React.Suspense fallback={PANE_FALLBACK}>
        <TerminalPane itemId={pane.itemId} />
      </React.Suspense>
    );
  }
  if (pane.itemType === "markdown") {
    return (
      <React.Suspense fallback={PANE_FALLBACK}>
        <MarkdownPane itemId={pane.itemId} paneId={pane.id} />
      </React.Suspense>
    );
  }
  if (pane.itemType === "workflow") {
    return (
      <React.Suspense fallback={PANE_FALLBACK}>
        <WorkflowEditorPane workflowId={pane.itemId} tabId={tabId} paneId={pane.id} />
      </React.Suspense>
    );
  }
  return <ActiveChatView chatId={pane.itemId} />;
}

const MARKDOWN_MODE_ICONS: Record<MarkdownMode, IconSvgElement> = {
  preview: ViewIcon,
  "rich-text": PencilEdit01Icon,
  source: SourceCodeIcon,
};

// The page's head (DECISIONS.md, Chat window): the folder path, the title and its menu. Views,
// settings and the map live in the rails and This chat, not here. Close shows only for a split.
function ItemPanelHeader({
  pane,
  isFocused,
  onClose,
}: {
  pane: ItemPaneState;
  isFocused: boolean;
  onClose?: () => void;
}) {
  // Here and not in ItemPane: it re-renders on every step of any drag, and the page shouldn't.
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `pane:${pane.id}`,
    data: {
      type: "pane",
      paneId: pane.id,
      canDetach: onClose !== undefined,
    } satisfies LayoutDragData,
  });
  const isNewTab = pane.itemType === "new";
  const { data: item } = useQuery(getItemQueryOptions(isNewTab ? null : pane.itemId));
  const [renamingItemId, setRenamingItemId] = React.useState<string | null>(null);
  const renaming = renamingItemId === pane.itemId;

  return (
    <PageHeader
      overlay={pane.itemType === "chat" || isNewTab}
      actions={
        <>
          {pane.itemType === "markdown" ? <MarkdownHeaderActions /> : null}
          {onClose ? (
            <Button size="s" icon={Cancel01Icon} label="Close pane" onClick={onClose} />
          ) : null}
        </>
      }
    >
      <div
        ref={renaming ? undefined : setNodeRef}
        data-window-no-drag
        aria-label={
          renaming ? undefined : `Move ${item?.title ?? (isNewTab ? "new tab" : "item")} pane`
        }
        className={cn("flex min-w-0 flex-1 items-center", !isFocused && "opacity-60")}
        {...(renaming ? {} : { ...attributes, ...listeners })}
        tabIndex={-1}
      >
        {item ? <ItemPath item={item} /> : null}
        {renaming && item && item.type !== "terminal" ? (
          <ItemTitleRenameInput item={item} onDone={() => setRenamingItemId(null)} />
        ) : item ? (
          <ItemTitleMenu item={item} onRename={() => setRenamingItemId(pane.itemId)} />
        ) : null}
        {isFocused ? <span className="sr-only">Focused pane</span> : null}
      </div>
    </PageHeader>
  );
}

// Folders above the item. Deep paths keep the first and last folder; the middle becomes “…”,
// which names the whole path on hover and lists the folders on click.
function ItemPath({ item }: { item: ItemInfo }) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: folders = [] } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId ?? ""),
    queryFn: () => chatTreeApi.getTree(workspaceId ?? ""),
    enabled: workspaceId !== null,
    select: (snapshot) => findFolderPath(snapshot.rootFolders, item.id) ?? [],
  });
  if (folders.length === 0) return null;

  const hidden = folders.length > 2 ? folders.slice(1, -1) : [];
  const shown = folders.length > 2 ? [folders[0], null, folders.at(-1)] : folders;
  return (
    <span className="flex min-w-0 shrink items-center gap-1 ps-1.5 text-hk-muted">
      {shown.map((folder, index) => (
        <React.Fragment key={folder?.id ?? "more"}>
          {folder ? (
            <span className="min-w-0 truncate px-1">{folder.name}</span>
          ) : (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="s"
                    label={hidden.map((entry) => entry.name).join(" / ")}
                    square
                  />
                }
              >
                …
              </MenuTrigger>
              <MenuContent align="start">
                {hidden.map((entry) => (
                  <MenuItem key={entry.id} disabled>
                    {entry.name}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          )}
          {index < shown.length - 1 ? <PathSlash /> : null}
        </React.Fragment>
      ))}
      <PathSlash />
    </span>
  );
}

function PathSlash() {
  return (
    <span aria-hidden className="shrink-0">
      /
    </span>
  );
}

function findFolderPath(
  folders: ChatTreeFolderNode[],
  itemId: string,
): ChatTreeFolderNode[] | null {
  for (const folder of folders) {
    if (folder.items.some((entry) => entry.id === itemId)) return [folder];
    const below = findFolderPath(folder.folders, itemId);
    if (below) return [folder, ...below];
  }
  return null;
}

// The chat menu: the title is its trigger. Double-click renames in place.
function ItemTitleMenu({ item, onRename }: { item: ItemInfo; onRename: () => void }) {
  const port = useSystemStore(selectAiServerPort);
  const { data: sumiSettings } = useQuery(sumiSettingsQueryOptions);
  const titleGeneration = sumiSettings?.titleGeneration;
  const canRename = item.type !== "terminal";
  const canGenerateTitle = Boolean(
    titleGeneration?.enabled &&
    titleGeneration.model &&
    port &&
    canRename &&
    item.type !== "workflow",
  );

  async function generateTitle() {
    if (!port) return;
    try {
      if (item.type === "markdown") await markdownApi.flushContent(item.id);
      await generateSumiItemTitle({ apiUrl: `http://127.0.0.1:${port}/api/sumi`, itemId: item.id });
    } catch (error) {
      toastManager.add({
        type: "error",
        title: "Title generation failed",
        description:
          error instanceof Error ? error.message : "Sumi could not generate an item title.",
      });
    }
  }

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            iconEnd={ArrowDown01Icon}
            className="ms-1 min-w-0 shrink ps-1.5 pe-2 font-semibold"
            onDoubleClick={canRename ? onRename : undefined}
            onPointerDown={(event) => event.stopPropagation()}
          />
        }
      >
        <span className="truncate">{item.title}</span>
      </MenuTrigger>
      <MenuContent align="start">
        {canRename ? <MenuItem onSelect={onRename}>Rename</MenuItem> : null}
        {canGenerateTitle ? (
          <MenuItem onSelect={generateTitle}>
            {isReplaceableItemTitle(item.title) ? "Generate a title" : "Generate a new title"}
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

function ItemTitleRenameInput({ item, onDone }: { item: ItemInfo; onDone: () => void }) {
  const renameItem = useRenameChatTreeItem();
  const [value, setValue] = React.useState(item.title);
  const committedRef = React.useRef(false);

  function finish(save: boolean) {
    if (committedRef.current) return;
    committedRef.current = true;
    onDone();
    const next = value.trim();
    if (!save || !next || next === item.title) return;
    renameItem.mutate({ itemId: `item:${item.id}`, name: next });
  }

  return (
    <Input
      autoFocus
      aria-label="Item title"
      className="ms-1 max-w-80 min-w-0 flex-1 px-1.5 font-semibold"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onPointerDown={(event) => event.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(true);
        if (event.key === "Escape") finish(false);
      }}
    />
  );
}

// How this pane shows its note. It stays in the head, not the status bar or the right sidebar:
// those follow the focused pane, and two notes side by side can each have their own mode.
function MarkdownHeaderActions() {
  const { mode, setMode } = useMarkdownPane();
  return (
    <ToggleGroup
      aria-label="Note view"
      value={[mode]}
      deselectable={false}
      onValueChange={([next]) => {
        if (next && isMarkdownMode(next)) setMode(next);
      }}
    >
      {MARKDOWN_MODE_IDS.map((value) => {
        const option = MARKDOWN_MODES[value];
        return (
          <Toggle
            key={value}
            value={value}
            size="s"
            label={`${option.label}: ${option.description}`}
            icon={MARKDOWN_MODE_ICONS[value]}
          />
        );
      })}
    </ToggleGroup>
  );
}
