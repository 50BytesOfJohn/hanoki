import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useDroppable } from "@dnd-kit/core";
import { PencilEdit01Icon } from "@hugeicons/core-free-icons";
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
import { cn } from "cn";

import { ChatActivityIndicator } from "./chat-activity-indicator";
import { TAB_STRIP_ID, type LayoutDropData, type StripOrientation } from "./tab-drag";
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

function useTabStrip(orientation: StripOrientation) {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const tabIds = React.useMemo(() => tabs.map((tab) => tab.id), [tabs]);
  // Only a pane pulled out of a split lands on the strip itself; tabs land among the tabs.
  const { setNodeRef, isOver } = useDroppable({
    id: TAB_STRIP_ID,
    data: { type: "strip", orientation } satisfies LayoutDropData,
  });
  return { tabs, tabIds, activeTabId, stripRef: setNodeRef, isPaneOver: isOver };
}

/* ── Horizontal strip (the top bar) ── */

export function ChatTabsBar() {
  const { tabs, tabIds, activeTabId, stripRef, isPaneOver } = useTabStrip("horizontal");
  const openTab = useWorkspaceStore((s) => s.openTab);

  return (
    <div
      ref={stripRef}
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
      className={cn(
        "flex h-full min-w-0 flex-1 items-center rounded-lg",
        isPaneOver && "bg-hk-active",
      )}
    >
      <SortableContext items={tabIds} strategy={horizontalListSortingStrategy}>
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
    </div>
  );
}

/* ── Vertical list (tabs in the sidebar) ── */

export function ChatTabsSidebarList() {
  const { tabs, tabIds, activeTabId, stripRef, isPaneOver } = useTabStrip("vertical");

  return (
    <SortableContext items={tabIds} strategy={verticalListSortingStrategy}>
      <div
        ref={stripRef}
        role="tablist"
        aria-label="Open items"
        aria-orientation="vertical"
        className={cn("flex flex-col gap-0.5 rounded-lg px-1.5", isPaneOver && "bg-hk-active")}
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
  );
}

/* ── Tab item ── */

/** What a tab shows, in the strip and under the pointer while it is dragged. */
function useTabFace(tab: Tab) {
  const focusedPane = getFocusedPane(tab);
  // While a chat writes, its tab shows the working marker in place of its icon.
  const status = useChatStatus(focusedPane.itemType === "chat" ? focusedPane.itemId : "");
  const isWriting = status === "streaming" || status === "submitted";
  const isNewTab = focusedPane.itemType === "new";
  const { data: item } = useQuery(getItemQueryOptions(isNewTab ? null : focusedPane.itemId));
  const title = isNewTab ? "New tab" : (item?.title ?? "");
  return {
    title,
    paneCount: getPanes(tab.layout).length,
    icon: focusedPane.itemType === "new" ? PencilEdit01Icon : ITEM_TYPE_ICONS[focusedPane.itemType],
    lead: isWriting ? <ChatActivityIndicator className="size-3 text-hk-muted" /> : undefined,
    preview: tab.preview,
  };
}

function TabTitle({ title, paneCount }: { title: string; paneCount: number }) {
  return (
    <>
      {title}
      {paneCount > 1 ? (
        <span className="ms-1.5 text-hk-muted tabular-nums">{paneCount}</span>
      ) : null}
    </>
  );
}

/** The copy that follows the pointer. It sits above the window, so the strip can't cut it off. */
export function DraggedTab({ tab }: { tab: Tab }) {
  const { title, paneCount, ...face } = useTabFace(tab);
  return (
    <div data-hk-scope="" data-hk-theme="dark" data-hk-density="compact">
      <WindowTab {...face} drag="lifted">
        <TabTitle title={title} paneCount={paneCount} />
      </WindowTab>
    </div>
  );
}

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
  const { title, paneCount, ...face } = useTabFace(tab);
  const onClose = () => store().closeTab(tab.id);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.id,
    data: { type: "tab", tabId: tab.id, orientation } satisfies LayoutDropData,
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
        if (action === "beside") {
          const active = state.tabs.find((candidate) => candidate.id === state.activeTabId);
          if (active) state.mergeTab(tab.id, active.id, active.focusedPaneId, "right");
        }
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
            {...face}
            drag={isDragging ? "slot" : undefined}
            vertical={orientation === "vertical"}
            closeLabel={`Close ${title}`}
            onClose={onClose}
            title={tab.preview ? `${title} (preview: double-click to keep open)` : title}
            style={{ transform: CSS.Translate.toString(transform), transition }}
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
          />
        }
      >
        <TabTitle title={title} paneCount={paneCount} />
      </MenuContextTrigger>
      <MenuContent>
        {tab.preview ? <MenuItem value="keep">Keep open</MenuItem> : null}
        {/* The same as dragging the tab onto the page, without the drag. */}
        <MenuItem value="beside" disabled={isActive}>
          Open beside current tab
        </MenuItem>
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
