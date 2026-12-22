// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { background, makeBackground } from "./image";
import { changeCanvas, removeImage, setImage, useAppearance } from "./store";

vi.mock("./image", () => ({ background: vi.fn(), makeBackground: vi.fn() }));

it("keeps the previous background on failure, then restores the original window and clears the copy", async () => {
  const setCanvasMaterial = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("electronAPI", { canvasMaterialsSupported: true, setCanvasMaterial });
  vi.stubGlobal("URL", { createObjectURL: () => "blob:test", revokeObjectURL: vi.fn() });
  try {
    const initial = useAppearance.getState().preferences;
    const source = new File(["data"], "test.jpg");
    const record = { source, rendered: new Blob(), effect: "ascii" as const };
    vi.mocked(makeBackground).mockResolvedValueOnce(record).mockRejectedValueOnce(new Error());
    await setImage("ascii", source);
    expect(background).toHaveBeenCalledWith(record);
    changeCanvas({ grain: false, strength: 22, opacity: 50, material: "blur" });
    expect(setCanvasMaterial).toHaveBeenCalledWith("blur");
    expect(makeBackground).toHaveBeenCalledTimes(1);
    await setImage("pixel");
    expect(useAppearance.getState()).toMatchObject({
      effect: "ascii",
      url: "blob:test",
      busy: false,
      error: expect.any(String),
    });
    await removeImage(true);
    expect(background).toHaveBeenLastCalledWith(null);
    expect(setCanvasMaterial).toHaveBeenLastCalledWith("opaque");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
    expect(useAppearance.getState().preferences).toEqual(initial);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("tints the root only for a chosen colour, and drops the image's when the image goes", async () => {
  const root = document.documentElement;
  changeCanvas({ theme: "image", imageColor: null });
  expect(root.hasAttribute("data-hk-tint")).toBe(false);
  changeCanvas({ imageColor: "#3366cc", imageSecondColor: "#cc8833", themeStrength: 40 });
  expect(root.hasAttribute("data-hk-tint")).toBe(true);
  expect(root.style.getPropertyValue("--hk-tint")).toBe("#3366cc");
  expect(root.style.getPropertyValue("--hk-tint-strength")).toBe("0.4");
  expect(root.style.getPropertyValue("--hk-tint-second")).toBe("#cc8833");
  changeCanvas({ theme: "custom" });
  expect(root.style.getPropertyValue("--hk-tint-second")).toBe("");
  changeCanvas({ theme: "image" });
  await removeImage();
  expect(useAppearance.getState().preferences).toMatchObject({
    theme: "neutral",
    imageColor: null,
  });
  expect(root.hasAttribute("data-hk-tint")).toBe(false);
});
