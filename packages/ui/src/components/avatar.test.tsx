// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Avatar, AvatarOption, AvatarPicker } from "./avatar";

afterEach(cleanup);

describe("Avatar", () => {
  it("is decorative and keeps a caller's class", () => {
    const { container } = render(<Avatar src="fox.webp" size="l" className="mt-1" />);
    const avatar = container.querySelector("[data-slot=avatar]");
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    expect(avatar?.getAttribute("data-size")).toBe("l");
    expect(avatar?.classList.contains("mt-1")).toBe(true);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("fox.webp");
  });
});

describe("AvatarPicker", () => {
  function renderPicker() {
    const onValueChange = vi.fn();
    render(
      <div data-hk-scope="" data-hk-theme="light">
        <AvatarPicker aria-label="Avatar" value="fox" onValueChange={onValueChange}>
          <AvatarOption value="fox" label="Fox" src="fox.webp" />
          <AvatarOption value="owl" label="Owl" src="owl.webp" />
        </AvatarPicker>
      </div>,
    );
    return onValueChange;
  }

  it("names each picture and marks the picked one", () => {
    renderPicker();
    expect(screen.getByRole("button", { name: "Fox" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Owl" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("reports a new pick, and nothing when the picked one is pressed again", () => {
    const onValueChange = renderPicker();
    fireEvent.click(screen.getByRole("button", { name: "Fox" }));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Owl" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("owl");
  });

  it("moves between pictures with the arrows without picking", () => {
    const onValueChange = renderPicker();
    const fox = screen.getByRole("button", { name: "Fox" });
    fox.focus();
    fireEvent.keyDown(fox, { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Owl" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
