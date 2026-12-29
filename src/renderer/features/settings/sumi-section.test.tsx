// @vitest-environment jsdom

import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SumiSettings, SumiSettingsUpdateInput } from "@shared/ipc";
import { DEFAULT_TRANSLATION_PROMPT } from "@shared/sumi/translation";

const { api } = vi.hoisted(() => ({ api: { getSumi: vi.fn(), updateSumi: vi.fn() } }));
vi.mock("@/api/settings", () => ({ settingsApi: api }));
vi.mock("@/api/providers", () => ({
  providerApi: { list: async () => [], listModels: async () => [] },
}));
vi.mock("@/features/chat/model-picker/model-picker-command", () => ({
  ModelPickerCommand: () => null,
}));
vi.mock("@/hooks/use-model-name", () => ({ useModelName: () => null }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go: vi.fn() }) }));

vi.mock("@/api/models", () => ({
  modelsApi: {
    list: async () => [
      {
        id: "acme:thinker",
        providerId: "acme",
        providerModelId: "thinker",
        isEnabled: true,
        status: "active",
        reasoningEfforts: ["none", "low", "high"],
      },
    ],
  },
}));

const { queryClient } = await import("@/lib/query-client");
const { SumiSection } = await import("./sumi-section");

let stored: SumiSettings;

beforeEach(() => {
  stored = {
    promptActions: { enabled: false, model: null },
    titleGeneration: { enabled: false, autoGenerate: false, model: null },
    translation: { enabled: false, model: null, languages: ["pl"], prompt: "" },
    refine: { model: null, presets: [] },
  };
  api.getSumi.mockImplementation(async () => stored);
  api.updateSumi.mockImplementation(async (input: SumiSettingsUpdateInput) => {
    stored = { ...stored, translation: { ...stored.translation, ...input.translation } };
    return stored;
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

async function showPrompt() {
  render(
    <QueryClientProvider client={queryClient}>
      <SumiSection />
    </QueryClientProvider>,
  );
  const field = await screen.findByLabelText<HTMLTextAreaElement>("System prompt");
  await waitFor(() => expect(field.disabled).toBe(false));
  return field;
}

it("saves a custom translation prompt, then restores the default", async () => {
  const field = await showPrompt();
  expect(field.value).toBe(DEFAULT_TRANSLATION_PROMPT);
  expect(screen.queryByRole("button", { name: "Use the default" })).toBeNull();

  fireEvent.change(field, { target: { value: "Formal {{language}}." } });
  fireEvent.blur(field);
  await waitFor(() => expect(stored.translation.prompt).toBe("Formal {{language}}."));

  fireEvent.click(screen.getByRole("button", { name: "Use the default" }));
  await waitFor(() => expect(stored.translation.prompt).toBe(""));
  await waitFor(() => expect(field.value).toBe(DEFAULT_TRANSLATION_PROMPT));
});

it("says what happens without the placeholder, and Esc undoes", async () => {
  const field = await showPrompt();
  fireEvent.change(field, { target: { value: "Be formal." } });
  expect(screen.getByText(/Without \{\{language\}\}/)).toBeDefined();

  fireEvent.keyDown(field, { key: "Escape" });
  expect(field.value).toBe(DEFAULT_TRANSLATION_PROMPT);
  fireEvent.blur(field);
  expect(api.updateSumi).not.toHaveBeenCalled();
});

it("keeps the text when saving fails", async () => {
  api.updateSumi.mockRejectedValue(new Error("Disk full."));
  const field = await showPrompt();
  fireEvent.change(field, { target: { value: "Formal {{language}}." } });
  fireEvent.blur(field);

  await screen.findByText("Disk full.");
  expect(field.value).toBe("Formal {{language}}.");
});

it("shows Default for a model saved without an effort, and saves a picked one", async () => {
  const model = { providerId: "acme", providerModelId: "thinker" };
  stored.translation = { ...stored.translation, model };
  await showPrompt();

  const thinking = await screen.findByRole("combobox", { name: "Thinking, model for translation" });
  expect(thinking.textContent).toBe("Default");
  // The other helpers have no model, so nothing to think with.
  expect(screen.getAllByText("Thinking")).toHaveLength(1);

  fireEvent.click(thinking);
  fireEvent.click(await screen.findByRole("option", { name: "Off", hidden: true }));
  // Translation is off here, and stays off.
  await waitFor(() =>
    expect(api.updateSumi).toHaveBeenCalledWith({
      translation: { model: { ...model, reasoningEffort: "none" } },
    }),
  );
  await waitFor(() => expect(thinking.textContent).toBe("Off"));
});
