// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { DynamicToolUIPart } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useWorkspaceStore } from "@/features/workspace/store";
import { subscribeToChatTreeChanges } from "../items/item-title-events";
import { ToolCallMarker } from "./tool-call-marker";

const { moveItem, updateTitle } = vi.hoisted(() => ({
  moveItem: vi.fn(),
  updateTitle: vi.fn(),
}));

vi.mock("@/api/items", () => ({ itemsApi: { move: moveItem, updateTitle } }));
vi.mock("@/features/chat/chat-context", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/chat/chat-context")>()),
  useChatRespondToToolApproval: () => vi.fn(),
}));
vi.mock("./tool-approval-actions", () => ({
  useToolApprovalActions: () => ({ allowToolForChat: vi.fn(), allowAllForChat: vi.fn() }),
}));
vi.mock("@/features/markdown/markdown-session", () => ({
  flushOpenMarkdownEditors: () => Promise.resolve(),
}));

const base = { type: "dynamic-tool", toolName: "terminalRun", toolCallId: "call-1" } as const;
const input = { command: "pnpm test" };

function renderPart(part: DynamicToolUIPart, isAnimating = true) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToolCallMarker isAnimating={isAnimating} parts={[part]} toolName={part.toolName} />
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe("ToolCallMarker", () => {
  it("names an MCP tool and its server when it asks", () => {
    renderPart({
      type: "dynamic-tool",
      toolName: "mcp_notes_abc123_delete_note",
      toolCallId: "call-1",
      toolMetadata: { serverName: "Field Notes", toolName: "delete_note", title: "Delete note" },
      state: "approval-requested",
      input: { id: "note-1" },
      approval: { id: "approval-1" },
    });
    expect(screen.getByText("Use “Delete note” from Field Notes?")).toBeTruthy();
    expect(screen.getByText(/note-1/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Allow for this chat" })).toBeTruthy();
  });

  it("doesn't refresh the sidebar for a tree change already in the transcript", () => {
    // Rows mount on every chat open and their effects re-run on every tab switch, so
    // announcing from here blanked the sidebar each time. Main reports the change instead.
    useWorkspaceStore.setState({ workspace: { id: "workspace-1" } as never });
    const onTreeChanged = vi.fn();
    const unsubscribe = subscribeToChatTreeChanges(onTreeChanged);

    renderPart(
      {
        type: "dynamic-tool",
        toolName: "hanokiRenameItem",
        toolCallId: "call-1",
        state: "output-available",
        input: {},
        output: {},
      },
      false,
    );

    expect(onTreeChanged).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("marks a call in progress as a running line", () => {
    renderPart({ ...base, state: "input-available", input });

    const title = screen.getByText("Running pnpm test…");
    expect(title.closest("[data-slot=trace-line]")?.getAttribute("data-status")).toBe("running");
  });

  it("stops the running state when the stream ended before the call finished", () => {
    renderPart({ ...base, state: "input-available", input }, false);

    expect(screen.getByText("Stopped before finishing")).toBeDefined();
    expect(screen.queryByText("Running pnpm test…")).toBeNull();
  });

  it("keeps a command's raw output behind the technical details popover", async () => {
    renderPart({
      ...base,
      state: "output-available",
      input,
      output: { exitCode: 1, stdout: "1 test failed" },
    });

    expect(screen.getByText("Finished with a problem")).toBeDefined();
    expect(screen.queryByText("1 test failed")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Technical details" }));

    expect(await screen.findByText("1 test failed")).toBeDefined();
  });

  it("names the file that was searched and keeps what was found behind details", async () => {
    renderPart({
      ...base,
      toolName: "terminalReadFile",
      state: "output-available",
      input: { path: "/Users/ana/Downloads/report.pdf", search: "ferry" },
      output: { path: "/Users/ana/Downloads/report.pdf", matches: [{ text: "The ferry leaves" }] },
    });

    expect(screen.getByText("Searched ~/Downloads/report.pdf for “ferry”")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Technical details" }));
    expect(await screen.findByText("The ferry leaves")).toBeDefined();
  });

  it("shows a rename as old and new name, and reverts to the old name", async () => {
    updateTitle.mockResolvedValue({});
    renderPart({
      ...base,
      toolName: "hanokiRenameItem",
      state: "output-available",
      input: { kind: "chat", id: "chat-1", newName: "New title" },
      output: {
        before: { kind: "chat", id: "chat-1", name: "Old title" },
        after: { kind: "chat", id: "chat-1", name: "New title" },
      },
    });

    expect(screen.queryByText("Old title")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Renamed to/ }));

    expect(screen.getByText("Old title")).toBeDefined();
    expect(screen.getByText("New title")).toBeDefined();
    expect(screen.getByRole("button", { name: "Open" })).toBeDefined();
    expect(screen.queryByText(/"id"/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Revert" }));

    await waitFor(() => expect(updateTitle).toHaveBeenCalledWith("chat-1", "Old title"));
  });

  it("moves items back to the folders they came from", async () => {
    moveItem.mockResolvedValue({});
    renderPart({
      ...base,
      toolName: "hanokiMoveItems",
      state: "output-available",
      input: {},
      output: {
        destinationFolderId: "folder-2",
        moved: [{ kind: "chat", id: "chat-1", name: "Draft", previousFolderId: "folder-1" }],
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Moved/ }));
    fireEvent.click(screen.getByRole("button", { name: "Revert" }));

    await waitFor(() => expect(moveItem).toHaveBeenCalledWith("chat-1", "folder-1"));
  });

  it("offers no revert for a move made before origins were recorded", () => {
    renderPart({
      ...base,
      toolName: "hanokiMoveItems",
      state: "output-available",
      input: {},
      output: { destinationFolderId: null, moved: [{ kind: "chat", id: "c", name: "Draft" }] },
    });

    fireEvent.click(screen.getByRole("button", { name: /Moved/ }));

    expect(screen.getByText("to the top level")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Revert" })).toBeNull();
  });

  it("folds repeated calls into one counted row that lists each result", () => {
    const rename = (id: string, from: string, to: string): DynamicToolUIPart => ({
      ...base,
      toolName: "hanokiRenameItem",
      toolCallId: id,
      state: "output-available",
      input: { kind: "chat", id, newName: to },
      output: {
        before: { kind: "chat", id, name: from },
        after: { kind: "chat", id, name: to },
      },
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <ToolCallMarker
          isAnimating={false}
          parts={[rename("a", "One", "Uno"), rename("b", "Two", "Dos")]}
          toolName="hanokiRenameItem"
        />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Renamed 2 chats/ }));

    expect(screen.getByText("Uno")).toBeDefined();
    expect(screen.getByText("Dos")).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Revert" })).toHaveLength(2);
  });

  it("shows a failed call as an error with its message", () => {
    renderPart({ ...base, state: "output-error", input, errorText: "spawn ENOENT" });

    const trigger = screen.getByRole("button", { name: /Command failed/ });
    expect(trigger.querySelector("[data-slot=trace-line]")?.getAttribute("data-status")).toBe(
      "error",
    );

    fireEvent.click(trigger);

    expect(screen.getByText("spawn ENOENT")).toBeDefined();
  });

  it("shows the path and what changes before a file is edited", () => {
    renderPart({
      type: "dynamic-tool",
      toolName: "terminalEditFile",
      toolCallId: "call-1",
      state: "approval-requested",
      input: {
        path: "/Users/ana/draft.md",
        edits: [{ oldText: "The sea was calm.", newText: "The sea was grey." }],
      },
      approval: { id: "approval-1" },
    });

    expect(screen.getByText("Edit a file on your computer?")).toBeDefined();
    expect(screen.getByText("~/draft.md")).toBeDefined();
    expect(screen.getByText("calm").tagName).toBe("DEL");
    expect(screen.getByText("grey").tagName).toBe("INS");
  });
});
