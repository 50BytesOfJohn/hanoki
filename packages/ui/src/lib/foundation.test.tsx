// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Toggle } from "@ui-sdk/react/toggle";
import { afterEach, describe, expect, it } from "vitest";

import { withClassName } from "./class-name";
import { cn } from "./cn";

afterEach(cleanup);

describe("@hanoki/ui foundation", () => {
  it("renders a UI SDK component inside a Hanoki theme scope", () => {
    render(
      <div data-hk-scope="" data-hk-theme="light">
        <Toggle className="bg-hk-surface data-pressed:bg-hk-accent-soft">Keep this branch</Toggle>
      </div>,
    );

    const toggle = screen.getByRole("button", { name: "Keep this branch" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggle);

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.hasAttribute("data-pressed")).toBe(true);
  });

  it("merges conflicting utility classes, last one wins", () => {
    expect(cn("bg-hk-bg px-2", "bg-hk-surface")).toBe("px-2 bg-hk-surface");
  });

  it("keeps a caller's className, in string or state-function form, after our base classes", () => {
    render(
      <>
        <Toggle className={withClassName("bg-hk-surface px-2", "bg-hk-bg")}>Plain</Toggle>
        <Toggle
          defaultPressed
          className={withClassName<{ pressed: boolean }>("px-2", (state) =>
            state.pressed ? "text-hk-ink" : "text-hk-muted",
          )}
        >
          Stateful
        </Toggle>
      </>,
    );

    expect(screen.getByRole("button", { name: "Plain" }).className).toBe("px-2 bg-hk-bg");
    expect(screen.getByRole("button", { name: "Stateful" }).className).toBe("px-2 text-hk-ink");
  });
});
