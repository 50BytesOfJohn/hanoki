import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useTree } from "@headless-tree/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  asyncDataLoaderFeature,
  dragAndDropFeature,
  expandAllFeature,
  hotkeysCoreFeature,
  renamingFeature,
  selectionFeature,
} from "@headless-tree/core";
import type { ItemInstance } from "@headless-tree/core";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  CommentAdd02Icon,
  Copy01Icon,
  Delete02Icon,
  PencilEdit01Icon,
  Folder01Icon,
  LinkSquare02Icon,
  MoreHorizontalIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@hanoki/ui/components/alert-dialog";
import { Button } from "@hanoki/ui/components/button";
import { Empty } from "@hanoki/ui/components/empty";
import { Icon } from "@hanoki/ui/components/icon";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import { Input } from "@hanoki/ui/components/input";
import {
  Row,
  RowDropLine,
  RowEnd,
  RowTwig,
  RowIcon,
  RowInput,
  RowLabel,
  RowNote,
} from "@hanoki/ui/components/row";
import { Stack } from "@hanoki/ui/components/stack";

import { useShellPreferences, type ActivityType } from "../shell/shell-store";

import { chatTreeApi } from "@/api/chat-tree";
import { useChatStatus } from "@/stores/chat-store";
import { cn } from "cn";
import { globalChatSettingsQueryOptions } from "@/queries/settings";
import { seedItemCache } from "@/queries/items";
import { queryKeys } from "@/queries/keys";
import {
  useDeleteChatTreeItems,
  useMoveItem,
  useMoveFolder,
  useRenameChatTreeItem,
  useSetChatTreeUiState,
} from "@/mutations/chat-tree";
import { useCloneChat } from "@/mutations/chats";
import { useCreateFolder } from "@/mutations/folders";
import { useCreateTerminal } from "@/mutations/terminals";
import { useCreateWorkflow } from "@/mutations/workflows";
import { ITEM_TYPE_ICONS, ITEM_TYPE_PLURALS } from "@/features/items/item-type-icon";
import {
  useCreateMarkdown,
  useExportMarkdownNotesFolder,
  useImportMarkdownNotesFolder,
} from "@/mutations/markdown";

import type {
  ItemInfo,
  ItemType,
  ChatSidebarViewMode,
  ChatTreeFolderListItem,
  ChatTreeFolderNode,
  ChatTreeItemRef,
  ChatTreeSnapshot,
} from "@shared/ipc";
import {
  CHAT_TREE_FOLDER_PLACEMENTS,
  CHAT_TREE_SORT_ORDERS,
  isChatTreeFolderPlacement,
  isChatTreeSortOrder,
  sortChatTreeEntries,
} from "@shared/chat/chat-tree-sort";
import type { ChatTreeSortEntry } from "@shared/chat/chat-tree-sort";
import { DEFAULT_MARKDOWN_TITLE } from "@shared/markdown/title-source";
import { DEFAULT_WORKFLOW_TITLE } from "@shared/workflow/graph";
import { preloadChatHistory } from "./chat-messages-events";
import { useChatTreeSort } from "./use-chat-tree-sort";
import { getTwig, type Twig } from "./chat-tree-twig";
import { CHAT_DRAG_FORMAT, ChatTabsSidebarList, useChatTabsPosition } from "./chat-tabs";
import { subscribeToChatTreeChanges } from "../items/item-title-events";
import { clearSidebarFolderReveal, subscribeSidebarFolderReveal } from "./sidebar-reveal";
import { useIsWorkspaceHydrated, useWorkspaceStore } from "../workspace/store";
import { getFocusedPane } from "../workspace/store/layout-tree";
import { openNewTab } from "../new-tab/open-new-tab";
import type { WorkspaceStoreState } from "../workspace/store/types";

type ChatTreeNodeData =
  | { kind: "folder"; folder: ChatTreeFolderListItem }
  | { kind: "item"; item: ItemInfo }
  | { kind: "root" }
  | { kind: "loading" };

const ROOT_ITEM_ID = "root";

type ChatTreeContextMenuAction =
  | "add-folder"
  | "add-chat"
  | "add-terminal"
  | "add-markdown"
  | "add-workflow"
  | "export-markdown-notes"
  | "import-markdown-notes"
  | "open-in-focused-pane"
  | "open-in-new-tab"
  | "open-to-left"
  | "open-to-right"
  | "open-above"
  | "open-below"
  | "clone"
  | "rename"
  | "delete";

function afterContextMenuClose(run: () => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(run);
  });
}

function selectRenameInputText(event: React.FocusEvent<HTMLInputElement>) {
  event.currentTarget.select();
}

// What can be made, the same list in the header's + and a folder's New submenu.
// Activity lists no folders, so its menu leaves them out.
function NewItemMenuItems({ withFolder = true }: { withFolder?: boolean }) {
  return (
    <>
      <MenuItem value="add-chat" icon={ITEM_TYPE_ICONS.chat}>
        Chat
      </MenuItem>
      <MenuItem value="add-markdown" icon={ITEM_TYPE_ICONS.markdown}>
        Note
      </MenuItem>
      <MenuItem value="add-terminal" icon={ITEM_TYPE_ICONS.terminal}>
        Terminal
      </MenuItem>
      <MenuItem value="add-workflow" icon={ITEM_TYPE_ICONS.workflow}>
        Workflow
      </MenuItem>
      {withFolder ? (
        <>
          <MenuSeparator />
          <MenuItem value="add-folder" icon={Folder01Icon}>
            Folder
          </MenuItem>
        </>
      ) : null}
    </>
  );
}

// Key actions get icons, the rest keep the column empty (DECISIONS.md, Context menus).
function ChatTreeItemContextMenu({
  children,
  itemKind,
  onAction,
}: {
  children: React.ReactElement;
  itemKind: "folder" | ItemType;
  onAction: (action: ChatTreeContextMenuAction) => void;
}) {
  return (
    <Menu onAction={(value) => onAction(value as ChatTreeContextMenuAction)}>
      <MenuContextTrigger render={children} />
      <MenuContent>
        {itemKind === "folder" ? (
          <MenuGroup>
            <MenuSub>
              <MenuSubTrigger icon={Add01Icon}>New</MenuSubTrigger>
              <MenuSubContent>
                <NewItemMenuItems />
              </MenuSubContent>
            </MenuSub>
          </MenuGroup>
        ) : (
          <MenuGroup>
            <MenuItem value="open-in-new-tab" icon={LinkSquare02Icon}>
              Open in new tab
            </MenuItem>
            <MenuItem value="open-in-focused-pane">Open here</MenuItem>
            <MenuSub>
              <MenuSubTrigger>Open beside</MenuSubTrigger>
              <MenuSubContent>
                <MenuItem value="open-to-left">Left</MenuItem>
                <MenuItem value="open-to-right">Right</MenuItem>
                <MenuItem value="open-above">Above</MenuItem>
                <MenuItem value="open-below">Below</MenuItem>
              </MenuSubContent>
            </MenuSub>
          </MenuGroup>
        )}
        {itemKind === "folder" ? null : <MenuSeparator />}
        <MenuGroup>
          {itemKind === "chat" ? (
            <MenuItem value="clone" icon={Copy01Icon}>
              Duplicate
            </MenuItem>
          ) : null}
          <MenuItem value="rename" icon={PencilEdit01Icon}>
            Rename
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        {/* “Move to trash” once Hanoki has a trash; until then deleting is permanent and asks. */}
        <MenuItem value="delete" icon={Delete02Icon} destructive>
          Delete…
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function ChatSidebarTree() {
  const workspaceState = useWorkspaceStore((s) => s.state);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const expandedTreeNodes = useWorkspaceStore((s) => s.expandedTreeNodes);
  const workspaceViewMode = useWorkspaceStore((s) => s.sidebarViewMode);
  const isHydrated = useIsWorkspaceHydrated();
  const { data: globalChatSettings, isPending: isSettingsPending } = useQuery(
    globalChatSettingsQueryOptions,
  );

  const viewMode: ChatSidebarViewMode =
    workspaceViewMode ?? globalChatSettings?.sidebarViewMode ?? "tree";
  const workspaceId = workspace?.id;
  // Sort preferences gate the tree so it never renders in a stale order first.
  const { isPending: isSortPending } = useChatTreeSort(workspaceId ?? "");

  return (
    <Panel>
      {!isHydrated ? null : !workspaceId ? (
        <PanelNote>Select a workspace.</PanelNote>
      ) : workspaceState === "loading" ||
        (!workspaceViewMode && isSettingsPending) ? null : viewMode === "activity" ? (
        <ChatSidebarActivity key={`activity:${workspaceId}`} workspaceId={workspaceId} />
      ) : isSortPending ? null : (
        <ChatSidebarTreeInner
          key={workspaceId}
          workspaceId={workspaceId}
          initialExpandedFolderIds={expandedTreeNodes}
        />
      )}
    </Panel>
  );
}

function ChatSidebarViewModeMenu({
  workspaceId,
  viewMode,
  onExpandAll,
  onCollapseAll,
}: {
  workspaceId: string;
  viewMode: ChatSidebarViewMode;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
}) {
  const { sortOrder, folderPlacement, setSortOrder, setFolderPlacement } =
    useChatTreeSort(workspaceId);
  const exportNotes = useExportMarkdownNotesFolder();
  const importNotes = useImportMarkdownNotesFolder();
  const notesIoBusy = exportNotes.isPending || importNotes.isPending;

  return (
    <Menu>
      <MenuTrigger render={<Button size="s" icon={MoreHorizontalIcon} label="Library options" />} />
      <MenuContent align="end">
        {viewMode === "tree" ? (
          <>
            <MenuRadioGroup
              value={sortOrder}
              onValueChange={(value) => {
                if (isChatTreeSortOrder(value)) setSortOrder(value);
              }}
            >
              <MenuGroupLabel>Sort by</MenuGroupLabel>
              {CHAT_TREE_SORT_ORDERS.map((order) => (
                <MenuRadioItem key={order.id} value={order.id}>
                  {order.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator />
            <MenuRadioGroup
              value={folderPlacement}
              onValueChange={(value) => {
                if (isChatTreeFolderPlacement(value)) setFolderPlacement(value);
              }}
            >
              <MenuGroupLabel>Folders</MenuGroupLabel>
              {CHAT_TREE_FOLDER_PLACEMENTS.map((placement) => (
                <MenuRadioItem key={placement.id} value={placement.id}>
                  {placement.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </>
        ) : null}
        {onExpandAll && onCollapseAll ? (
          <>
            <MenuSeparator />
            <MenuItem onSelect={onExpandAll}>Expand all folders</MenuItem>
            <MenuItem onSelect={onCollapseAll}>Collapse all folders</MenuItem>
          </>
        ) : null}
        <MenuSeparator />
        <MenuGroup>
          <MenuGroupLabel>Notes</MenuGroupLabel>
          <MenuItem
            disabled={notesIoBusy}
            onSelect={() => exportNotes.mutateAsync({ workspaceId })}
          >
            Export to folder…
          </MenuItem>
          <MenuItem
            disabled={notesIoBusy}
            onSelect={() => importNotes.mutateAsync({ workspaceId })}
          >
            Import from folder…
          </MenuItem>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}

function ChatSidebarTreeInner({
  workspaceId,
  initialExpandedFolderIds,
}: {
  workspaceId: string;
  initialExpandedFolderIds: string[];
}) {
  const setChatTreeUiState = useSetChatTreeUiState();

  const deleteItemsMutation = useDeleteChatTreeItems();
  const renameChatTreeItem = useRenameChatTreeItem();
  const moveFolderMutation = useMoveFolder();
  const moveItemMutation = useMoveItem();
  const cloneChatMutation = useCloneChat();
  const createFolderMutation = useCreateFolder();
  const createTerminalMutation = useCreateTerminal();
  const createMarkdownMutation = useCreateMarkdown();
  const createWorkflowMutation = useCreateWorkflow();
  const exportMarkdownNotes = useExportMarkdownNotesFolder();
  const importMarkdownNotes = useImportMarkdownNotesFolder();

  const openTab = useWorkspaceStore((s) => s.openTab);
  const openItem = useWorkspaceStore((s) => s.openItem);
  const openItemInFocusedPane = useWorkspaceStore((s) => s.openItemInFocusedPane);
  const splitPane = useWorkspaceStore((s) => s.splitPane);

  const [expandedItems, setExpandedItems] = React.useState<string[]>(() =>
    initialExpandedFolderIds.map((id) => `folder:${id}`),
  );
  const [selectedItems, setSelectedItems] = React.useState<string[]>([]);
  const [renamingItem, setRenamingItemRaw] = React.useState<string | null | undefined>(null);
  const [renamingValue, setRenamingValueRaw] = React.useState<string | undefined>("");
  const [pendingDeleteItems, setPendingDeleteItems] = React.useState<ChatTreeItemRef[] | null>(
    null,
  );
  const [isRootLoaded, setIsRootLoaded] = React.useState(false);
  const selectedItemIdSet = React.useMemo(() => new Set(selectedItems), [selectedItems]);

  const { sortOrder, folderPlacement } = useChatTreeSort(workspaceId);
  const sortRef = React.useRef({ sortOrder, folderPlacement });
  const pendingReloadRef = React.useRef(false);
  const latestReloadRef = React.useRef(0);

  const loadChildren = React.useCallback(
    async (itemId: string) => {
      const parentFolderId = itemId === ROOT_ITEM_ID ? null : itemId.slice("folder:".length);
      const slice = await chatTreeApi.getChildren(workspaceId, parentFolderId);
      slice.items.forEach(seedItemCache);
      const entries: ChatTreeSortEntry<{ id: string; data: ChatTreeNodeData }>[] = [
        ...slice.folders.map((folder) => ({
          isFolder: true,
          key: folder,
          value: { id: `folder:${folder.id}`, data: { kind: "folder" as const, folder } },
        })),
        ...slice.items.map((item) => ({
          isFolder: false,
          key: { ...item, name: item.title },
          value: { id: `item:${item.id}`, data: { kind: "item" as const, item } },
        })),
      ];

      // Read through a ref: the loader is memoized by the tree, sort changes rebuild it below.
      return sortChatTreeEntries(
        entries,
        sortRef.current.sortOrder,
        sortRef.current.folderPlacement,
      );
    },
    [workspaceId],
  );

  const setRenamingItem = React.useCallback(
    (
      updater:
        | string
        | null
        | undefined
        | ((old: string | null | undefined) => string | null | undefined),
    ) => {
      setRenamingItemRaw((prev) => (updater instanceof Function ? updater(prev) : updater));
    },
    [],
  );

  const setRenamingValue = React.useCallback(
    (updater: string | undefined | ((old: string | undefined) => string | undefined)) => {
      setRenamingValueRaw((prev) => (updater instanceof Function ? updater(prev) : updater));
    },
    [],
  );

  const expandedItemsEvent = React.useEffectEvent((newExpandedItems: string[]) => {
    const folderIds = newExpandedItems
      .filter((id) => id.startsWith("folder:"))
      .map((id) => id.slice("folder:".length));
    setChatTreeUiState.mutate({
      workspaceId,
      expandedFolderIds: folderIds,
    });
  });

  React.useEffect(() => {
    expandedItemsEvent(expandedItems);
  }, [expandedItems]);

  React.useEffect(
    () =>
      subscribeSidebarFolderReveal((reveal) => {
        setExpandedItems((current) => {
          const next = new Set(current);
          for (const ancestorId of reveal.ancestorFolderIds) next.add(`folder:${ancestorId}`);
          return [...next];
        });
        setSelectedItems([`folder:${reveal.folderId}`]);
        clearSidebarFolderReveal(reveal.folderId);
      }),
    [],
  );

  const tree = useTree<ChatTreeNodeData>({
    rootItemId: ROOT_ITEM_ID,
    features: [
      asyncDataLoaderFeature,
      selectionFeature,
      hotkeysCoreFeature,
      renamingFeature,
      dragAndDropFeature,
      expandAllFeature,
    ],
    state: { expandedItems, renamingItem, renamingValue, selectedItems },
    setExpandedItems,
    setSelectedItems,
    setRenamingItem,
    setRenamingValue,
    canReorder: false,
    // Lets chats be dragged onto foreign drop targets like the tab bar.
    createForeignDragObject: (items) => ({
      format: CHAT_DRAG_FORMAT,
      data: JSON.stringify(
        items
          .filter((item) => item.getId().startsWith("item:"))
          .flatMap((item) => {
            const data = item.getItemData();
            return data.kind === "item" ? [{ id: data.item.id, type: data.item.type }] : [];
          }),
      ),
    }),
    canDrop: (items, target) => {
      const targetId = target.item.getId();
      // Only allow dropping on folders or root
      if (targetId !== ROOT_ITEM_ID && !targetId.startsWith("folder:")) {
        return false;
      }
      // Prevent dropping a folder into itself or its descendants
      for (const item of items) {
        if (item.getId() === targetId) return false;
        let parent = target.item.getParent();
        while (parent) {
          if (parent.getId() === item.getId()) return false;
          parent = parent.getParent();
        }
      }
      return true;
    },
    onDrop: async (items, target) => {
      const targetId = target.item.getId();
      const targetFolderId = targetId === ROOT_ITEM_ID ? null : targetId.slice("folder:".length);

      for (const item of items) {
        const itemId = item.getId();
        if (itemId.startsWith("folder:")) {
          await moveFolderMutation.mutateAsync({
            id: itemId.slice("folder:".length),
            parentId: targetFolderId,
          });
        } else if (itemId.startsWith("item:")) {
          await moveItemMutation.mutateAsync({
            id: itemId.slice("item:".length),
            folderId: targetFolderId,
          });
        }
      }

      void reloadTree();
    },
    onRename: (item, value) => {
      const itemId = item.getId();
      renameChatTreeItem.mutate({ itemId, name: value }, { onSuccess: () => void reloadTree() });
    },
    isItemFolder: (item) => {
      const id = item.getId();
      return id === ROOT_ITEM_ID || id.startsWith("folder:");
    },
    getItemName: (item) => {
      const data = item.getItemData();
      if (data.kind === "folder") return data.folder.name;
      if (data.kind === "item") return data.item.title;
      if (data.kind === "loading") return "Loading…";

      return "";
    },
    createLoadingItemData: () => ({ kind: "loading" as const }),
    onLoadedChildren: (itemId) => {
      if (itemId === ROOT_ITEM_ID) setIsRootLoaded(true);
    },
    dataLoader: {
      getItem: (itemId) => {
        if (itemId === ROOT_ITEM_ID) return { kind: "root" as const };
        return { kind: "loading" as const };
      },
      getChildrenWithData: loadChildren,
    },
  });

  const items = tree.getItems();
  const visibleItems = items.filter((item) => item.getId() !== ROOT_ITEM_ID);
  const openItemId = useWorkspaceStore(selectActiveItemId);
  const [filter, setFilter] = React.useState("");
  const filterRef = React.useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  // Parents come from the whole library, so the path reaches into folders not loaded yet.
  const { data: parents } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId),
    queryFn: () => chatTreeApi.getTree(workspaceId),
    select: getTreeParents,
  });
  const twig = getTwig(
    visibleItems.map((item) => item.getId()),
    openItemId ? `item:${openItemId}` : null,
    (id) => parents?.get(id) ?? null,
  );

  /**
   * Refreshes every loaded level in place. The tree's own `invalidateChildrenIds` empties a level
   * until its reload lands, which blanks the sidebar for a moment on each change. Here the old
   * rows stay up and all levels swap in one rebuild, so a moved item is never in both places.
   */
  const reloadTree = React.useCallback(async () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.snapshot(workspaceId) });
    latestReloadRef.current += 1;
    const reload = latestReloadRef.current;
    const parents = [
      tree.getRootItem(),
      ...tree.getItems().filter((item) => item.getId() !== ROOT_ITEM_ID && item.isFolder()),
    ];
    // A folder deleted since its row rendered fails its read, and its parent drops it anyway.
    const levels = await Promise.all(
      parents.map((parent) => loadChildren(parent.getId()).catch(() => null)),
    );
    if (reload !== latestReloadRef.current) {
      return;
    }

    parents.forEach((parent, index) => {
      const children = levels[index];
      if (!children) {
        return;
      }

      for (const { id, data } of children) {
        tree.getItemInstance(id).updateCachedData(data, true);
      }
      parent.updateCachedChildrenIds(
        children.map(({ id }) => id),
        true,
      );
    });
    tree.rebuildTree();
  }, [loadChildren, tree]);

  React.useEffect(
    () =>
      subscribeToChatTreeChanges((changedWorkspaceId) => {
        if (changedWorkspaceId !== workspaceId) {
          return;
        }

        if (tree.isRenamingItem()) {
          pendingReloadRef.current = true;
          return;
        }

        void reloadTree();
      }),
    [reloadTree, tree, workspaceId],
  );

  React.useEffect(() => {
    if (renamingItem || !pendingReloadRef.current) {
      return;
    }

    pendingReloadRef.current = false;
    void reloadTree();
  }, [reloadTree, renamingItem]);

  // Children are ordered as they load, so a sort change has to reload the loaded levels.
  React.useEffect(() => {
    const applied = sortRef.current;
    sortRef.current = { sortOrder, folderPlacement };
    if (applied.sortOrder === sortOrder && applied.folderPlacement === folderPlacement) {
      return;
    }

    void reloadTree();
  }, [folderPlacement, reloadTree, sortOrder]);

  const openDeleteDialog = React.useCallback((itemIds: readonly string[]) => {
    const itemRefs = itemIds
      .map(parseTreeItemRef)
      .filter((item): item is ChatTreeItemRef => item !== null);
    if (itemRefs.length === 0) {
      return;
    }

    setPendingDeleteItems(itemRefs);
  }, []);

  const createFolder = React.useCallback(
    async (parentId: string | null) => {
      const folder = await createFolderMutation.mutateAsync({
        workspaceId,
        name: "New Folder",
        parentId,
      });
      setRenamingItem(`folder:${folder.id}`);
      setRenamingValue("New Folder");
      void reloadTree();
    },
    [createFolderMutation, reloadTree, setRenamingItem, setRenamingValue, workspaceId],
  );

  const createTerminal = React.useCallback(
    async (folderId: string | null) => {
      const terminal = await createTerminalMutation.mutateAsync({
        workspaceId,
        title: "New terminal",
        folderId,
      });
      void reloadTree();
      openTab({ type: "terminal", itemId: terminal.id });
    },
    [createTerminalMutation, openTab, reloadTree, workspaceId],
  );

  const createMarkdown = React.useCallback(
    async (folderId: string | null) => {
      await createMarkdownMutation.mutateAsync({
        workspaceId,
        title: DEFAULT_MARKDOWN_TITLE,
        folderId,
      });
      void reloadTree();
    },
    [createMarkdownMutation, reloadTree, workspaceId],
  );

  const createWorkflow = React.useCallback(
    async (folderId: string | null) => {
      const workflow = await createWorkflowMutation.mutateAsync({
        workspaceId,
        title: DEFAULT_WORKFLOW_TITLE,
        folderId,
      });
      openTab({ type: "workflow", itemId: workflow.id });
      void reloadTree();
    },
    [createWorkflowMutation, openTab, reloadTree, workspaceId],
  );

  const openItemInTab = React.useCallback(
    (item: ItemInfo, options?: { activate?: boolean }) => {
      openTab({ type: item.type, itemId: item.id }, options);
    },
    [openTab],
  );

  const navigateToItem = React.useCallback(
    (item: ItemInfo) => {
      openItem(item.id, item.type);
    },
    [openItem],
  );

  const openItemBeside = React.useCallback(
    (item: ItemInfo, direction: "left" | "right" | "top" | "bottom") => {
      const { tabs, activeTabId } = useWorkspaceStore.getState();
      const tab = tabs.find((candidate) => candidate.id === activeTabId);
      if (!tab) {
        openTab({ type: item.type, itemId: item.id });
        return;
      }
      splitPane(tab.id, tab.focusedPaneId, item.id, item.type, direction);
    },
    [openTab, splitPane],
  );

  const handleDeleteConfirm = React.useCallback(() => {
    if (!pendingDeleteItems || pendingDeleteItems.length === 0) {
      return;
    }

    deleteItemsMutation.mutate(
      {
        workspaceId,
        items: pendingDeleteItems,
      },
      {
        onSuccess: () => {
          setSelectedItems([]);
          void reloadTree();
        },
        onSettled: () => {
          setPendingDeleteItems(null);
        },
      },
    );
  }, [deleteItemsMutation, pendingDeleteItems, reloadTree, workspaceId]);

  const handleTreeKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Backspace" || pendingDeleteItems || selectedItems.length === 0) {
        return;
      }

      if (!(event.target instanceof HTMLElement) || isEditableElement(event.target)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      openDeleteDialog(selectedItems);
    },
    [openDeleteDialog, pendingDeleteItems, selectedItems],
  );

  return (
    <>
      {/* No gap: the header owns its own leading, so a gap here would push the label
          further from its rows than the rows sit from each other. Groups space themselves. */}
      <>
        <ChatTabsSection />

        <PanelHeader title="Library">
          <ChatSidebarViewModeMenu
            workspaceId={workspaceId}
            viewMode="tree"
            onExpandAll={() => {
              void tree.expandAll();
            }}
            onCollapseAll={() => {
              tree.collapseAll();
            }}
          />
          <Menu
            onAction={(value) => {
              if (value === "add-chat") openNewTab();
              else if (value === "add-markdown") void createMarkdown(null);
              else if (value === "add-terminal") void createTerminal(null);
              else if (value === "add-workflow") void createWorkflow(null);
              else if (value === "add-folder") void createFolder(null);
            }}
          >
            <MenuTrigger render={<Button size="s" icon={Add01Icon} label="New" />} />
            <MenuContent align="end">
              <NewItemMenuItems />
            </MenuContent>
          </Menu>
        </PanelHeader>
        <PanelSection className="pb-1.5">
          <Input
            ref={filterRef}
            size="s"
            icon={Search01Icon}
            aria-label="Filter the library"
            placeholder="Filter"
            value={filter}
            onValueChange={setFilter}
            onKeyDown={(event) => {
              if (event.key === "Escape") setFilter("");
            }}
          />
        </PanelSection>

        {filter.trim() ? (
          <ChatTreeFilterResults
            workspaceId={workspaceId}
            query={filter.trim()}
            openItemId={openItemId}
            onOpen={navigateToItem}
            onClear={() => {
              setFilter("");
              // The button that was pressed goes away with the filter's text.
              filterRef.current?.focus();
            }}
          />
        ) : null}

        {filter.trim() ? null : visibleItems.length === 0 ? (
          isRootLoaded ? (
            <PanelNote>Nothing here yet.</PanelNote>
          ) : null
        ) : (
          <PanelScroll>
            <ChatTreeView
              className="relative pb-8"
              {...mergeProps<"div">(tree.getContainerProps("Chat tree"), {
                onKeyDown: handleTreeKeyDown,
              })}
            >
              <RowDropLine style={tree.getDragLineStyle()} />
              {visibleItems.map((item) => {
                const data = item.getItemData();
                const depth = getItemDepth(item);

                if (data.kind === "loading" || !item.hasLoadedData()) {
                  return null;
                }

                const handleContextMenuAction = (action: ChatTreeContextMenuAction) => {
                  const itemKind =
                    data.kind === "folder"
                      ? "folder"
                      : data.kind === "item"
                        ? data.item.type
                        : "folder";
                  const ensureFolderExpanded = () => {
                    const folderItemId = item.getId();
                    setExpandedItems((prev) =>
                      prev.includes(folderItemId) ? prev : [...prev, folderItemId],
                    );
                  };

                  if (action === "add-folder" && itemKind === "folder") {
                    ensureFolderExpanded();
                    void createFolder(item.getId().slice("folder:".length));
                  } else if (action === "add-chat" && itemKind === "folder") {
                    ensureFolderExpanded();
                    openNewTab({ folderId: item.getId().slice("folder:".length) });
                  } else if (action === "add-terminal" && itemKind === "folder") {
                    ensureFolderExpanded();
                    void createTerminal(item.getId().slice("folder:".length));
                  } else if (action === "add-markdown" && itemKind === "folder") {
                    ensureFolderExpanded();
                    void createMarkdown(item.getId().slice("folder:".length));
                  } else if (action === "add-workflow" && itemKind === "folder") {
                    ensureFolderExpanded();
                    void createWorkflow(item.getId().slice("folder:".length));
                  } else if (action === "export-markdown-notes") {
                    void exportMarkdownNotes.mutateAsync({ workspaceId });
                  } else if (action === "import-markdown-notes") {
                    void importMarkdownNotes.mutateAsync({ workspaceId });
                  } else if (action === "open-in-focused-pane" && data.kind === "item") {
                    openItemInFocusedPane(data.item.id, data.item.type);
                  } else if (action === "open-in-new-tab" && data.kind === "item") {
                    openItemInTab(data.item);
                  } else if (action === "open-to-left" && data.kind === "item") {
                    openItemBeside(data.item, "left");
                  } else if (action === "open-to-right" && data.kind === "item") {
                    openItemBeside(data.item, "right");
                  } else if (action === "open-above" && data.kind === "item") {
                    openItemBeside(data.item, "top");
                  } else if (action === "open-below" && data.kind === "item") {
                    openItemBeside(data.item, "bottom");
                  } else if (
                    action === "clone" &&
                    data.kind === "item" &&
                    data.item.type === "chat"
                  ) {
                    void cloneChatMutation.mutateAsync({ id: data.item.id }).then(reloadTree);
                  } else if (action === "rename") {
                    afterContextMenuClose(() => {
                      item.startRenaming();
                    });
                  } else if (action === "delete") {
                    openDeleteDialog(
                      selectedItemIdSet.has(item.getId()) && selectedItems.length > 1
                        ? selectedItems
                        : [item.getId()],
                    );
                  }
                };

                if (item.isRenaming()) {
                  return (
                    <ChatTreeItemRow
                      key={item.getKey()}
                      level={depth}
                      twig={twig}
                      treeId={item.getId()}
                      {...item.getProps()}
                    >
                      {data.kind === "item" ? <ChatTreeItemIcon item={data.item} /> : null}
                      <RowInput
                        aria-label="Name"
                        {...item.getRenameInputProps()}
                        onFocus={selectRenameInputText}
                      />
                    </ChatTreeItemRow>
                  );
                }

                if (data.kind === "item") {
                  const chatItemProps = mergeProps<"div">(item.getProps(), {
                    onPointerDown: (event) => {
                      // A head start on the read, so the click opens a chat that's already filled.
                      if (event.button === 0 && data.item.type === "chat") {
                        preloadChatHistory(data.item.id);
                      }
                    },
                    onClick: (event) => {
                      if (event.defaultPrevented || isSelectionModifierEvent(event)) {
                        return;
                      }

                      navigateToItem(data.item);
                    },
                    onDoubleClick: (event) => {
                      if (event.defaultPrevented || isSelectionModifierEvent(event)) {
                        return;
                      }

                      event.preventDefault();
                      openItemInTab(data.item);
                    },
                    onMouseDown: (event) => {
                      // Prevent middle-click autoscroll.
                      if (event.button === 1) {
                        event.preventDefault();
                      }
                    },
                    onAuxClick: (event) => {
                      if (
                        event.button !== 1 ||
                        event.defaultPrevented ||
                        isSelectionModifierEvent(event)
                      ) {
                        return;
                      }

                      event.preventDefault();
                      openItemInTab(data.item, { activate: false });
                    },
                  });

                  return (
                    <ChatTreeItemContextMenu
                      key={item.getKey()}
                      itemKind={data.item.type}
                      onAction={handleContextMenuAction}
                    >
                      <ChatTreeItemRow
                        level={depth}
                        twig={twig}
                        treeId={item.getId()}
                        current={data.item.id === openItemId}
                        selected={item.isSelected() && selectedItems.length > 1}
                        title={data.item.title}
                        {...chatItemProps}
                        data-drop-target={item.isDragTarget() || undefined}
                      >
                        <ChatTreeItemIcon item={data.item} />
                        <RowLabel>{data.item.title}</RowLabel>
                        {data.item.type === "chat" ? (
                          <ChatWritingWord chatId={data.item.id} />
                        ) : null}
                      </ChatTreeItemRow>
                    </ChatTreeItemContextMenu>
                  );
                }

                if (data.kind === "folder") {
                  const isExpanded = item.isExpanded();
                  const hasChildren = data.folder.childFolderCount + data.folder.childItemCount > 0;
                  const folderItemProps = item.getProps();

                  const folderRow = (
                    <ChatTreeItemContextMenu
                      key={item.getKey()}
                      itemKind="folder"
                      onAction={handleContextMenuAction}
                    >
                      <ChatTreeItemRow
                        level={depth}
                        twig={twig}
                        treeId={item.getId()}
                        title={data.folder.name}
                        {...folderItemProps}
                        selected={item.isSelected() && selectedItems.length > 1}
                        strong
                        data-drop-target={item.isDragTarget() || undefined}
                      >
                        <ChatTreeDisclosureButton
                          hasChildren={hasChildren}
                          isExpanded={isExpanded}
                          onToggle={() => {
                            if (isExpanded) {
                              item.collapse();
                            } else {
                              item.expand();
                            }
                          }}
                        />
                        <RowLabel>{data.folder.name}</RowLabel>
                      </ChatTreeItemRow>
                    </ChatTreeItemContextMenu>
                  );
                  // An open empty folder says so on one muted line.
                  if (isExpanded && !hasChildren) {
                    return (
                      <React.Fragment key={item.getKey()}>
                        {folderRow}
                        <RowNote level={depth + 1}>Empty</RowNote>
                      </React.Fragment>
                    );
                  }
                  return folderRow;
                }

                return null;
              })}
            </ChatTreeView>
          </PanelScroll>
        )}
      </>
      <DeleteTreeItemsDialog
        items={pendingDeleteItems}
        isPending={deleteItemsMutation.isPending}
        onClose={() => {
          if (!deleteItemsMutation.isPending) {
            setPendingDeleteItems(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

// While the filter has text: every item whose name has it, flat, its folder at the right edge.
function ChatTreeFilterResults({
  workspaceId,
  query,
  openItemId,
  onOpen,
  onClear,
}: {
  workspaceId: string;
  query: string;
  openItemId: string | null;
  onOpen: (item: ItemInfo) => void;
  onClear: () => void;
}) {
  const { data: matches = [], isPending } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId),
    queryFn: () => chatTreeApi.getTree(workspaceId),
    select: (snapshot) => findItems(snapshot, query),
  });

  if (isPending) return null;
  if (matches.length === 0) {
    return (
      <Empty
        title={`Nothing called “${query}”`}
        action={
          <Button variant="secondary" onClick={onClear}>
            Clear filter
          </Button>
        }
      >
        Try fewer letters, or another name.
      </Empty>
    );
  }
  return (
    <PanelScroll>
      {matches.map(({ item, folder }) => (
        <Row
          key={item.id}
          current={item.id === openItemId}
          title={item.title}
          render={<button type="button" onClick={() => onOpen(item)} />}
        >
          <ChatTreeItemIcon item={item} />
          <RowLabel>{item.title}</RowLabel>
          <RowEnd>{folder ?? "Library"}</RowEnd>
        </Row>
      ))}
    </PanelScroll>
  );
}

function findItems(
  snapshot: ChatTreeSnapshot,
  query: string,
): { item: ItemInfo; folder: string | null }[] {
  const needle = query.toLocaleLowerCase();
  const found: { item: ItemInfo; folder: string | null }[] = [];
  const walk = (folders: ChatTreeFolderNode[], items: ItemInfo[], folder: string | null) => {
    for (const item of items) {
      if (item.title.toLocaleLowerCase().includes(needle)) found.push({ item, folder });
    }
    for (const child of folders) walk(child.folders, child.items, child.name);
  };
  walk(snapshot.rootFolders, snapshot.rootItems, null);
  return found;
}

/** Tree ids to their folder's tree id, for every item and folder in the library. */
function getTreeParents(snapshot: ChatTreeSnapshot): Map<string, string | null> {
  const parents = new Map<string, string | null>();
  const walk = (folders: ChatTreeFolderNode[], items: ItemInfo[], parent: string | null) => {
    for (const item of items) parents.set(`item:${item.id}`, parent);
    for (const folder of folders) {
      const id = `folder:${folder.id}`;
      parents.set(id, parent);
      walk(folder.folders, folder.items, id);
    }
  };
  walk(snapshot.rootFolders, snapshot.rootItems, null);
  return parents;
}

/* ── Activity view ── */

/** Every item in the library, most recently changed first. */
export function flattenSnapshotItems(snapshot: ChatTreeSnapshot): ItemInfo[] {
  const items: ItemInfo[] = [];
  const walk = (folders: ChatTreeFolderNode[], folderItems: ItemInfo[]) => {
    items.push(...folderItems);
    for (const folder of folders) walk(folder.folders, folder.items);
  };
  walk(snapshot.rootFolders, snapshot.rootItems);
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "chat", label: ITEM_TYPE_PLURALS.chat },
  { value: "markdown", label: ITEM_TYPE_PLURALS.markdown },
  { value: "workflow", label: ITEM_TYPE_PLURALS.workflow },
  { value: "terminal", label: ITEM_TYPE_PLURALS.terminal },
];

// Activity's view options: one type at a time, remembered. Text only, a tick on the choice.
function ActivityOptionsMenu() {
  const activityType = useShellPreferences((s) => s.activityType);
  const setActivityType = useShellPreferences((s) => s.setActivityType);
  return (
    <Menu>
      <MenuTrigger
        render={<Button size="s" icon={MoreHorizontalIcon} label="Activity options" />}
      />
      <MenuContent align="end">
        <MenuRadioGroup
          value={activityType}
          onValueChange={(value) => setActivityType(value as ActivityType)}
        >
          {ACTIVITY_TYPES.map((option) => (
            <MenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

interface ActivitySection {
  label: string;
  chats: ItemInfo[];
}

function groupChatsByActivity(chats: ItemInfo[]): ActivitySection[] {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const buckets: { label: string; from: number; chats: ItemInfo[] }[] = [
    { label: "Today", from: startOfToday, chats: [] },
    { label: "Earlier", from: Number.NEGATIVE_INFINITY, chats: [] },
  ];

  for (const chat of chats) {
    const bucket = buckets.find((candidate) => chat.updatedAt >= candidate.from);
    bucket?.chats.push(chat);
  }

  return buckets.filter((bucket) => bucket.chats.length > 0);
}

function ChatSidebarActivity({ workspaceId }: { workspaceId: string }) {
  const queryClient = useQueryClient();
  const openTab = useWorkspaceStore((s) => s.openTab);
  const openItem = useWorkspaceStore((s) => s.openItem);
  const openItemInFocusedPane = useWorkspaceStore((s) => s.openItemInFocusedPane);
  const splitPane = useWorkspaceStore((s) => s.splitPane);
  const currentChatId = useWorkspaceStore((s) => s.currentChatId);
  const openItemId = useWorkspaceStore(selectActiveItemId);

  const cloneChatMutation = useCloneChat();
  const createTerminalMutation = useCreateTerminal();
  const createMarkdownMutation = useCreateMarkdown();
  const createWorkflowMutation = useCreateWorkflow();
  const deleteItemsMutation = useDeleteChatTreeItems();
  const renameChatTreeItem = useRenameChatTreeItem();

  const handleNewItem = (value: string) => {
    if (value === "add-chat") {
      openNewTab();
    } else if (value === "add-markdown") {
      // The mutation opens the note itself.
      createMarkdownMutation.mutate({ workspaceId, title: DEFAULT_MARKDOWN_TITLE, folderId: null });
    } else if (value === "add-terminal") {
      createTerminalMutation.mutate(
        { workspaceId, title: "New terminal", folderId: null },
        { onSuccess: (terminal) => openTab({ type: "terminal", itemId: terminal.id }) },
      );
    } else if (value === "add-workflow") {
      createWorkflowMutation.mutate(
        { workspaceId, title: DEFAULT_WORKFLOW_TITLE, folderId: null },
        { onSuccess: (workflow) => openTab({ type: "workflow", itemId: workflow.id }) },
      );
    }
  };

  const [pendingDeleteItems, setPendingDeleteItems] = React.useState<ChatTreeItemRef[] | null>(
    null,
  );
  const [renamingChat, setRenamingChat] = React.useState<{ id: string; value: string } | null>(
    null,
  );
  const renameSettledRef = React.useRef(false);
  const renameReadyRef = React.useRef(false);

  const activityType = useShellPreferences((s) => s.activityType);
  const setActivityType = useShellPreferences((s) => s.setActivityType);
  const { data: chats = [], isPending: isChatsPending } = useQuery({
    queryKey: queryKeys.chatTree.snapshot(workspaceId),
    queryFn: () => chatTreeApi.getTree(workspaceId),
    select: (snapshot) =>
      flattenSnapshotItems(snapshot).filter(
        (item) => activityType === "all" || item.type === activityType,
      ),
  });

  const sections = React.useMemo(() => groupChatsByActivity(chats), [chats]);

  const invalidateSnapshot = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.snapshot(workspaceId) });
  }, [queryClient, workspaceId]);

  // Re-sort when the active chat finishes streaming, so it bubbles to the top.
  const currentChatStatus = useChatStatus(currentChatId ?? "");
  const previousStatusRef = React.useRef(currentChatStatus);
  React.useEffect(() => {
    const wasActive =
      previousStatusRef.current === "streaming" || previousStatusRef.current === "submitted";
    previousStatusRef.current = currentChatStatus;
    if (wasActive && currentChatStatus === "ready") {
      invalidateSnapshot();
    }
  }, [currentChatStatus, invalidateSnapshot]);

  const commitRename = React.useCallback(() => {
    if (!renamingChat || renameSettledRef.current) {
      return;
    }

    renameSettledRef.current = true;
    const trimmed = renamingChat.value.trim();
    setRenamingChat(null);
    if (trimmed.length === 0) {
      return;
    }

    renameChatTreeItem.mutate(
      { itemId: `item:${renamingChat.id}`, name: trimmed },
      { onSuccess: invalidateSnapshot },
    );
  }, [invalidateSnapshot, renameChatTreeItem, renamingChat]);

  const handleContextMenuAction = React.useCallback(
    (chat: ItemInfo) => (action: ChatTreeContextMenuAction) => {
      const { tabs, activeTabId } = useWorkspaceStore.getState();
      const activeTab = tabs.find((tab) => tab.id === activeTabId);
      const openBeside = (direction: "left" | "right" | "top" | "bottom") => {
        if (activeTab)
          splitPane(activeTab.id, activeTab.focusedPaneId, chat.id, chat.type, direction);
        else openTab({ type: chat.type, itemId: chat.id });
      };
      if (action === "open-in-focused-pane") {
        openItemInFocusedPane(chat.id, chat.type);
      } else if (action === "open-in-new-tab") {
        openTab({ type: chat.type, itemId: chat.id });
      } else if (action === "open-to-left") {
        openBeside("left");
      } else if (action === "open-to-right") {
        openBeside("right");
      } else if (action === "open-above") {
        openBeside("top");
      } else if (action === "open-below") {
        openBeside("bottom");
      } else if (action === "clone") {
        void cloneChatMutation.mutateAsync({ id: chat.id }).then(invalidateSnapshot);
      } else if (action === "rename") {
        renameSettledRef.current = false;
        renameReadyRef.current = false;
        afterContextMenuClose(() => {
          setRenamingChat({ id: chat.id, value: chat.title });
        });
      } else if (action === "delete") {
        setPendingDeleteItems([{ kind: "item", id: chat.id }]);
      }
    },
    [cloneChatMutation, invalidateSnapshot, openItemInFocusedPane, openTab, splitPane],
  );

  const handleDeleteConfirm = React.useCallback(() => {
    if (!pendingDeleteItems || pendingDeleteItems.length === 0) {
      return;
    }

    deleteItemsMutation.mutate(
      { workspaceId, items: pendingDeleteItems },
      {
        onSettled: () => {
          setPendingDeleteItems(null);
        },
      },
    );
  }, [deleteItemsMutation, pendingDeleteItems, workspaceId]);

  return (
    <>
      <>
        <ChatTabsSection />

        <PanelHeader title="Activity">
          <ActivityOptionsMenu />
          <Menu onAction={handleNewItem}>
            <MenuTrigger render={<Button size="s" icon={Add01Icon} label="New" />} />
            <MenuContent align="end">
              <NewItemMenuItems withFolder={false} />
            </MenuContent>
          </Menu>
        </PanelHeader>

        {sections.length === 0 ? (
          isChatsPending ? null : activityType === "all" ? (
            <Empty
              icons={[ITEM_TYPE_ICONS.chat, ITEM_TYPE_ICONS.markdown]}
              title="Nothing here yet"
              action={
                <Button variant="secondary" icon={CommentAdd02Icon} onClick={() => openNewTab()}>
                  New chat
                </Button>
              }
            >
              Chats, notes, workflows and terminals you work on appear here, newest first.
            </Empty>
          ) : (
            <Empty
              title="Nothing of this type yet"
              action={
                <Button variant="secondary" onClick={() => setActivityType("all")}>
                  Show every type
                </Button>
              }
            />
          )
        ) : (
          <PanelScroll>
            <Stack gap="section" className="pb-8">
              {sections.map((section) => (
                <section key={section.label}>
                  <PanelLabel>{section.label}</PanelLabel>
                  {section.chats.map((chat) =>
                    renamingChat?.id === chat.id ? (
                      <Row key={chat.id}>
                        <ChatTreeItemIcon item={chat} />
                        <RowInput
                          autoFocus
                          aria-label="Name"
                          value={renamingChat.value}
                          onChange={(event) => {
                            setRenamingChat({ id: chat.id, value: event.target.value });
                          }}
                          onFocus={(event) => {
                            selectRenameInputText(event);
                            requestAnimationFrame(() => {
                              renameReadyRef.current = true;
                            });
                          }}
                          onBlur={() => {
                            if (!renameReadyRef.current) {
                              return;
                            }
                            commitRename();
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              commitRename();
                            }
                            if (event.key === "Escape") {
                              renameSettledRef.current = true;
                              setRenamingChat(null);
                            }
                          }}
                        />
                      </Row>
                    ) : (
                      <ChatActivityListItem
                        key={chat.id}
                        chat={chat}
                        isActive={chat.id === openItemId}
                        onSelect={() => openItem(chat.id, chat.type)}
                        onOpenInTab={(options) =>
                          openTab({ type: chat.type, itemId: chat.id }, options)
                        }
                        onContextMenuAction={handleContextMenuAction(chat)}
                      />
                    ),
                  )}
                </section>
              ))}
            </Stack>
          </PanelScroll>
        )}
      </>
      <DeleteTreeItemsDialog
        items={pendingDeleteItems}
        isPending={deleteItemsMutation.isPending}
        onClose={() => {
          if (!deleteItemsMutation.isPending) {
            setPendingDeleteItems(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

function ChatActivityListItem({
  chat,
  isActive,
  onSelect,
  onOpenInTab,
  onContextMenuAction,
}: {
  chat: ItemInfo;
  isActive: boolean;
  onSelect: () => void;
  onOpenInTab: (options?: { activate?: boolean }) => void;
  onContextMenuAction: (action: ChatTreeContextMenuAction) => void;
}) {
  return (
    <ChatTreeItemContextMenu itemKind={chat.type} onAction={onContextMenuAction}>
      <Row
        current={isActive}
        role="button"
        tabIndex={0}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "copy";
          event.dataTransfer.setData(
            CHAT_DRAG_FORMAT,
            JSON.stringify([{ id: chat.id, type: "chat" }]),
          );
          event.dataTransfer.setData("text/plain", chat.title);
        }}
        onPointerDown={(event) => {
          // A head start on the read, so the click opens a chat that's already filled.
          if (event.button === 0) {
            preloadChatHistory(chat.id);
          }
        }}
        onClick={onSelect}
        onDoubleClick={(event) => {
          event.preventDefault();
          onOpenInTab();
        }}
        onMouseDown={(event) => {
          // Prevent middle-click autoscroll.
          if (event.button === 1) {
            event.preventDefault();
          }
        }}
        onAuxClick={(event) => {
          if (event.button !== 1) {
            return;
          }

          event.preventDefault();
          onOpenInTab({ activate: false });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect();
          }
        }}
      >
        <ChatTreeItemIcon item={chat} />
        <RowLabel>{chat.title}</RowLabel>
        <ChatActivityTime chat={chat} />
      </Row>
    </ChatTreeItemContextMenu>
  );
}

function ChatTreeItemIcon({ item }: { item: ItemInfo }) {
  return <RowIcon icon={ITEM_TYPE_ICONS[item.type]} />;
}

// A chat replying in the background says so in a muted word: no dots, no spinner.
function ChatWritingWord({ chatId }: { chatId: string }) {
  const status = useChatStatus(chatId);
  return status === "streaming" || status === "submitted" ? <RowEnd>Writing</RowEnd> : null;
}

// The right edge of an activity stem: "Writing" while a reply streams, else when.
function ChatActivityTime({ chat }: { chat: ItemInfo }) {
  const status = useChatStatus(chat.id);
  if (status === "streaming" || status === "submitted") return <RowEnd>Writing</RowEnd>;
  return (
    <RowEnd title={new Date(chat.updatedAt).toLocaleString()}>{formatAge(chat.updatedAt)}</RowEnd>
  );
}

export function formatAge(timestamp: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const date = new Date(timestamp);
  if (hours < 24 * 6) return date.toLocaleDateString(undefined, { weekday: "short" });
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function ChatTabsSection() {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const tabsPosition = useChatTabsPosition();

  if (tabsPosition !== "sidebar" || tabs.length === 0) {
    return null;
  }

  return (
    // pb-2 separates this group from the Chats header below it — the block no
    // longer supplies a gap, so each group carries its own trailing space.
    <section className="shrink-0 pb-4">
      <PanelHeader title="Tabs" />
      <ChatTabsSidebarList />
    </section>
  );
}

function ChatTreeView({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col", className)} role="tree" {...props} />;
}

function ChatTreeItemRow({
  twig,
  treeId,
  children,
  ...props
}: React.ComponentProps<typeof Row> & { twig: Twig; treeId: string }) {
  // A closed folder that hides the open item takes its ground, without aria-current.
  const hidesOpenItem = twig.endId === treeId && !props.current;
  return (
    <Row role="treeitem" {...(hidesOpenItem ? { "data-current": "" } : {})} {...props}>
      {twig.pieces.get(treeId)?.map((piece) => (
        <RowTwig key={`${piece.column}-${piece.part}`} {...piece} />
      ))}
      {children}
    </Row>
  );
}

export function selectActiveItemId(state: WorkspaceStoreState): string | null {
  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
  return activeTab ? getFocusedPane(activeTab).itemId : null;
}

// Folders carry a chevron in the icon column, never a folder icon.
function ChatTreeDisclosureButton({
  hasChildren,
  isExpanded,
  onToggle,
}: {
  hasChildren: boolean;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <RowIcon>
      <span
        aria-hidden
        className={cn("flex", !hasChildren && "opacity-40")}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        <Icon icon={isExpanded ? ArrowDown01Icon : ArrowRight01Icon} size={14} />
      </span>
    </RowIcon>
  );
}

function getItemDepth(item: ItemInstance<ChatTreeNodeData>): number {
  let depth = 0;
  let current = item.getParent();
  while (current && current.getParent()) {
    depth++;
    current = current.getParent();
  }
  return depth;
}

function parseTreeItemRef(itemId: string): ChatTreeItemRef | null {
  if (itemId.startsWith("item:")) {
    return { kind: "item", id: itemId.slice("item:".length) };
  }

  if (itemId.startsWith("folder:")) {
    return { kind: "folder", id: itemId.slice("folder:".length) };
  }

  return null;
}

function isSelectionModifierEvent(event: React.MouseEvent<HTMLElement>): boolean {
  return event.shiftKey || event.metaKey || event.ctrlKey;
}

function isEditableElement(element: HTMLElement): boolean {
  return (
    element.isContentEditable ||
    element.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']") !==
      null
  );
}

function DeleteTreeItemsDialog({
  items,
  isPending,
  onClose,
  onConfirm,
}: {
  items: ChatTreeItemRef[] | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const itemCount = items?.length ?? 0;
  const hasFolders = items?.some((item) => item.kind === "folder") ?? false;

  return (
    <AlertDialog open={itemCount > 0} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>
          {itemCount === 1 ? "Delete this item?" : `Delete ${itemCount} items?`}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {hasFolders ? "Folders go with everything inside them. " : ""}
          This can’t be undone.
        </AlertDialogDescription>
        <AlertDialogActions>
          <AlertDialogClose disabled={isPending}>Cancel</AlertDialogClose>
          <AlertDialogClose variant="confirm" disabled={isPending} onClick={onConfirm}>
            Delete
          </AlertDialogClose>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
