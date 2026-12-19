// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Switch } from "./switch";

afterEach(cleanup);

function Scope({ children }: { children: ReactNode }) {
  return (
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>
  );
}

describe("Switch", () => {
  it("is a named switch that toggles on and off", () => {
    const onCheckedChange = vi.fn();
    render(
      <Scope>
        <Switch aria-label="Show activity" onCheckedChange={onCheckedChange} />
      </Scope>,
    );
    const toggle = screen.getByRole("switch", { name: "Show activity" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());
    expect(toggle.getAttribute("aria-checked")).toBe("true");

    // Space is the native button's own activation, which jsdom doesn't run.
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("follows a controlled value and keeps a caller's class", () => {
    render(
      <Scope>
        <Switch aria-label="Titles" checked className="extra" onCheckedChange={() => {}} />
      </Scope>,
    );
    const toggle = screen.getByRole("switch", { name: "Titles" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.className).toContain("extra");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("is size m unless asked, and keeps its thumb", () => {
    render(
      <Scope>
        <Switch aria-label="Medium" />
        <Switch aria-label="Small" size="s" />
      </Scope>,
    );
    const medium = screen.getByRole("switch", { name: "Medium" });
    expect(medium.getAttribute("data-size")).toBe("m");
    expect(medium.querySelector('[data-slot="switch-thumb"]')).not.toBeNull();
    expect(screen.getByRole("switch", { name: "Small" }).getAttribute("data-size")).toBe("s");
  });

  it("does nothing when disabled", () => {
    const onCheckedChange = vi.fn();
    render(
      <Scope>
        <Switch aria-label="Off" disabled onCheckedChange={onCheckedChange} />
      </Scope>,
    );
    fireEvent.click(screen.getByRole("switch", { name: "Off" }));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
