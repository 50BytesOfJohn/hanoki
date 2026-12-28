// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Background } from "./image";

const images = new Map<string, Background>();
vi.mock("./image", () => ({
  background: vi.fn(async (scope: string, record?: Background | null) => {
    if (record === undefined) return images.get(scope);
    if (record) images.set(scope, record);
    else images.delete(scope);
  }),
  makeBackground: vi.fn(),
}));

const setCanvasMaterial = vi.fn();
const tint = () => document.documentElement.style.getPropertyValue("--hk-tint");

/** The modules as they are after a restart: only what was saved is left. */
async function start() {
  vi.resetModules();
  return {
    ...(await import("./shown")),
    ...(await import("./store")),
    ...(await import("@/features/mascot/store")),
  };
}

beforeEach(() => {
  localStorage.clear();
  images.clear();
  setCanvasMaterial.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("electronAPI", {
    canvasMaterialsSupported: true,
    platform: "darwin",
    setCanvasMaterial,
  });
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => {};
});

it("starts as a copy of the app's look, then goes its own way", async () => {
  images.set("global", { source: new Blob(), rendered: new Blob(), effect: "dither" });
  localStorage.setItem("canvas-appearance", JSON.stringify({ hasImage: true, opacity: 40 }));
  const app = await start();
  app.getMascotPreferences("global").setState({ enabled: true, mascotId: "fire-mage" });
  app.showWorkspace("a");
  await app.setCustomized("a", true);

  const { result } = renderHook(() => app.useShownScope());
  expect(result.current).toBe("a");
  const own = app.getAppearance("a");
  expect(own.store.getState()).toMatchObject({
    preferences: { hasImage: true, opacity: 40 },
    url: "blob:test",
    effect: "dither",
    busy: false,
  });
  expect(app.getMascotPreferences("a").getState().mascotId).toBe("fire-mage");

  await own.removeImage();
  own.change({ opacity: 70 });
  app.getMascotPreferences("a").setState({ enabled: false });
  expect(images.has("global")).toBe(true);
  expect(app.getAppearance("global").store.getState().preferences.opacity).toBe(40);
  expect(app.getMascotPreferences("global").getState().enabled).toBe(true);
});

it("follows the open workspace, and only touches the window when its material differs", async () => {
  const app = await start();
  await app.setCustomized("a", true);
  app.getAppearance("a").change({ theme: "custom", themeColor: "#3366cc", material: "blur" });
  // Not open, so nothing shows yet.
  expect(tint()).toBe("");
  expect(setCanvasMaterial).not.toHaveBeenCalled();

  app.showWorkspace("a");
  expect(tint()).toBe("#3366cc");
  expect(setCanvasMaterial.mock.calls).toEqual([["blur"]]);

  app.showWorkspace("b");
  expect(tint()).toBe("");
  expect(setCanvasMaterial.mock.calls).toEqual([["blur"], ["opaque"]]);
  app.showWorkspace("c");
  expect(setCanvasMaterial).toHaveBeenCalledTimes(2);
});

it("previews a workspace that isn't open, then goes back", async () => {
  const app = await start();
  await app.setCustomized("a", true);
  app.getAppearance("a").change({ theme: "custom", themeColor: "#3366cc" });
  app.previewWindow("a");
  expect(tint()).toBe("#3366cc");
  app.previewWindow(null);
  expect(tint()).toBe("");
});

it("keeps the choices while off, and across a restart", async () => {
  let app = await start();
  app.showWorkspace("a");
  await app.setCustomized("a", true);
  app.getAppearance("a").change({ theme: "custom", themeColor: "#3366cc" });
  await app.setCustomized("a", false);
  expect(tint()).toBe("");
  await app.setCustomized("a", true);
  expect(tint()).toBe("#3366cc");

  document.documentElement.removeAttribute("style");
  app = await start();
  // Before the workspace itself has loaded.
  expect(tint()).toBe("#3366cc");
});

it("falls back to the default material when the window refuses one", async () => {
  setCanvasMaterial.mockRejectedValueOnce(new Error());
  const app = await start();
  app.showWorkspace("a");
  await app.setCustomized("a", true);
  await act(async () => app.getAppearance("a").change({ material: "frost" }));
  expect(app.getAppearance("a").store.getState()).toMatchObject({
    preferences: { material: "opaque" },
    error: expect.any(String),
  });
});
