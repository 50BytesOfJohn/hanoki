// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Command, CommandInput, CommandItem, CommandList, type CommandItemProps } from "./command";

afterEach(cleanup);

function renderItems(props: Omit<CommandItemProps, "value">) {
  render(
    <div data-hk-scope="" data-hk-theme="light">
      <Command>
        <CommandInput aria-label="Search models" />
        <CommandList aria-label="Models">
          <CommandItem value="opus" current {...props}>
            Opus
          </CommandItem>
          <CommandItem value="haiku" {...props}>
            Haiku
          </CommandItem>
        </CommandList>
      </Command>
    </div>,
  );
  return screen.getByRole("option", { name: "Opus" });
}

describe("CommandItem", () => {
  it("ticks the current item by default and says it is current", () => {
    const item = renderItems({});
    expect(item.querySelector("[data-slot=tick]")).toBeTruthy();
    expect(item.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("option", { name: "Haiku" }).hasAttribute("aria-current")).toBe(false);
  });

  it("marks it with a ground alone, still current to assistive technology", () => {
    const item = renderItems({ mark: "ground" });
    expect(item.querySelector("[data-slot=tick]")).toBeNull();
    expect(item.hasAttribute("data-current")).toBe(true);
    expect(item.getAttribute("aria-current")).toBe("true");
  });

  it("never ticks a tile", () => {
    expect(renderItems({ size: "tile" }).querySelector("[data-slot=tick]")).toBeNull();
  });
});
