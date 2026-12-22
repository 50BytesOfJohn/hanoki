// @vitest-environment jsdom
import { cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Canvas, useCanvasGround } from "./canvas";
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
