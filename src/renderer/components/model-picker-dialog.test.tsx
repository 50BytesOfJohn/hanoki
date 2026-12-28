// @vitest-environment jsdom

import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const model = (providerModelId: string, capabilities: string[]) => ({
  id: `openrouter:${providerModelId}`,
  providerId: "openrouter",
  providerModelId,
  displayName: providerModelId,
  isEnabled: true,
  status: "active",
  metadata: { supported_parameters: capabilities },
});
vi.mock("@/api/providers", () => ({
  providerApi: {
    list: async () => [{ id: "openrouter", catalogId: "openrouter", displayName: "OpenRouter" }],
    listModels: async () => [model("thinker", ["reasoning"]), model("plain", ["tools"])],
  },
}));

const { queryClient } = await import("@/lib/query-client");
const { ModelPickerDialog } = await import("./model-picker-dialog");

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};

afterEach(() => {
  cleanup();
  queryClient.clear();
});

async function openModels() {
  const onConfirm = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <ModelPickerDialog open value={null} onOpenChange={() => {}} onConfirm={onConfirm} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("OpenRouter"));
  return onConfirm;
}

it("asks for thinking after a model that offers it", async () => {
  const onConfirm = await openModels();
  fireEvent.click((await screen.findAllByText("thinker"))[0]!);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.getAllByRole("option")[0]?.textContent).toBe("Default");

  fireEvent.click(screen.getByRole("option", { name: "Off" }));
  expect(onConfirm).toHaveBeenCalledWith({
    providerId: "openrouter",
    providerModelId: "thinker",
    reasoningEffort: "none",
  });
});

it("skips the step for a model that doesn't think", async () => {
  const onConfirm = await openModels();
  fireEvent.click((await screen.findAllByText("plain"))[0]!);
  expect(onConfirm).toHaveBeenCalledWith({
    providerId: "openrouter",
    providerModelId: "plain",
    reasoningEffort: null,
  });
});
