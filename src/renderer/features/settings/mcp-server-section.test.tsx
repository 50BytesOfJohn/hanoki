// @vitest-environment jsdom

import "../../../../packages/ui/src/lib/jsdom.test-setup";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { McpServerInfo } from "@shared/ipc";

const { api, go } = vi.hoisted(() => ({
  api: {
    list: vi.fn(),
    add: vi.fn(),
    signIn: vi.fn(),
    cancelSignIn: vi.fn(),
    refresh: vi.fn(),
    rename: vi.fn(),
    delete: vi.fn(),
  },
  go: vi.fn(),
}));
vi.mock("@/api/mcp-servers", () => ({ mcpServersApi: api }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go }) }));

const { Dialog, DialogContent } = await import("@hanoki/ui/components/dialog");
const { queryClient } = await import("@/lib/query-client");
const { AddMcpServerSection, McpServerSection, McpServersGroup } =
  await import("./mcp-server-section");

const notes: McpServerInfo = {
  id: "1",
  name: "Field Notes",
  url: "https://mcp.example.com/mcp",
  needsSignIn: false,
  tools: [
    { name: "list", title: "List notes", description: "Lists notes.", isReadOnly: true },
    { name: "delete", title: "Delete note", description: "", isReadOnly: false },
  ],
};

beforeEach(() => {
  api.list.mockResolvedValue([notes]);
  api.cancelSignIn.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.resetAllMocks();
});

function show(section: React.ReactNode) {
  return render(<QueryClientProvider client={queryClient}>{section}</QueryClientProvider>);
}

it("lists servers, each opening its page", async () => {
  show(<McpServersGroup />);
  fireEvent.click(await screen.findByRole("button", { name: /Field Notes/ }));
  expect(go).toHaveBeenCalledWith("tools/1");
});

it("adds a server from its address and opens its page", async () => {
  api.add.mockResolvedValue(notes);
  show(<AddMcpServerSection />);
  fireEvent.click(screen.getByRole("button", { name: "Add and sign in" }));
  expect(screen.getByRole("alert").textContent).toContain("Enter the server's address.");
  expect(api.add).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Server address"), { target: { value: notes.url } });
  fireEvent.click(screen.getByRole("button", { name: "Add and sign in" }));
  await waitFor(() => expect(go).toHaveBeenCalledWith("tools/1"));
  expect(api.add).toHaveBeenCalledWith(notes.url);
});

it("stops waiting for the browser on Cancel, without calling it an error", async () => {
  let reject: (error: Error) => void = () => {};
  api.add.mockReturnValue(new Promise((_resolve, fail) => (reject = fail)));
  show(<AddMcpServerSection />);
  fireEvent.change(screen.getByLabelText("Server address"), { target: { value: notes.url } });
  fireEvent.click(screen.getByRole("button", { name: "Add and sign in" }));
  await screen.findByText(/Finish the sign-in in your browser/);

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(api.cancelSignIn).toHaveBeenCalled();
  reject(new Error("The sign-in was cancelled."));
  await waitFor(() => expect(screen.queryByText(/Finish the sign-in/)).toBeNull());
  expect(screen.queryByRole("alert")).toBeNull();
  expect(go).not.toHaveBeenCalled();
});

it("stops waiting for the browser when the page is left", async () => {
  api.add.mockReturnValue(new Promise(() => {}));
  const { unmount } = show(<AddMcpServerSection />);
  fireEvent.change(screen.getByLabelText("Server address"), { target: { value: notes.url } });
  fireEvent.click(screen.getByRole("button", { name: "Add and sign in" }));
  await screen.findByText(/Finish the sign-in in your browser/);
  unmount();
  expect(api.cancelSignIn).toHaveBeenCalled();
});

it("says what went wrong without the technical prefix", async () => {
  api.signIn.mockRejectedValue(
    new Error("Error invoking remote method 'mcpServers:signIn': AppError: It is closed."),
  );
  show(<McpServerSection serverId="1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Sign in again" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("It is closed.");
  expect(alert.textContent).not.toContain("remote method");
});

it("shows which tools ask first", async () => {
  show(<McpServerSection serverId="1" />);
  expect(await screen.findByText("List notes")).toBeTruthy();
  expect(screen.getByText("Read-only")).toBeTruthy();
  expect(screen.getByText("Asks first")).toBeTruthy();
});

it("removes a server once the question has closed, and Settings comes back", async () => {
  api.delete.mockImplementation(async () => {
    api.list.mockResolvedValue([]);
  });
  show(
    <Dialog open>
      <DialogContent aria-label="Settings">
        <McpServerSection serverId="1" />
      </DialogContent>
    </Dialog>,
  );
  const settings = screen.getByRole("dialog", { name: "Settings" });
  fireEvent.click(await screen.findByRole("button", { name: "Remove…" }));
  const question = await screen.findByRole("alertdialog");
  expect(settings.hasAttribute("data-nested-open")).toBe(true);

  fireEvent.click(within(question).getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(go).toHaveBeenCalledWith("tools"));
  expect(api.delete).toHaveBeenCalledWith("1");
  await waitFor(() => expect(screen.queryByText("Field Notes")).toBeNull());
  expect(settings.hasAttribute("data-nested-open")).toBe(false);
});

it("keeps a server when the question is cancelled, and says when removing fails", async () => {
  api.delete.mockRejectedValue(new Error("The database is busy."));
  show(<McpServerSection serverId="1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove…" }));
  fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(api.delete).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Remove…" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  expect(await screen.findByText("The database is busy.")).toBeTruthy();
  expect(go).not.toHaveBeenCalled();
});
