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

const { queryClient } = await import("@/lib/query-client");
const { SumiSection } = await import("./sumi-section");

let stored: SumiSettings;

beforeEach(() => {
  stored = {
    promptActions: { enabled: false, model: null },
    titleGeneration: { enabled: false, autoGenerate: false, model: null },
    translation: { enabled: false, model: null, languages: ["pl"], prompt: "" },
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
