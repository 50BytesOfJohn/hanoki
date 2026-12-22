import { describe, expect, it, vi } from "vitest";

import {
  createItemPane,
  createItemTab,
  createNewTab,
  insertPane,
} from "../workspace/store/layout-tree";
import { selectHasRightSidebar } from "./right-sidebar";

// The selector only reads state; loading the real store would reach for the window and the database.
vi.mock("../workspace/store", () => ({ useWorkspaceStore: vi.fn() }));

const inFront = (tab: ReturnType<typeof createItemTab>) =>
  selectHasRightSidebar({ tabs: [tab], activeTabId: tab.id });

describe("selectHasRightSidebar", () => {
  it("is there for chats, new tabs and the page without tabs", () => {
    expect(inFront(createItemTab("a", "chat"))).toBe(true);
    expect(inFront(createNewTab("new:1", null))).toBe(true);
    expect(selectHasRightSidebar({ tabs: [], activeTabId: null })).toBe(true);
  });

  it.each(["markdown", "terminal", "workflow"] as const)("has nothing for a %s", (type) => {
    expect(inFront(createItemTab("a", type))).toBe(false);
  });

  it("stays for a note split with a chat, whichever has focus", () => {
    const tab = createItemTab("note", "markdown");
    const layout = insertPane(tab.layout, tab.focusedPaneId, createItemPane("a", "chat"), "right");
    expect(inFront({ ...tab, layout })).toBe(true);
  });
});
