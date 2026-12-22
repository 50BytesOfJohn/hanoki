// @vitest-environment jsdom
import { cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Canvas, useCanvasGround, usePageGround } from "./canvas";
import { previewCanvas, useAppearance } from "./store";

afterEach(() => {
  cleanup();
  useAppearance.setState(useAppearance.getInitialState());
});

it.each(["blur", "frost"] as const)(
  "leaves the native %s material exposed even when clear mode has a solid tint",
  (material) => {
    previewCanvas({ material, tint: 100 });
    const { container } = render(<Canvas frame />);
    expect(
      container.querySelector<HTMLElement>("[data-window-canvas]")?.style.backgroundColor,
    ).toBe("transparent");
  },
);

it("keeps the original panel in Default", () => {
  const { container } = render(<Canvas frame />);
  expect(container.querySelector<HTMLElement>("[data-window-canvas]")?.style.backgroundColor).toBe(
    "var(--hk-panel)",
  );
});

it("is clear only while something shows through the frame", () => {
  const ground = () => renderHook(() => useCanvasGround()).result.current;
  expect(ground()).toBe("solid");
  useAppearance.setState({ url: "blob:test" });
  expect(ground()).toBe("clear");
  previewCanvas({ opacity: 0 });
  expect(ground()).toBe("solid");
  previewCanvas({ material: "blur" });
  expect(ground()).toBe("clear");
});

it("keeps the page solid until asked, then lets the blurred image in", () => {
  const ground = () => renderHook(() => usePageGround()).result.current;
  useAppearance.setState({ softUrl: "blob:soft" });
  expect(ground()).toEqual({});
  previewCanvas({ pageTransparency: 12 });
  expect(JSON.stringify(ground())).toContain("blob:soft");
  expect(ground()["data-hk-page"]).toBeUndefined();
});

it.each(["transparent", "blur", "frost"] as const)(
  "makes the page see-through over the %s material, with or without an image",
  (material) => {
    previewCanvas({ material, pageTransparency: 12 });
    const { result } = renderHook(() => usePageGround());
    expect(result.current).toEqual({
      "data-hk-page": "clear",
      style: {
        "--hk-page-canvas": "color-mix(in srgb, var(--hk-surface) 88.0%, transparent)",
      },
    });
  },
);
