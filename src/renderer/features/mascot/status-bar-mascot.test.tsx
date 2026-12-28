// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StatusBarMascot } from "./status-bar-mascot";
import { getMascotPreferences } from "./store";

const preferences = getMascotPreferences("global");

let reduceMotion = false;

beforeEach(() => {
  vi.useFakeTimers();
  reduceMotion = false;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private onResize: () => void) {}
      observe() {
        this.onResize();
      }
      disconnect() {}
    },
  );
  window.matchMedia = (() => ({
    matches: reduceMotion,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const getTransform = (container: HTMLElement) =>
  container.querySelector("svg")?.style.transform ?? null;

function wait(seconds: number) {
  // Each frame sets the next one's timer when it renders.
  for (let i = 0; i < seconds * 10; i++) act(() => vi.advanceTimersByTime(100));
}

it("shows only when it's on, and falls back when the saved mascot is gone", () => {
  preferences.setState({ enabled: false, mascotId: "gone" });
  const { container } = render(<StatusBarMascot />);
  expect(container.innerHTML).toBe("");
  act(() => preferences.setState({ enabled: true }));
  expect(getTransform(container)).toMatch(/^translate\(0px/);
});

it("walks", () => {
  preferences.setState({ enabled: true, mascotId: "bush" });
  const { container } = render(<StatusBarMascot />);
  wait(4);
  expect(getTransform(container)).not.toMatch(/^translate\(0px/);
});

it("stands still when motion is reduced", () => {
  reduceMotion = true;
  preferences.setState({ enabled: true, mascotId: "bush" });
  const { container } = render(<StatusBarMascot />);
  const before = container.innerHTML;
  wait(10);
  expect(container.innerHTML).toBe(before);
});
