// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatInfo, ChatSettings, McpServerInfo } from "@shared/ipc";
import { DEFAULT_TOOL_DEFAULTS } from "@shared/chat/tool-groups";
import { queryKeys } from "@/queries/keys";
import { ToolsSidebar } from "./tools-sidebar";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  forgetAllowedTools: vi.fn(),
  openSettings: vi.fn(),
  isLocked: false,
}));
vi.mock("@/features/settings/settings-address", () => ({
  useSettingsNavigation: () => ({ open: mocks.openSettings }),
}));
vi.mock("@/features/chat/chat-context", () => ({
  useChatId: () => "chat",
  useChatIsInteractionLocked: () => mocks.isLocked,
}));
vi.mock("@/mutations/chats", () => ({
  useUpdateChatSettings: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("./tool-approval-actions", () => ({
  useToolApprovalActions: () => ({
    allowAllForChat: vi.fn(),
    askBeforeActions: vi.fn(),
    forgetAllowedTools: mocks.forgetAllowedTools,
    isSaving: false,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isLocked = false;
});
afterEach(cleanup);

function renderPanel(settings: Partial<ChatSettings> = {}, mcpServers: McpServerInfo[] = []) {
  const chat: ChatInfo = {
    type: "chat",
    id: "chat",
    workspaceId: "workspace",
    folderId: null,
    title: "Chat",
    data: { settings: { modelId: "model", ...settings } },
    metadata: {},
    extensions: {},
    createdAt: 0,
    updatedAt: 0,
  };
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(queryKeys.chats.byId(chat.id), chat);
  client.setQueryData(queryKeys.settings.tools(), { defaults: DEFAULT_TOOL_DEFAULTS });
  client.setQueryData(queryKeys.mcpServers.list(), mcpServers);
  return render(
    <QueryClientProvider client={client}>
      <ToolsSidebar />
    </QueryClientProvider>,
  );
}

const isOn = (name: string) =>
  screen.getByRole("switch", { name }).getAttribute("aria-checked") === "true";

describe("Tools and MCP", () => {
  it("shows the chat's own choices over the defaults", () => {
    renderPanel({ webEnabled: false, hanokiEnabled: true });
    expect(["Web", "Files", "Hanoki", "Terminal"].map(isOn)).toEqual([false, true, true, true]);
  });

  it.each([
    ["Web", { webEnabled: false }],
    ["Files", { filesEnabled: false }],
    ["Hanoki", { hanokiEnabled: true }],
    ["Terminal", { terminalEnabled: false }],
  ])("switches %s for this chat", (name, input) => {
    renderPanel();
    fireEvent.click(screen.getByRole("switch", { name }));
    expect(mocks.mutate).toHaveBeenCalledWith({ id: "chat", input });
  });

  it("can't be changed while the chat is locked", () => {
    mocks.isLocked = true;
    renderPanel();
    fireEvent.click(screen.getByRole("switch", { name: "Web" }));
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("offers to ask again only once something is always allowed", () => {
    renderPanel();
    expect(screen.queryByRole("button", { name: "Ask again for everything" })).toBeNull();
    cleanup();
    renderPanel({ allowedTools: ["terminalRun"] });
    fireEvent.click(screen.getByRole("button", { name: "Ask again for everything" }));
    expect(mocks.forgetAllowedTools).toHaveBeenCalled();
  });

  it("turns MCP servers on for this chat only when asked to", () => {
    const server = { url: "https://example.com/mcp", needsSignIn: false, tools: [] };
    const servers = [
      { ...server, id: "a", name: "Issues" },
      { ...server, id: "b", name: "Documents" },
    ];
    renderPanel({ mcpServerIds: ["b"] }, servers);
    expect(["Issues", "Documents"].map(isOn)).toEqual([false, true]);

    fireEvent.click(screen.getByRole("switch", { name: "Issues" }));
    expect(mocks.mutate).toHaveBeenLastCalledWith({
      id: "chat",
      input: { mcpServerIds: ["b", "a"] },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Documents" }));
    expect(mocks.mutate).toHaveBeenLastCalledWith({ id: "chat", input: { mcpServerIds: [] } });
  });

  it("leads to a server that has to be signed in to again", () => {
    const server = { id: "a", name: "Issues", url: "https://example.com/mcp", tools: [] };
    renderPanel({ mcpServerIds: ["a"] }, [{ ...server, needsSignIn: true }]);
    fireEvent.click(screen.getByRole("button", { name: "Sign in to Issues…" }));
    expect(mocks.openSettings).toHaveBeenCalledWith("tools/a");
  });

  it("says when every action runs without asking", () => {
    renderPanel({ toolApprovalMode: "allow-all" });
    expect(screen.getByText("Every action in this chat runs without asking.")).toBeTruthy();
  });
});
