// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

const getItem = vi.fn(async (id: string) => ({ id, type: "chat", workspaceId: "w" }));
vi.mock("@/api/workspaces", () => ({ workspaceApi: {} }));
vi.mock("@/api/items", () => ({ itemsApi: { get: getItem } }));

const { createChatTab, createNewTab, getFocusedPane } = await import("../layout-tree");
const { dropClosedNewTabDrafts, normalizePersistedTabs } = await import("./sqlite-storage");

describe("restoring new tabs", () => {
  it("brings them back without looking for an item", async () => {
    const tabs = await normalizePersistedTabs(
      [createChatTab("a"), createNewTab("new:1", "f")],
      "w",
    );

    expect(tabs.map((tab) => getFocusedPane(tab).itemId)).toEqual(["a", "new:1"]);
    expect(getItem.mock.calls).toEqual([["a"]]);
  });

  it("keeps the drafts of open new tabs, the home page and chats", () => {
    const drafts = { "new:1": "open", "new:2": "closed", "new:home": "home", a: "chat" };
    expect(dropClosedNewTabDrafts(drafts, [createNewTab("new:1", null)])).toEqual({
      "new:1": "open",
      "new:home": "home",
      a: "chat",
    });
  });
});
