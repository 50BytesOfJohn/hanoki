// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UpdateStateSnapshot } from "@shared/events";
import { useSystemStore } from "@/stores/system-store";
import { UpdateIsland } from "./update-island";

const { install, openSettings } = vi.hoisted(() => ({ install: vi.fn(), openSettings: vi.fn() }));
vi.mock("@/api/updates", () => ({ updatesApi: { install } }));
vi.mock("@/features/settings/settings-address", () => ({
  useSettingsNavigation: () => ({ open: openSettings }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderIsland(update: Partial<UpdateStateSnapshot>) {
  useSystemStore.setState((state) => ({ update: { ...state.update, ...update } }));
  render(<UpdateIsland />);
}

describe("UpdateIsland", () => {
  it.each(["unsupported", "idle", "checking", "error"] as const)("is absent while %s", (status) => {
    renderIsland({ status });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a download and opens its details, without installing", () => {
    renderIsland({ status: "downloading" });
    fireEvent.click(screen.getByRole("button", { name: "Downloading update…" }));
    expect(openSettings).toHaveBeenCalledWith("general");
    expect(install).not.toHaveBeenCalled();
  });

  it("installs an update that is ready", () => {
    renderIsland({ status: "ready", readyVersion: "v0.1.2" });
    fireEvent.click(screen.getByRole("button", { name: "Restart to update to v0.1.2" }));
    expect(install).toHaveBeenCalledOnce();
  });
});
