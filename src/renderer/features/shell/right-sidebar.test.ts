import { describe, expect, it, vi } from "vitest";

import {
  createItemPane,
  createItemTab,
  createNewTab,
  insertPane,
} from "../workspace/store/layout-tree";
import { selectRightSidebarKind, selectRightSidebarPaneId } from "./right-sidebar";

// The selector only reads state; loading the real store would reach for the window and the database.
vi.mock("../workspace/store", () => ({ useWorkspaceStore: vi.fn() }));

const inFront = (tab: ReturnType<typeof createItemTab>) => ({ tabs: [tab], activeTabId: tab.id });

describe("right sidebar", () => {
  it("shows a chat's panels for chats, new tabs and the page without tabs", () => {
    expect(selectRightSidebarKind(inFront(createItemTab("a", "chat")))).toBe("chat");
    expect(selectRightSidebarKind(inFront(createNewTab("new:1", null)))).toBe("chat");
    expect(selectRightSidebarKind({ tabs: [], activeTabId: null })).toBe("chat");
  });

  it("shows a note's panel for a note", () => {
    const tab = createItemTab("a", "markdown");
    expect(selectRightSidebarKind(inFront(tab))).toBe("note");
    expect(selectRightSidebarPaneId(inFront(tab))).toBe(tab.focusedPaneId);
  });

  it.each(["terminal", "workflow"] as const)("has nothing for a %s", (type) => {
    expect(selectRightSidebarKind(inFront(createItemTab("a", type)))).toBeNull();
  });

  it("follows focus between a note and a chat", () => {
    const tab = createItemTab("note", "markdown");
    const chat = createItemPane("a", "chat");
    const layout = insertPane(tab.layout, tab.focusedPaneId, chat, "right");
    expect(selectRightSidebarKind(inFront({ ...tab, layout }))).toBe("note");
    expect(selectRightSidebarKind(inFront({ ...tab, layout, focusedPaneId: chat.id }))).toBe(
      "chat",
    );
  });

  it("stays with the note while a terminal beside it has focus", () => {
    const tab = createItemTab("note", "markdown");
    const terminal = createItemPane("t", "terminal");
    const layout = insertPane(tab.layout, tab.focusedPaneId, terminal, "right");
    const state = inFront({ ...tab, layout, focusedPaneId: terminal.id });
    expect(selectRightSidebarPaneId(state)).toBe(tab.focusedPaneId);
  });
});
