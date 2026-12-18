// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PinnedBranchSummary } from "@shared/chat/pinned-branch";
import { queryKeys } from "@/queries/keys";
import { PinnedSidebar } from "./pinned-sidebar";

const { switchBranch } = vi.hoisted(() => ({ switchBranch: vi.fn(() => Promise.resolve()) }));
vi.mock("@/features/chat/chat-context", () => ({
  useChatId: () => "chat",
  useChatMessages: () => [{ id: "on-branch", role: "assistant", parts: [] }],
  useChatSwitchBranch: () => switchBranch,
}));

afterEach(cleanup);

function pin(messageId: string, chatId: string, textPreview: string): PinnedBranchSummary {
  return {
    messageId,
    chatId,
    chatTitle: "Chat",
    workspaceId: "workspace",
    role: "assistant",
    textPreview,
    model: null,
    provider: null,
    createdAt: 0,
    pinnedAt: 0,
  };
}

function renderPanel(pinned: PinnedBranchSummary[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(queryKeys.chats.pinnedBranches(), pinned);
  return render(
    <QueryClientProvider client={client}>
      <PinnedSidebar />
    </QueryClientProvider>,
  );
}

describe("Pinned", () => {
  it("lists this chat's pins with their text", () => {
    renderPanel([
      pin("on-branch", "chat", "The plot turns at the harbour."),
      pin("elsewhere", "chat", "A quieter ending."),
      pin("other-chat", "other", "Not in this chat."),
    ]);
    const rows = screen.getAllByRole("button");
    expect(rows.map((row) => row.textContent)).toEqual([
      "The plot turns at the harbour.",
      "A quieter ending.",
    ]);
  });

  it("switches to a pin's branch on click", () => {
    renderPanel([pin("elsewhere", "chat", "A quieter ending.")]);
    fireEvent.click(screen.getByRole("button", { name: "A quieter ending." }));
    expect(switchBranch).toHaveBeenCalledWith("elsewhere");
  });

  it("keeps you on your branch when the pin is already on it", () => {
    switchBranch.mockClear();
    renderPanel([pin("on-branch", "chat", "The plot turns at the harbour.")]);
    fireEvent.click(screen.getByRole("button", { name: "The plot turns at the harbour." }));
    expect(switchBranch).not.toHaveBeenCalled();
  });

  it("says so when nothing is pinned", () => {
    renderPanel([]);
    expect(screen.getByText(/Nothing pinned yet/)).toBeTruthy();
  });
});
