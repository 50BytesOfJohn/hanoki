// @vitest-environment jsdom

import "../../../../packages/ui/src/lib/jsdom.test-setup";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SumiSettings, SumiSettingsUpdateInput } from "@shared/ipc";

const { api, go } = vi.hoisted(() => ({
  api: { getSumi: vi.fn(), updateSumi: vi.fn() },
  go: vi.fn(),
}));
vi.mock("@/api/settings", () => ({ settingsApi: api }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go }) }));

const { Dialog, DialogContent } = await import("@hanoki/ui/components/dialog");
const { queryClient } = await import("@/lib/query-client");
const { RefinePresetSection, RefineSection } = await import("./refine-section");

const funnier = { id: "1", name: "Make it funnier", instructions: "Add jokes." };
let stored: SumiSettings;

beforeEach(() => {
  stored = {
    promptActions: { enabled: false, model: null },
    titleGeneration: { enabled: false, autoGenerate: false, model: null },
    translation: { enabled: false, model: null, languages: [], prompt: "" },
    refine: { model: null, presets: [funnier] },
  };
  api.getSumi.mockImplementation(async () => stored);
  api.updateSumi.mockImplementation(async (input: SumiSettingsUpdateInput) => {
    stored = { ...stored, refine: { ...stored.refine, ...input.refine } };
    return stored;
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

function show(section: React.ReactNode) {
  render(<QueryClientProvider client={queryClient}>{section}</QueryClientProvider>);
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it("lists presets, each opening its page", async () => {
  show(<RefineSection />);
  fireEvent.click(await screen.findByRole("button", { name: "Make it funnier" }));
  expect(go).toHaveBeenCalledWith("refine/1");
});

it("adds a preset once it has a name and instructions", async () => {
  show(<RefinePresetSection presetId={null} />);
  const add = await screen.findByRole("button", { name: "Add preset" });
  type("Name", " Formal ");
  fireEvent.click(add);
  expect(screen.getByRole("alert").textContent).toContain("needs a name and instructions");
  expect(api.updateSumi).not.toHaveBeenCalled();

  type("Instructions", "Make it formal.");
  fireEvent.click(add);
  await waitFor(() => expect(go).toHaveBeenCalledWith("refine"));
  expect(stored.refine.presets).toEqual([
    funnier,
    { id: expect.any(String), name: "Formal", instructions: "Make it formal." },
  ]);
});

it("changes a preset in place, and keeps what was typed when saving fails", async () => {
  api.updateSumi.mockRejectedValueOnce(new Error("Disk full."));
  show(<RefinePresetSection presetId="1" />);
  const save = await screen.findByRole("button", { name: "Save" });
  type("Instructions", "Add puns.");
  fireEvent.click(save);
  await screen.findByText("Disk full.");
  expect(go).not.toHaveBeenCalled();

  fireEvent.click(save);
  await waitFor(() => expect(go).toHaveBeenCalledWith("refine"));
  expect(stored.refine.presets).toEqual([{ ...funnier, instructions: "Add puns." }]);
});

it("deletes a preset once the question has closed, and Settings comes back", async () => {
  // As in the app, where leaving takes the preset's page away.
  function Page() {
    const [isLeft, setIsLeft] = useState(false);
    go.mockImplementation(() => setIsLeft(true));
    return isLeft ? null : <RefinePresetSection presetId="1" />;
  }
  show(
    <Dialog open>
      <DialogContent aria-label="Settings">
        <Page />
      </DialogContent>
    </Dialog>,
  );
  const settings = screen.getByRole("dialog", { name: "Settings" });
  fireEvent.click(await screen.findByRole("button", { name: "Delete…" }));
  const question = await screen.findByRole("alertdialog");
  expect(settings.hasAttribute("data-nested-open")).toBe(true);

  fireEvent.click(within(question).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(go).toHaveBeenCalledWith("refine"));
  expect(stored.refine.presets).toEqual([]);
  expect(settings.hasAttribute("data-nested-open")).toBe(false);
});
