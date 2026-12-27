// @vitest-environment jsdom
import "../../../../packages/ui/src/lib/jsdom.test-setup";

import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ChatTreeFolderNode,
  ChatTreeSnapshot,
  ItemInfo,
  ItemType,
  TextSearchMatch,
} from "@shared/ipc";

const getTree = vi.fn<() => Promise<ChatTreeSnapshot>>();
const searchText = vi.fn<(...args: unknown[]) => Promise<TextSearchMatch[]>>();
const requestMessageReveal = vi.fn();

vi.mock("@/api/chat-tree", () => ({
  chatTreeApi: { getTree, searchText, setUiState: async () => ({}) },
}));
vi.mock("@/api/workspaces", () => ({
  workspaceApi: { getActive: async () => ({}), updateSettings: async () => ({}) },
}));
vi.mock("@/api/items", () => ({ itemsApi: { get: async () => ({}) } }));

vi.mock("@/features/chat/message-reveal", () => ({ requestMessageReveal }));

const { queryClient } = await import("@/lib/query-client");
const { useShellPreferences } = await import("@/features/shell/shell-store");
const { useWorkspaceStore } = await import("@/features/workspace/store");
const { subscribeSidebarFolderReveal } = await import("@/features/chat/sidebar-reveal");
const { SearchDialog } = await import("./search-dialog");

const WORKSPACE_ID = "workspace-1";

function item(type: ItemType, id: string, title: string, updatedAt: number): ItemInfo {
  // SAFETY: search reads the fields every item type shares, never `data`.
  return {
    type,
    id,
    title,
    updatedAt,
    createdAt: 1,
    workspaceId: WORKSPACE_ID,
    folderId: null,
    data: {},
    metadata: {},
    extensions: {},
  } as unknown as ItemInfo;
}

function folder(
  id: string,
  name: string,
  items: ItemInfo[],
  folders: ChatTreeFolderNode[] = [],
): ChatTreeFolderNode {
  return {
    id,
    name,
    items,
    folders,
    workspaceId: WORKSPACE_ID,
    parentId: null,
    createdAt: 1,
    updatedAt: 1,
  };
}

const SNAPSHOT: ChatTreeSnapshot = {
  workspaceId: WORKSPACE_ID,
  rootItems: [
    item("chat", "chat-1", "Letter to Hana", 50),
    item("markdown", "note-1", "Winter reading", 40),
    item("terminal", "terminal-1", "Backups", 30),
  ],
  rootFolders: [
    folder(
      "folder-1",
      "Stories",
      [item("workflow", "workflow-1", "Proofread", 20)],
      [folder("folder-2", "Winter", [item("markdown", "note-2", "First snow", 10)])],
    ),
  ],
};

const openItem = vi.fn();
const openTab = vi.fn();
const initialWorkspace = useWorkspaceStore.getState();

const field = () => screen.getByRole("combobox", { name: "Search" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const names = () =>
  screen.queryAllByRole("option").map((option) => option.getAttribute("title") ?? "");
const highlighted = () =>
  screen.getAllByRole("option").find((option) => option.hasAttribute("data-highlighted"))?.title;

async function openSearch() {
  render(
    <QueryClientProvider client={queryClient}>
      <SearchDialog />
    </QueryClientProvider>,
  );
  await act(async () => useShellPreferences.setState({ searchOpen: true }));
  await screen.findByRole("option", { name: /Letter to Hana/ });
}

beforeEach(() => {
  getTree.mockResolvedValue(SNAPSHOT);
  searchText.mockResolvedValue([
    { itemId: "chat-1", messageId: "message-1", excerpt: "…the harbour wall", ranges: [[5, 12]] },
    { itemId: "note-2", messageId: null, excerpt: "A harbour", ranges: [[2, 9]] },
  ]);
  useShellPreferences.setState({ searchOpen: false, leftOpen: false });
  useWorkspaceStore.setState({
    ...initialWorkspace,
    // SAFETY: search reads only the workspace's id.
    workspace: { id: WORKSPACE_ID } as typeof initialWorkspace.workspace,
    openItem,
    openTab,
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

describe("SearchDialog", () => {
  it("starts with every item, the most recent first, without folders", async () => {
    await openSearch();
    expect(names()).toEqual([
      "Letter to Hana",
      "Winter reading",
      "Backups",
      "Proofread",
      "First snow",
    ]);
  });

  it("finds items and folders by name, then what is inside a matching folder", async () => {
    await openSearch();
    type("wintr");
    expect(names()).toEqual(["Winter reading", "Winter", "First snow"]);
  });

  it("lists partial matches only when nothing matches every word", async () => {
    await openSearch();
    type("winter reading");
    expect(names()).toEqual(["Winter reading"]);
    type("winter zzzz");
    expect(names()).toContain("Winter reading");
  });

  it("opens the best match with Enter and closes", async () => {
    await openSearch();
    type("proof");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(openItem).toHaveBeenCalledWith("workflow-1", "workflow");
    expect(useShellPreferences.getState().searchOpen).toBe(false);
  });

  it("highlights the best match again after each letter", async () => {
    await openSearch();
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(highlighted()).toBe("Winter reading");
    type("r");
    expect(highlighted()).toBe(names()[0]);
  });

  it("opens in a new tab with ⌘↵", async () => {
    await openSearch();
    type("snow");
    fireEvent.keyDown(field(), { key: "Enter", metaKey: true });
    expect(openTab).toHaveBeenCalledWith({ type: "markdown", itemId: "note-2" });
    expect(openItem).not.toHaveBeenCalled();
  });

  it("filters with Tab, and leads back from a filter without matches", async () => {
    await openSearch();
    type("winter");
    const filters = within(screen.getByRole("group", { name: "Show" }));
    fireEvent.keyDown(field(), { key: "Tab" });
    fireEvent.keyDown(field(), { key: "Tab" });
    expect(filters.getByRole("button", { name: "Notes", pressed: true })).toBeTruthy();
    expect(names()).toEqual(["Winter reading", "First snow"]);
    fireEvent.keyDown(field(), { key: "Tab", shiftKey: true });
    expect(names()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Show everything" }));
    expect(names()).toHaveLength(3);
  });

  it("shows a folder in the library, opening the sidebar", async () => {
    const reveal = vi.fn();
    const unsubscribe = subscribeSidebarFolderReveal(reveal);
    await openSearch();
    type("winter");
    fireEvent.click(screen.getByRole("option", { name: /^Folder\s*Winter/ }));
    expect(reveal).toHaveBeenCalledWith({ folderId: "folder-2", ancestorFolderIds: ["folder-1"] });
    expect(useShellPreferences.getState().leftOpen).toBe(true);
    unsubscribe();
  });

  it("says when nothing matches", async () => {
    await openSearch();
    type("qqqqq");
    expect(screen.getByText("Nothing called “qqqqq”")).toBeTruthy();
  });

  it("⌘K opens and closes it", async () => {
    await openSearch();
    await act(async () => fireEvent.keyDown(document, { key: "k", metaKey: true, ctrlKey: false }));
    const closedWithMeta = !useShellPreferences.getState().searchOpen;
    if (!closedWithMeta) {
      await act(async () => fireEvent.keyDown(document, { key: "k", ctrlKey: true }));
    }
    expect(useShellPreferences.getState().searchOpen).toBe(false);
  });

  it("looks at names only until asked to look inside", async () => {
    await openSearch();
    type("harbour");
    expect(names()).toEqual([]);
    expect(searchText).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Look inside text" }));
    const chat = await screen.findByRole("option", { name: /Letter to Hana.*the harbour wall/ });
    expect(names()).toEqual(["Letter to Hana", "First snow"]);
    expect(within(chat).getByText("harbour").tagName).toBe("MARK");
    expect(searchText).toHaveBeenCalledWith(WORKSPACE_ID, "harbour", null);
  });

  it("⌘F switches, keeping only the filters with text inside", async () => {
    await openSearch();
    fireEvent.keyDown(field(), { key: "Tab", shiftKey: true });
    fireEvent.keyDown(field(), { key: "f", metaKey: true });
    const filters = within(screen.getByRole("group", { name: "Show" }));
    expect(filters.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Everything",
      "Chats",
      "Notes",
    ]);
    expect(filters.getByRole("button", { name: "Everything", pressed: true })).toBeTruthy();
    fireEvent.keyDown(field(), { key: "f", metaKey: true });
    expect(names()).toContain("Backups");
  });

  it("Enter waits for the matches of what is typed, then opens at the message", async () => {
    await openSearch();
    fireEvent.keyDown(field(), { key: "f", metaKey: true });
    type("harbour");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(openItem).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(openItem).toHaveBeenCalledWith("chat-1", "chat"));
    expect(requestMessageReveal).toHaveBeenCalledWith({
      chatId: "chat-1",
      messageId: "message-1",
      word: "harbour",
      behavior: "instant",
    });
  });

  it("forgets looking inside when it closes", async () => {
    await openSearch();
    fireEvent.keyDown(field(), { key: "f", metaKey: true });
    await act(async () => useShellPreferences.setState({ searchOpen: false }));
    await act(async () => useShellPreferences.setState({ searchOpen: true }));
    expect(screen.getByRole("button", { name: "Inside text", pressed: false })).toBeTruthy();
  });
});
