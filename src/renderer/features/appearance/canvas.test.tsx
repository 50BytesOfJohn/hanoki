// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Canvas } from "./canvas";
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
