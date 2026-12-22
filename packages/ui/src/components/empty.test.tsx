// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { LeafIcon, UserIcon } from "@hugeicons/core-free-icons";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { Button } from "./button";
import { Empty } from "./empty";

afterEach(cleanup);

function renderScoped(children: ReactNode) {
  return render(
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>,
  ).container;
}

describe("Empty", () => {
  it("says what is empty and keeps the stem from assistive technology", () => {
    const container = renderScoped(
      <Empty icons={[UserIcon, LeafIcon]} title="No messages yet">
        Each message is listed here.
      </Empty>,
    );
    expect(screen.getByText("No messages yet")).toBeTruthy();
    expect(screen.getByText("Each message is listed here.")).toBeTruthy();
    const stem = container.querySelector("[data-slot=empty-stem]");
    expect(stem?.getAttribute("aria-hidden")).toBe("true");
    expect(stem?.querySelectorAll("svg")).toHaveLength(2);
  });

  it("draws nothing without icons and offers its action", () => {
    const container = renderScoped(
      <Empty title="Nothing called “harbour”" action={<Button>Clear filter</Button>} />,
    );
    expect(container.querySelector("[data-slot=empty-stem]")).toBeNull();
    expect(screen.getByRole("button", { name: "Clear filter" })).toBeTruthy();
  });

  it("centres at page size and keeps a caller's class and props", () => {
    const container = renderScoped(
      <Empty size="page" title="No map yet" className="py-10" id="map-empty" />,
    );
    const empty = container.querySelector("#map-empty");
    expect(empty?.getAttribute("data-size")).toBe("page");
    expect(empty?.classList.contains("py-10")).toBe(true);
    expect(empty?.classList.contains("text-center")).toBe(true);
  });
});
