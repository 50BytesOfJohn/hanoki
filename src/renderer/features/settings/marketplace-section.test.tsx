// @vitest-environment jsdom

import "../../../../packages/ui/src/lib/jsdom.test-setup";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MarketplaceCatalogInfo, McpServerInfo } from "@shared/ipc";
import type { MarketplacePlugin } from "@shared/marketplace/catalog";

const { marketplace, mcp, go } = vi.hoisted(() => ({
  marketplace: { getSavedCatalog: vi.fn(), getCatalog: vi.fn(), addServer: vi.fn() },
  mcp: { list: vi.fn(), cancelSignIn: vi.fn() },
  go: vi.fn(),
}));
vi.mock("@/api/marketplace", () => ({ marketplaceApi: marketplace }));
vi.mock("@/api/mcp-servers", () => ({ mcpServersApi: mcp }));
vi.mock("./settings-address", () => ({ useSettingsNavigation: () => ({ go }) }));

const { SettingsSearch } = await import("@hanoki/ui/components/settings");
const { queryClient } = await import("@/lib/query-client");
const { MarketplacePluginSection, MarketplaceSection, useMarketplaceView } =
  await import("./marketplace-section");

function plugin(id: string, name: string, category: string): MarketplacePlugin {
  return {
    id,
    name,
    description: `Search ${name}.`,
    author: { name: `${name} Inc`, url: "https://example.com/" },
    categories: [category],
    images: [],
    links: { website: `https://${id}.example.com/` },
    components: [{ type: "mcp", id, url: `https://mcp.example.com/${id}` }],
  };
}

const catalog: MarketplaceCatalogInfo = {
  savedAt: Date.UTC(2026, 11, 30, 12),
  categories: [
    { id: "notes", name: "Notes" },
    { id: "design", name: "Design" },
    { id: "unused", name: "Unused" },
  ],
  plugins: [plugin("paper", "Paper", "notes"), plugin("easel", "Easel", "design")],
};
const paperServer: McpServerInfo = {
  id: "1",
  name: "My papers",
  url: "https://old.example.com/",
  needsSignIn: false,
  tools: [],
  marketplace: { pluginId: "paper", componentId: "paper" },
};

beforeEach(() => {
  queryClient.setDefaultOptions({ queries: { retry: false } });
  marketplace.getSavedCatalog.mockResolvedValue(null);
  marketplace.getCatalog.mockResolvedValue(catalog);
  mcp.list.mockResolvedValue([]);
  mcp.cancelSignIn.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  useMarketplaceView.setState(useMarketplaceView.getInitialState());
  vi.resetAllMocks();
});

function show(section: React.ReactNode) {
  return render(<QueryClientProvider client={queryClient}>{section}</QueryClientProvider>);
}

it("lists plugins, says which are added, and finds one by its words", async () => {
  mcp.list.mockResolvedValue([paperServer]);
  show(<MarketplaceSection />);
  expect(await screen.findByRole("button", { name: /Paper.*Added/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Easel/ }).textContent).not.toContain("Added");

  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "easel inc" } });
  expect(screen.queryByRole("button", { name: /Paper/ })).toBeNull();
  fireEvent.change(search, { target: { value: "nothing like it" } });
  fireEvent.click(screen.getByRole("button", { name: "Show everything" }));
  expect(screen.getByRole("button", { name: /Paper/ })).toBeTruthy();
});

it("comes back from a plugin to the same search, on that plugin", async () => {
  const { unmount } = show(<MarketplaceSection />);
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "easel" } });
  fireEvent.click(screen.getByRole("button", { name: /Easel/ }));
  expect(go).toHaveBeenCalledWith("marketplace/easel");
  unmount();

  show(<MarketplaceSection />);
  const easel = await screen.findByRole("button", { name: /Easel/ });
  expect(document.activeElement).toBe(easel);
  expect(screen.queryByRole("button", { name: /Paper/ })).toBeNull();
});

it("shows the saved copy offline and says so", async () => {
  marketplace.getSavedCatalog.mockResolvedValue(catalog);
  marketplace.getCatalog.mockRejectedValue(new Error("Hanoki couldn't reach the marketplace."));
  show(<MarketplaceSection />);
  expect(await screen.findByRole("button", { name: /Paper/ })).toBeTruthy();
  expect(await screen.findByText(/This is the copy saved on/)).toBeTruthy();

  marketplace.getCatalog.mockResolvedValue(catalog);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByText(/This is the copy saved on/)).toBeNull());
});

it("offers to try again when there is nothing to show", async () => {
  marketplace.getCatalog.mockRejectedValueOnce(new Error("Hanoki couldn't reach the marketplace."));
  show(<MarketplaceSection />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("button", { name: /Paper/ })).toBeTruthy();
});

it("adds a plugin's server and leads to it", async () => {
  marketplace.addServer.mockImplementation(async () => {
    mcp.list.mockResolvedValue([paperServer]);
    return paperServer;
  });
  show(<MarketplacePluginSection pluginId="paper" />);
  const add = await screen.findByRole("button", { name: "Add and sign in" });
  await waitFor(() => expect(add.hasAttribute("disabled")).toBe(false));
  fireEvent.click(add);

  expect(await screen.findByText("Paper is added")).toBeTruthy();
  expect(marketplace.addServer).toHaveBeenCalledWith({ pluginId: "paper", componentId: "paper" });
  fireEvent.click(screen.getByRole("button", { name: "Manage" }));
  expect(go).toHaveBeenCalledWith("tools/1");
});

it("says why adding failed, and stops waiting when the page is left", async () => {
  marketplace.addServer.mockRejectedValueOnce(new Error("Access wasn't allowed."));
  const { unmount } = show(<MarketplacePluginSection pluginId="paper" />);
  const add = await screen.findByRole("button", { name: "Add and sign in" });
  await waitFor(() => expect(add.hasAttribute("disabled")).toBe(false));
  fireEvent.click(add);
  expect((await screen.findByRole("alert")).textContent).toContain("Access wasn't allowed.");

  marketplace.addServer.mockReturnValue(new Promise(() => {}));
  fireEvent.click(screen.getByRole("button", { name: "Add and sign in" }));
  await screen.findByText(/Finish the sign-in in your browser/);
  unmount();
  expect(mcp.cancelSignIn).toHaveBeenCalled();
});

it("knows a server that was added by its address", async () => {
  mcp.list.mockResolvedValue([
    { ...paperServer, url: "https://mcp.example.com/easel", marketplace: undefined },
  ]);
  show(<MarketplacePluginSection pluginId="easel" />);
  expect(await screen.findByRole("button", { name: "Manage" })).toBeTruthy();
});

it("says when a plugin has left the marketplace", async () => {
  show(<MarketplacePluginSection pluginId="gone" />);
  expect(await screen.findByText("Not in the marketplace any more")).toBeTruthy();
});

it("answers a search of the settings by name, without going online", async () => {
  marketplace.getSavedCatalog.mockResolvedValue(catalog);
  show(
    <SettingsSearch query="paper" section="Marketplace">
      <MarketplaceSection />
    </SettingsSearch>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Open Paper" }));
  expect(go).toHaveBeenCalledWith("marketplace/paper");
  expect(screen.queryByRole("button", { name: "Open Easel" })).toBeNull();
  expect(marketplace.getCatalog).not.toHaveBeenCalled();
});
