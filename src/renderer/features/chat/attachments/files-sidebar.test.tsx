// @vitest-environment jsdom

import "../../../../../packages/ui/src/lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toAttachmentUrl } from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { useShellPreferences } from "@/features/shell/shell-store";
import { FilesSidebar } from "./files-sidebar";

const mocks = vi.hoisted(() => ({
  branch: { key: "", messages: [] as HanokiUiMessage[] },
  all: [] as HanokiUiMessage[],
  allError: null as Error | null,
  editing: null as string | null,
  reveal: vi.fn(),
  open: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/features/chat/chat-context", () => ({
  useChatId: () => "chat",
  useChatFileMessages: () => mocks.branch,
  useChatIsHistoryLoading: () => false,
  useChatIsInteractionLocked: () => false,
  useChatEditingMessageId: () => mocks.editing,
}));
vi.mock("../message-reveal", () => ({ requestMessageReveal: mocks.reveal }));
vi.mock("@/api/messages", () => ({
  messagesApi: {
    listAllMessages: () =>
      mocks.allError ? Promise.reject(mocks.allError) : Promise.resolve(mocks.all),
  },
}));
vi.mock("@/api/attachments", () => ({ attachmentsApi: { openAttachment: mocks.open } }));

function message(id: string, digit: string, filename: string): HanokiUiMessage {
  const file = { url: toAttachmentUrl(digit.repeat(64)), mediaType: "application/pdf", filename };
  return { id, role: "user", parts: [{ type: "file", ...file }] };
}

const onAddFile = vi.fn();
const renderPanel = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FilesSidebar onAddFile={onAddFile} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  const plan = message("m1", "a", "Plan.pdf");
  mocks.branch = { key: "m1", messages: [plan] };
  mocks.all = [plan, message("m2", "b", "Draft.pdf")];
  mocks.allError = null;
  mocks.editing = null;
  useShellPreferences.setState({ filesFromAllBranches: false });
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("Files", () => {
  it("opens a file, and adds it to the message being written", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Plan.pdf" }));
    expect(mocks.open).toHaveBeenCalledWith("a".repeat(64), "Plan.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Add Plan.pdf to message" }));
    expect(onAddFile).toHaveBeenCalledWith(expect.objectContaining({ filename: "Plan.pdf" }));
  });

  it("lists other branches with the toggle, and goes to a message there", async () => {
    renderPanel();
    expect(screen.queryByText("Draft.pdf")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Files from all branches" }));
    const row = await screen.findByRole("button", { name: /^Draft\.pdf.*on another branch/ });
    fireEvent.contextMenu(row);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Go to message" }));
    expect(mocks.reveal).toHaveBeenCalledWith({ chatId: "chat", messageId: "m2" });
  });

  it("can't add while a sent message is edited", () => {
    mocks.editing = "m1";
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Add Plan.pdf to message" }));
    expect(onAddFile).not.toHaveBeenCalled();
  });

  it("says so when the branch has no files", () => {
    mocks.branch = { key: "", messages: [] };
    renderPanel();
    expect(screen.getByText("No files on this branch")).toBeTruthy();
  });

  it("shows the empty state again after turning off all branches following an error", async () => {
    mocks.branch = { key: "", messages: [] };
    mocks.allError = new Error("DB error");
    renderPanel();
    const toggle = screen.getByRole("button", { name: "Files from all branches" });
    fireEvent.click(toggle);
    expect(await screen.findByText("Files on other branches couldn't be loaded.")).toBeTruthy();
    expect(screen.queryByText("No files on this branch")).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText("No files on this branch")).toBeTruthy();
  });
});
