// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { background, makeBackground } from "./image";
import "./shown";
import { getAppearance } from "./store";

vi.mock("./image", () => ({ background: vi.fn(), makeBackground: vi.fn() }));

const { store, change, setImage, removeImage } = getAppearance("global");

it("keeps the previous background on failure, then restores the original window and clears the copy", async () => {
  const setCanvasMaterial = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("electronAPI", { canvasMaterialsSupported: true, setCanvasMaterial });
  vi.stubGlobal("URL", { createObjectURL: () => "blob:test", revokeObjectURL: vi.fn() });
  try {
    const initial = store.getState().preferences;
    const source = new File(["data"], "test.jpg");
    const record = { source, rendered: new Blob(), effect: "ascii" as const };
    vi.mocked(makeBackground).mockResolvedValueOnce(record).mockRejectedValueOnce(new Error());
    await setImage("ascii", source);
    expect(background).toHaveBeenCalledWith("global", record);
    change({ grain: false, strength: 22, opacity: 50, material: "blur" });
    expect(setCanvasMaterial).toHaveBeenCalledWith("blur");
    expect(makeBackground).toHaveBeenCalledTimes(1);
    await setImage("pixel");
    expect(store.getState()).toMatchObject({
      effect: "ascii",
      url: "blob:test",
      busy: false,
      error: expect.any(String),
    });
    await removeImage(true);
    expect(background).toHaveBeenLastCalledWith("global", null);
    expect(setCanvasMaterial).toHaveBeenLastCalledWith("opaque");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
    expect(store.getState().preferences).toEqual(initial);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("tints the root only for a chosen colour, and drops the image's when the image goes", async () => {
  const root = document.documentElement;
  change({ theme: "image", imageColor: null });
  expect(root.hasAttribute("data-hk-tint")).toBe(false);
  change({ imageColor: "#3366cc", imageSecondColor: "#cc8833", themeStrength: 40 });
  expect(root.hasAttribute("data-hk-tint")).toBe(true);
  expect(root.style.getPropertyValue("--hk-tint")).toBe("#3366cc");
  expect(root.style.getPropertyValue("--hk-tint-strength")).toBe("0.4");
  expect(root.style.getPropertyValue("--hk-tint-second")).toBe("#cc8833");
  change({ theme: "custom" });
  expect(root.style.getPropertyValue("--hk-tint-second")).toBe("");
  change({ theme: "image" });
  await removeImage();
  expect(store.getState().preferences).toMatchObject({
    theme: "neutral",
    imageColor: null,
  });
  expect(root.hasAttribute("data-hk-tint")).toBe(false);
});
