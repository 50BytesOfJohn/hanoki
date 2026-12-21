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
