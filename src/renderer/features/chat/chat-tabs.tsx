import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from "@hanoki/ui/components/menu";
import { WindowTab } from "@hanoki/ui/components/window-tab";

import { ChatActivityIndicator } from "./chat-activity-indicator";
import { getItemQueryOptions } from "@/queries/items";
import { globalChatSettingsQueryOptions } from "@/queries/settings";
import { useChatStatus } from "@/stores/chat-store";
import { isItemType, type ChatTabsPosition, type ItemType } from "@shared/ipc";
import { ITEM_TYPE_ICONS } from "../items/item-type-icon";
import type { Tab } from "../workspace/store/types";
import { useWorkspaceStore } from "../workspace/store";
import { getFocusedPane, getPanes } from "../workspace/store/layout-tree";

/** DataTransfer format for items dragged out of the sidebar tree. */
export const CHAT_DRAG_FORMAT = "application/x-hanoki-items";

function readDraggedItems(event: React.DragEvent): Array<{ id: string; type: ItemType }> {
  const parsed = JSON.parse(event.dataTransfer.getData(CHAT_DRAG_FORMAT)) as unknown[];
  return parsed.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    return typeof item.id === "string" && isItemType(item.type)
      ? [{ id: item.id, type: item.type }]
      : [];
  });
}

/** Null until the setting has loaded, so a sidebar strip doesn't first render in the toolbar. */
export function useChatTabsPosition(): ChatTabsPosition | null {
  const { data, isPending } = useQuery(globalChatSettingsQueryOptions);
  return isPending ? null : (data?.tabsPosition ?? "top");
}

function useTabStrip() {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const moveTab = useWorkspaceStore((s) => s.moveTab);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const toIndex = tabs.findIndex((tab) => tab.id === over.id);
    if (toIndex !== -1) {
      moveTab(String(active.id), toIndex);
    }
  };

  return { tabs, activeTabId, sensors, handleDragEnd };
}

/* ── Horizontal strip (the top bar) ── */

export function ChatTabsBar() {
  const { tabs, activeTabId, sensors, handleDragEnd } = useTabStrip();
  const openTab = useWorkspaceStore((s) => s.openTab);

  return (
    <div
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(CHAT_DRAG_FORMAT)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes(CHAT_DRAG_FORMAT)) return;
        event.preventDefault();
        for (const item of readDraggedItems(event)) openTab({ type: item.type, itemId: item.id });
      }}
      className="flex h-full min-w-0 flex-1 items-center"
    >
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={tabs.map((tab) => tab.id)} strategy={horizontalListSortingStrategy}>
          <div
            role="tablist"
            aria-label="Open items"
            aria-orientation="horizontal"
            className="flex h-full min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]"
          >
            {tabs.map((tab, index) => (
              <ChatTabItem
                key={tab.id}
                tab={tab}
                orientation="horizontal"
                isActive={activeTabId === tab.id}
                index={index}
                tabCount={tabs.length}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

/* ── Vertical list (tabs in the sidebar) ── */

export function ChatTabsSidebarList() {
  const { tabs, activeTabId, sensors, handleDragEnd } = useTabStrip();

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={tabs.map((tab) => tab.id)} strategy={verticalListSortingStrategy}>
        <div
          role="tablist"
          aria-label="Open items"
          aria-orientation="vertical"
          className="flex flex-col gap-0.5 px-1.5"
        >
          {tabs.map((tab, index) => (
            <ChatTabItem
              key={tab.id}
              tab={tab}
              orientation="vertical"
              isActive={activeTabId === tab.id}
              index={index}
              tabCount={tabs.length}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

/* ── Tab item ── */

// Memoized so switching tabs re-renders the two tabs involved, not the whole strip.
const ChatTabItem = React.memo(function ChatTabItem({
  tab,
  orientation,
  isActive,
  index,
  tabCount,
}: {
  tab: Tab;
  orientation: "horizontal" | "vertical";
  isActive: boolean;
  index: number;
  tabCount: number;
}) {
  const store = useWorkspaceStore.getState;
  const hasClosedTabs = useWorkspaceStore((s) => s.closedTabs.length > 0);
  const focusedPane = getFocusedPane(tab);
  // While a chat writes, its tab shows the working marker in place of its icon.
  const status = useChatStatus(focusedPane.itemType === "chat" ? focusedPane.itemId : "");
  const isWriting = status === "streaming" || status === "submitted";
  const paneCount = getPanes(tab.layout).length;
  const isNewTab = focusedPane.itemType === "new";
  const { data: item } = useQuery(getItemQueryOptions(isNewTab ? null : focusedPane.itemId));
  const title = isNewTab ? "New tab" : (item?.title ?? "");
  const onClose = () => store().closeTab(tab.id);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.id,
  });

  const elementRef = React.useRef<HTMLDivElement | null>(null);
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      elementRef.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  // Keep the active tab visible when it changes via shortcut or sidebar click. Before paint,
  // so the strip doesn't show a frame with the newly active tab still out of view.
  React.useLayoutEffect(() => {
    if (isActive) {
      elementRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [isActive]);

  return (
    <Menu
      onAction={(action) => {
        const state = store();
        if (action === "keep") state.keepTab(tab.id);
        if (action === "close") onClose();
        if (action === "close-others") state.closeOtherTabs(tab.id);
        if (action === "close-left") state.closeTabsToLeft(tab.id);
        if (action === "close-right") state.closeTabsToRight(tab.id);
        if (action === "reopen") state.reopenClosedTab();
      }}
    >
      <MenuContextTrigger
        render={
          <WindowTab
            ref={setRefs}
            {...attributes}
            {...listeners}
            role="tab"
            aria-selected={isActive}
            data-window-no-drag
            tabIndex={0}
            active={isActive}
            icon={
              focusedPane.itemType === "new"
                ? PencilEdit02Icon
                : ITEM_TYPE_ICONS[focusedPane.itemType]
            }
            lead={isWriting ? <ChatActivityIndicator className="text-hk-muted" /> : undefined}
            preview={tab.preview}
            vertical={orientation === "vertical"}
            closeLabel={`Close ${title}`}
            onClose={onClose}
            title={tab.preview ? `${title} (preview: double-click to keep open)` : title}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            onClick={() => store().selectTab(tab.id)}
            onDoubleClick={() => store().keepTab(tab.id)}
            onAuxClick={(event) => {
              if (event.button === 1) {
                event.preventDefault();
                onClose();
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                store().selectTab(tab.id);
              }
            }}
            className={isDragging ? "z-10 opacity-80" : undefined}
          />
        }
      >
        {title}
        {paneCount > 1 ? (
          <span className="ms-1.5 text-hk-muted tabular-nums">{paneCount}</span>
        ) : null}
      </MenuContextTrigger>
      <MenuContent>
        {tab.preview ? <MenuItem value="keep">Keep open</MenuItem> : null}
        <MenuItem value="close" shortcut="mod+w">
          Close
        </MenuItem>
        <MenuItem value="close-others" disabled={tabCount < 2}>
          Close other tabs
        </MenuItem>
        <MenuItem value="close-left" disabled={index === 0}>
          Close tabs to the left
        </MenuItem>
        <MenuItem value="close-right" disabled={index === tabCount - 1}>
          Close tabs to the right
        </MenuItem>
        <MenuSeparator />
        <MenuItem value="reopen" shortcut="mod+shift+t" disabled={!hasClosedTabs}>
          Reopen closed tab
        </MenuItem>
      </MenuContent>
    </Menu>
  );
});
