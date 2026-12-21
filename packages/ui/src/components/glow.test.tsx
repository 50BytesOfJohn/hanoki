// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Glow } from "./glow";

afterEach(cleanup);

describe("Glow", () => {
  it("is hidden from assistive technology and keeps a caller's class", () => {
    const { container } = render(
      <div data-hk-scope="" data-hk-theme="light">
        <Glow className="-z-10" />
      </div>,
    );
    const glow = container.querySelector("[data-slot=glow]");
    expect(glow?.getAttribute("aria-hidden")).toBe("true");
    expect(glow?.classList.contains("-z-10")).toBe(true);
    expect(glow?.classList.contains("pointer-events-none")).toBe(true);
  });
});
