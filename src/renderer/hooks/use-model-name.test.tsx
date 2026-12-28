// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProviderModelInfo } from "@shared/ipc";

const api = vi.hoisted(() => ({ list: vi.fn(), listModels: vi.fn() }));
vi.mock("@/api/models", () => ({ modelsApi: { list: api.list } }));
vi.mock("@/api/providers", () => ({ providerApi: { listModels: api.listModels } }));

import { useModelName } from "./use-model-name";

function model(providerModelId: string, displayName: string | null): ProviderModelInfo {
  return {
    id: `p1:${providerModelId}`,
    providerId: "p1",
    providerModelId,
    displayName,
    isEnabled: true,
    status: "active",
  };
}

function Name({ modelId }: { modelId: string | null }) {
  return useModelName(modelId) ?? "none";
}

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  api.list.mockReset().mockResolvedValue([model("a/current-1", "Lab: Current One")]);
  api.listModels.mockReset().mockResolvedValue([model("a/old-1", "Lab: Old One")]);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function render(modelId: string | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <Name modelId={modelId} />
      </QueryClientProvider>,
    ),
  );
}

it("reads as a name before the lists load, then uses the provider's", async () => {
  render("p1:a/current-1");
  expect(container.textContent).toBe("Current 1");
  await vi.waitFor(() => expect(container.textContent).toBe("Lab: Current One"));
  expect(api.listModels).not.toHaveBeenCalled();
});

it("keeps the name of a retired model", async () => {
  render("p1:a/old-1");
  await vi.waitFor(() => expect(container.textContent).toBe("Lab: Old One"));
});

it("names a model whose provider was removed", async () => {
  api.listModels.mockResolvedValue([]);
  render("gone:openai/gpt-5.4");
  await vi.waitFor(() => expect(api.listModels).toHaveBeenCalledWith("gone"));
  expect(container.textContent).toBe("GPT-5.4");
});

it("has no name without an id", () => {
  render(null);
  expect(container.textContent).toBe("none");
});
