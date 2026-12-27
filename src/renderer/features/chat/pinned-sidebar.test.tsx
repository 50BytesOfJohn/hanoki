// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PinnedBranchSummary } from "@shared/chat/pinned-branch";
import { queryKeys } from "@/queries/keys";
import { PinnedSidebar } from "./pinned-sidebar";

const { reveal } = vi.hoisted(() => ({ reveal: vi.fn() }));
vi.mock("@/features/chat/chat-context", () => ({ useChatId: () => "chat" }));
vi.mock("./message-reveal", () => ({ requestMessageReveal: reveal }));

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

  it("goes to a pin's message on click", () => {
    renderPanel([pin("elsewhere", "chat", "A quieter ending.")]);
    fireEvent.click(screen.getByRole("button", { name: "A quieter ending." }));
    expect(reveal).toHaveBeenCalledWith({ chatId: "chat", messageId: "elsewhere" });
  });

  it("says so when nothing is pinned", () => {
    renderPanel([]);
    expect(screen.getByText(/Nothing pinned yet/)).toBeTruthy();
  });
});
