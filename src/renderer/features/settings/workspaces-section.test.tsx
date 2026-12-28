// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useShellPreferences } from "@/features/shell/shell-store";
import { queryKeys } from "@/queries/keys";
import { WorkspacesSection } from "./workspaces-section";

const { go, reorder } = vi.hoisted(() => ({ go: vi.fn(), reorder: vi.fn() }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go }) }));
vi.mock("@/api/workspaces", () => ({ workspaceApi: { list: vi.fn(), reorder } }));
vi.mock("@/features/workspace/workspace-avatar", () => ({ WorkspaceAvatar: () => null }));

const list = ["Home", "Work", "Novel", "Garden"].map((name) => ({ id: name.toLowerCase(), name }));

beforeEach(() => {
  reorder.mockResolvedValue(list);
  useShellPreferences.setState({ railWorkspaceCount: 3 });
  const client = new QueryClient();
  client.setQueryData(queryKeys.workspaces.list(), list);
  render(
    <QueryClientProvider client={client}>
      <WorkspacesSection />
    </QueryClientProvider>,
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("opens a workspace's settings", () => {
  fireEvent.click(screen.getByRole("button", { name: "Garden" }));
  expect(go).toHaveBeenCalledExactlyOnceWith("workspaces/garden");
});

it("saves a new order", async () => {
  fireEvent.keyDown(screen.getByRole("button", { name: "Garden" }), {
    key: "ArrowUp",
    altKey: true,
  });
  await waitFor(() =>
    expect(reorder).toHaveBeenCalledExactlyOnceWith(["home", "work", "garden", "novel"]),
  );
});

it("says how many are in the rail", async () => {
  expect(screen.getByText(/The first 3 are shown in the rail/)).toBeTruthy();
  useShellPreferences.setState({ railWorkspaceCount: 1 });
  expect(await screen.findByText(/The first one is shown in the rail/)).toBeTruthy();
});
