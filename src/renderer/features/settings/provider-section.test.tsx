// @vitest-environment jsdom

import "../../../../packages/ui/src/lib/jsdom.test-setup";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProviderInfo } from "@shared/ipc";

const { api, go } = vi.hoisted(() => ({
  go: vi.fn(),
  api: {
    list: vi.fn(),
    listModels: vi.fn(),
    getBalance: vi.fn(),
    rename: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("@/api/providers", () => ({ providerApi: api }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go }) }));

const { Dialog, DialogContent } = await import("@hanoki/ui/components/dialog");
const { queryClient } = await import("@/lib/query-client");
const { queryKeys } = await import("@/queries/keys");
const { ProviderSection } = await import("./provider-section");

let stored: ProviderInfo;

beforeEach(() => {
  stored = { id: "p1", displayName: "OpenRouter", catalogId: "openrouter" };
  api.list.mockImplementation(async () => [stored]);
  api.listModels.mockResolvedValue([]);
  api.getBalance.mockResolvedValue(null);
  api.rename.mockImplementation(async ({ displayName }: { displayName: string }) => {
    stored = { ...stored, displayName };
    return stored;
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

async function showNameField() {
  render(
    <QueryClientProvider client={queryClient}>
      <ProviderSection providerId="p1" />
    </QueryClientProvider>,
  );
  return screen.findByLabelText("Display name");
}

it("renames a provider in the list every surface reads", async () => {
  const field = await showNameField();
  fireEvent.change(field, { target: { value: "  Work key " } });
  fireEvent.blur(field);

  await screen.findByRole("heading", { name: "Work key" });
  expect(api.rename).toHaveBeenCalledWith({ providerId: "p1", displayName: "Work key" });
  expect(queryClient.getQueryData(queryKeys.providers.list())).toEqual([
    { id: "p1", displayName: "Work key", catalogId: "openrouter" },
  ]);
  // The provider's own name stays visible under the new one.
  expect(screen.getByText("OpenRouter")).toBeDefined();
});

it("refuses a blank name", async () => {
  const field = await showNameField();
  fireEvent.change(field, { target: { value: "  " } });
  fireEvent.blur(field);

  await waitFor(() => expect(screen.getByText("Enter a name.")).toBeDefined());
  expect(api.rename).not.toHaveBeenCalled();
});

it("removes a provider once the question has closed, and Settings comes back", async () => {
  api.delete.mockImplementation(async () => {
    api.list.mockResolvedValue([]);
  });
  render(
    <QueryClientProvider client={queryClient}>
      <Dialog open>
        <DialogContent aria-label="Settings">
          <ProviderSection providerId="p1" />
        </DialogContent>
      </Dialog>
    </QueryClientProvider>,
  );
  const settings = screen.getByRole("dialog", { name: "Settings" });
  fireEvent.click(await screen.findByRole("button", { name: "Remove…" }));
  const question = await screen.findByRole("alertdialog");
  expect(settings.hasAttribute("data-nested-open")).toBe(true);

  fireEvent.click(within(question).getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(go).toHaveBeenCalledWith("general"));
  expect(api.delete).toHaveBeenCalledWith("p1");
  expect(settings.hasAttribute("data-nested-open")).toBe(false);
});
