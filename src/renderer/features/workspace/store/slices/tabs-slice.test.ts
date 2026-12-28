import { beforeEach, describe, expect, it } from "vitest";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type { GlobalChatSettings } from "@shared/ipc";

import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/queries/keys";
import { useNewTabSettingsStore } from "@/stores/new-tab-settings-store";
import { getFocusedPane, getPanes } from "../layout-tree";
import type { WorkspaceStoreState } from "../types";
import { createTabsSlice } from "./tabs-slice";

function createStore() {
  return create<WorkspaceStoreState>()(
    immer(
      (...args) =>
        ({
          activeTabId: null,
          currentChatId: null,
          chatDrafts: {},
          chatDraftAttachments: {},
          ...createTabsSlice(...args),
        }) as WorkspaceStoreState,
    ),
  );
}

let store: ReturnType<typeof createStore>;
const state = () => store.getState();
const openItems = () => state().tabs.map((tab) => getFocusedPane(tab).itemId);
const activeItem = () => {
  const tab = state().tabs.find((candidate) => candidate.id === state().activeTabId);
  return tab ? getFocusedPane(tab).itemId : null;
};
const tabOf = (itemId: string) =>
  state().tabs.find((tab) => getPanes(tab.layout).some((pane) => pane.itemId === itemId))!;
const setPreferences = (preferences: Partial<GlobalChatSettings>) =>
  queryClient.setQueryData(queryKeys.settings.globalChat(), preferences);

beforeEach(() => {
  store = createStore();
  queryClient.removeQueries({ queryKey: queryKeys.settings.globalChat() });
});

describe("opening with a click", () => {
  it("reuses one preview tab and leaves kept tabs alone", () => {
    state().openTab({ type: "chat", itemId: "kept" });
    state().openItem("a", "chat");
    state().openItem("b", "chat");

    expect(openItems()).toEqual(["kept", "b"]);
    expect(activeItem()).toBe("b");
    expect(tabOf("kept").preview).toBeUndefined();
    expect(tabOf("b").preview).toBe(true);
  });

  it("switches to an item open in another tab instead of duplicating it", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openTab({ type: "chat", itemId: "b" });
    state().openItem("a", "chat");

    expect(openItems()).toEqual(["a", "b"]);
    expect(activeItem()).toBe("a");
  });

  it("promotes on the second click of a double-click", () => {
    state().openItem("a", "chat");
    state().openTab({ type: "chat", itemId: "a" });
    state().openItem("b", "chat");

    expect(openItems()).toEqual(["a", "b"]);
    expect(tabOf("a").preview).toBeUndefined();
  });

  it("never previews terminals", () => {
    state().openItem("term", "terminal");
    state().openItem("a", "chat");

    expect(openItems()).toEqual(["term", "a"]);
    expect(tabOf("term").preview).toBeUndefined();
  });

  it("does not disturb a split when clicking another item", () => {
    state().openTab({ type: "chat", itemId: "a" });
    const tab = state().tabs[0];
    state().splitPane(tab.id, tab.focusedPaneId, "b", "chat", "right");
    state().openItem("c", "chat");

    expect(state().tabs).toHaveLength(2);
    expect(getPanes(state().tabs[0].layout)).toHaveLength(2);
    expect(activeItem()).toBe("c");
  });

  it("opens kept tabs under the new-tab setting", () => {
    setPreferences({ tabOpenBehavior: "new-tab" });
    state().openItem("a", "chat");
    state().openItem("b", "chat");

    expect(openItems()).toEqual(["a", "b"]);
    expect(state().tabs.some((tab) => tab.preview)).toBe(false);
  });

  it("replaces the focused pane under the current-tab setting, unless asked for a new tab", () => {
    setPreferences({ tabOpenBehavior: "current-tab" });
    state().openItem("a", "chat");
    state().openItem("b", "chat");
    expect(openItems()).toEqual(["b"]);

    state().openItem("c", "chat", { newTab: true });
    expect(openItems()).toEqual(["b", "c"]);
  });
});

describe("keeping a preview tab", () => {
  it("keeps it when the item is engaged with", () => {
    state().openItem("a", "chat");
    state().keepItem("a");
    state().openItem("b", "chat");

    expect(openItems()).toEqual(["a", "b"]);
  });

  it("keeps it when split or dragged", () => {
    state().openItem("a", "chat");
    const tab = state().tabs[0];
    state().splitPane(tab.id, tab.focusedPaneId, "b", "chat", "right");
    expect(state().tabs[0].preview).toBeUndefined();

    state().openItem("c", "chat");
    state().moveTab(tabOf("c").id, 0);
    expect(tabOf("c").preview).toBeUndefined();
  });
});

describe("moving between tabs and splits", () => {
  const paneItems = (itemId: string) => getPanes(tabOf(itemId).layout).map((pane) => pane.itemId);
  beforeEach(() => {
    for (const itemId of ["a", "b", "c"]) state().openTab({ type: "chat", itemId });
  });

  it("moves a tab beside the open item, focuses it and removes its tab", () => {
    const target = tabOf("c");
    state().mergeTab(tabOf("a").id, target.id, target.focusedPaneId, "left");

    expect(state().tabs).toHaveLength(2);
    expect(paneItems("c")).toEqual(["a", "c"]);
    expect(activeItem()).toBe("a");
    expect(state().currentChatId).toBe("a");
    expect(state().tabHistory).not.toContain("a");
    expect(state().closedTabs).toEqual([]);
  });

  it("keeps the pane, so an unsent new tab keeps its text", () => {
    state().openNewTab();
    const pane = getFocusedPane(state().tabs.find((tab) => tab.id === state().activeTabId)!);
    const target = tabOf("a");
    state().mergeTab(tabOf(pane.itemId).id, target.id, target.focusedPaneId, "right");

    expect(getPanes(tabOf("a").layout)[1]).toEqual(pane);
  });

  it("moves a split whole, without showing an item twice", () => {
    const source = tabOf("a");
    state().splitPane(source.id, source.focusedPaneId, "x", "chat", "right");
    state().splitPane(source.id, source.focusedPaneId, "c", "chat", "right");
    const target = state().tabs.at(-1)!;
    state().mergeTab(source.id, target.id, target.focusedPaneId, "bottom");

    expect(
      getPanes(state().tabs.at(-1)!.layout)
        .map((pane) => pane.itemId)
        .sort(),
    ).toEqual(["a", "c", "x"]);
  });

  it("does not merge a tab into itself", () => {
    const tab = tabOf("a");
    state().mergeTab(tab.id, tab.id, tab.focusedPaneId, "right");
    expect(openItems()).toEqual(["a", "b", "c"]);
  });

  it("moves a pane into a tab of its own, next to the split it left", () => {
    const tab = tabOf("a");
    state().splitPane(tab.id, tab.focusedPaneId, "x", "chat", "right");
    state().detachPane(tab.id, getFocusedPane(tabOf("x")).id);

    expect(openItems()).toEqual(["a", "x", "b", "c"]);
    expect(activeItem()).toBe("x");
  });

  it("leaves a pane that is alone in its tab", () => {
    const tab = tabOf("a");
    state().detachPane(tab.id, tab.focusedPaneId);
    expect(openItems()).toEqual(["a", "b", "c"]);
  });
});

describe("tab placement", () => {
  it("inserts next to the active tab by default", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openTab({ type: "chat", itemId: "b" });
    state().selectTab(tabOf("a").id);
    state().openTab({ type: "chat", itemId: "c" });

    expect(openItems()).toEqual(["a", "c", "b"]);
  });

  it("appends under the end setting", () => {
    setPreferences({ tabInsertPosition: "end" });
    state().openTab({ type: "chat", itemId: "a" });
    state().openTab({ type: "chat", itemId: "b" });
    state().selectTab(tabOf("a").id);
    state().openTab({ type: "chat", itemId: "c" });

    expect(openItems()).toEqual(["a", "b", "c"]);
  });
});

describe("closing", () => {
  const openThree = () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openTab({ type: "chat", itemId: "b" });
    state().openTab({ type: "chat", itemId: "c" });
    state().selectTab(tabOf("a").id);
    state().selectTab(tabOf("b").id);
  };

  it("returns to the last used tab by default", () => {
    openThree();
    state().closeTab(tabOf("b").id);
    expect(activeItem()).toBe("a");
  });

  it("goes to the neighbor under the adjacent setting", () => {
    setPreferences({ tabCloseFocus: "adjacent" });
    openThree();
    state().closeTab(tabOf("b").id);
    expect(activeItem()).toBe("c");
  });

  it("keeps the active tab when closing a background one", () => {
    openThree();
    state().closeTab(tabOf("c").id);
    expect(activeItem()).toBe("b");
  });

  it("clears the selection when the last tab closes", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().closeTab(tabOf("a").id);
    expect(state().activeTabId).toBeNull();
    expect(state().currentChatId).toBeNull();
  });

  it("reopens closed tabs in place, newest first, without duplicates", () => {
    openThree();
    state().closeTab(tabOf("b").id);
    state().closeTab(tabOf("a").id);

    state().reopenClosedTab();
    expect(openItems()).toEqual(["a", "c"]);

    state().openTab({ type: "chat", itemId: "b" });
    state().reopenClosedTab();
    expect(openItems()).toEqual(["a", "b", "c"]);
  });

  it("does not reopen tabs whose item was deleted", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().closeTab(tabOf("a").id);
    state().removeTabsByItemIds(["a"]);
    state().reopenClosedTab();

    expect(state().tabs).toHaveLength(0);
  });
});

describe("new tab", () => {
  const typeIn = (itemId: string) =>
    store.setState((draft) => {
      draft.chatDrafts[itemId] = "Once upon a time";
    });

  it("goes to the blank one already open instead of opening another", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openNewTab();
    const newTab = activeItem()!;
    state().openTab({ type: "chat", itemId: "a" });
    state().openNewTab();
    state().openNewTab({ folderId: "folder" });

    expect(openItems()).toEqual(["a", newTab]);
    expect(activeItem()).toBe(newTab);
    expect(getFocusedPane(tabOf(newTab))).toMatchObject({ itemType: "new", folderId: "folder" });
  });

  it("opens another when the first has text in it", () => {
    state().openNewTab();
    const first = activeItem()!;
    typeIn(first);
    state().openNewTab();

    expect(state().tabs).toHaveLength(2);
    expect(activeItem()).not.toBe(first);
  });

  it.each(["preview", "new-tab", "current-tab"] as const)(
    "is replaced by what opens while it is blank and in front (%s)",
    (tabOpenBehavior) => {
      setPreferences({ tabOpenBehavior });
      state().openNewTab();
      state().openItem("a", "chat");
      expect(openItems()).toEqual(["a"]);
    },
  );

  it.each(["preview", "new-tab", "current-tab"] as const)(
    "keeps its text when something else opens (%s)",
    (tabOpenBehavior) => {
      setPreferences({ tabOpenBehavior });
      state().openNewTab();
      const newTab = activeItem()!;
      typeIn(newTab);
      state().openItem("a", "chat");
      state().selectTab(tabOf(newTab).id);
      state().openItemInFocusedPane("b", "markdown");

      expect(openItems()).toContain(newTab);
      expect(openItems()).toHaveLength(3);
    },
  );

  it("is not blank once it has a system prompt", () => {
    state().openNewTab();
    const newTab = activeItem()!;
    useNewTabSettingsStore.getState().update(newTab, { modelConfig: { temperature: 0.5 } });
    useNewTabSettingsStore.getState().update(newTab, {
      systemPrompt: "You are a pirate.",
      modelConfig: { reasoningEffort: "high" },
    });
    state().openItem("a", "chat");

    expect(openItems()).toEqual([newTab, "a"]);
    expect(useNewTabSettingsStore.getState().byId[newTab]?.modelConfig).toEqual({
      temperature: 0.5,
      reasoningEffort: "high",
    });
  });

  it("becomes the chat it made, in place, and forgets its draft", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openNewTab();
    const newTab = activeItem()!;
    const tabId = state().activeTabId;
    typeIn(newTab);
    state().fillNewTab(newTab, { type: "chat", itemId: "made" });

    expect(state().activeTabId).toBe(tabId);
    expect(state().currentChatId).toBe("made");
    expect(tabOf("made").preview).toBeUndefined();
    expect(state().chatDrafts).toEqual({});
  });

  it("does not pull back someone who moved to another tab while it was made", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openNewTab();
    const newTab = activeItem()!;
    typeIn(newTab);
    state().openTab({ type: "chat", itemId: "a" });
    state().fillNewTab(newTab, { type: "chat", itemId: "made" });

    expect(activeItem()).toBe("a");
    expect(openItems()).toEqual(["a", "made"]);
  });

  it("comes back with its text after closing, but not when it was blank", () => {
    state().openTab({ type: "chat", itemId: "a" });
    state().openNewTab();
    state().closeTab(state().activeTabId!);
    expect(state().closedTabs).toHaveLength(0);

    state().openNewTab();
    const newTab = activeItem()!;
    typeIn(newTab);
    state().closeTab(state().activeTabId!);
    state().reopenClosedTab();

    expect(activeItem()).toBe(newTab);
    expect(state().chatDrafts[newTab]).toBe("Once upon a time");
  });

  it("takes over what was typed on the page without tabs", () => {
    typeIn("new:home");
    state().openNewTab();
    expect(openItems()).toEqual(["new:home"]);
  });
});
