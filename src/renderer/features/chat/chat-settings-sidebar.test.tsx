// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatInfo, ProviderModelInfo } from "@shared/ipc";
import { queryKeys } from "@/queries/keys";
import { ChatSettingsSidebar, temperatureOptions } from "./chat-settings-sidebar";

const { model } = vi.hoisted(() => ({ model: { current: null as ProviderModelInfo | null } }));
vi.mock("@/features/chat/chat-context", () => ({ useChatId: () => "chat" }));
vi.mock("./model-picker/use-chat-model-selection", () => ({
  useChatModelSelection: () => ({ model: model.current }),
}));
vi.mock("@/mutations/chats", () => ({
  useUpdateChatSettings: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

afterEach(cleanup);

function renderPanel(temperatureMax: number | null, temperature?: number) {
  model.current = {
    id: "model",
    providerId: "provider",
    providerModelId: "test/model",
    displayName: null,
    isEnabled: true,
    status: "active",
    temperatureMax,
  };
  const chat: ChatInfo = {
    type: "chat",
    id: "chat",
    workspaceId: "workspace",
    folderId: null,
    title: "Chat",
    data: {
      settings: { modelId: "model", systemPrompt: "Be brief.", modelConfig: { temperature } },
    },
    metadata: {},
    extensions: {},
    createdAt: 0,
    updatedAt: 0,
  };
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(queryKeys.chats.byId(chat.id), chat);
  return render(
    <QueryClientProvider client={client}>
      <ChatSettingsSidebar />
    </QueryClientProvider>,
  );
}

describe("temperatureOptions", () => {
  it("runs from 0 to the model's limit in tenths", () => {
    const options = temperatureOptions(2, undefined);
    expect(options).toHaveLength(21);
    expect(options.at(0)).toBe(0);
    expect(options.at(-1)).toBe(2);
  });

  it("keeps a saved value off the scale so it still shows", () => {
    expect(temperatureOptions(1, 0.75)).toContain(0.75);
    expect(temperatureOptions(1, 1.6).at(-1)).toBe(1.6);
    expect(temperatureOptions(null, 0.7)).toEqual([0.7]);
  });
});

describe("Chat settings", () => {
  it("shows the system prompt, temperature and export", () => {
    renderPanel(2, 0.7);
    expect(screen.getByRole("textbox", { name: "System prompt" })).toHaveProperty(
      "value",
      "Be brief.",
    );
    expect(screen.getByRole("combobox", { name: "Temperature" }).textContent).toContain("0.7");
    expect(screen.getByRole("combobox", { name: "Export format" }).textContent).toContain(
      "Markdown",
    );
  });

  it("says when a saved temperature is above the model's limit", () => {
    renderPanel(1, 1.6);
    expect(screen.getByText("Above this model's limit of 1.")).toBeDefined();
  });

  it("disables temperature for a model that sets its own, unless one is saved", () => {
    const view = renderPanel(null);
    expect(screen.getByText("This model sets its own.")).toBeDefined();
    expect(
      screen.getByRole("combobox", { name: "Temperature" }).hasAttribute("data-disabled"),
    ).toBe(true);
    view.unmount();
    renderPanel(null, 0.7);
    expect(
      screen.getByRole("combobox", { name: "Temperature" }).hasAttribute("data-disabled"),
    ).toBe(false);
  });
});
