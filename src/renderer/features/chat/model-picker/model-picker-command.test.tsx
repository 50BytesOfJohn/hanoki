// @vitest-environment jsdom
import "../../../../../packages/ui/src/lib/jsdom.test-setup";

import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProviderInfo, ProviderModelInfo } from "@shared/ipc";

import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/queries/keys";

import { ModelPickerCommand } from "./model-picker-command";

const MODEL: ProviderModelInfo = {
  id: "opus",
  providerId: "provider-1",
  providerModelId: "opus",
  displayName: "Opus",
  isEnabled: true,
  status: "active",
  reasoningEfforts: ["low", "high"],
};
const PROVIDER: ProviderInfo = {
  id: "provider-1",
  displayName: "Anthropic",
  catalogId: "anthropic",
};

const selectModel = vi.fn();
const onDone = vi.fn();

beforeEach(() => {
  queryClient.setQueryData(queryKeys.models.list(), [MODEL]);
  queryClient.setQueryData(queryKeys.models.recent(), []);
  queryClient.setQueryData(queryKeys.providers.list(), [PROVIDER]);
  render(
    <QueryClientProvider client={queryClient}>
      <div data-hk-scope="" data-hk-theme="light">
        <ModelPickerCommand
          selection={{
            model: MODEL,
            effort: null,
            getEffortFor: () => null,
            selectModel,
            setEffort: vi.fn(),
          }}
          onDone={onDone}
          onOpenLibrary={vi.fn()}
        />
      </div>
    </QueryClientProvider>,
  );
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

async function openLevels() {
  const search = screen.getByRole("combobox", { name: "Search models" });
  search.focus();
  fireEvent.change(search, { target: { value: "opus" } });
  await screen.findByRole("option", { name: /Opus/ });
  fireEvent.keyDown(search, { key: "e", code: "KeyE", ctrlKey: true });
  const menu = await screen.findByRole("menu", { name: "Thinking for Opus" });
  await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));
  return { search, menu };
}

it("moves focus into the thinking levels, and Escape gives it back with the search kept", async () => {
  const { search } = await openLevels();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(document.activeElement).toBe(search));
  expect(search).toHaveProperty("value", "opus");
});

it("uses the model with the level its digit picks", async () => {
  await openLevels();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "2", code: "Digit2" });
  expect(selectModel).toHaveBeenCalledWith(MODEL, "high");
  expect(onDone).toHaveBeenCalledOnce();
});

it.each([
  ["the level it already has", /Default/, null],
  ["another level", /High/, "high"],
])("uses the model with %s, by click or Enter", async (_, name, effort) => {
  await openLevels();
  const level = screen.getByRole("menuitemradio", { name });
  fireEvent.click(level);
  expect(selectModel).toHaveBeenCalledTimes(1);
  level.focus();
  fireEvent.keyDown(level, { key: "Enter", code: "Enter" });
  expect(selectModel).toHaveBeenCalledTimes(2);
  expect(selectModel.mock.calls).toEqual([
    [MODEL, effort],
    [MODEL, effort],
  ]);
});
