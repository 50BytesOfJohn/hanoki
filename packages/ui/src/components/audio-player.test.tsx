// @vitest-environment jsdom
import "../lib/jsdom.test-setup";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AudioPlayer } from "./audio-player";
import { MenuItem } from "./menu";

const observers = new Set<(isSeen: boolean) => void>();

beforeEach(() => {
  observers.clear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observers.add((isIntersecting) => callback([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  // jsdom has media elements that don't play.
  const playing = new WeakSet<HTMLMediaElement>();
  const times = new WeakMap<HTMLMediaElement, number>();
  const media = HTMLMediaElement.prototype;
  vi.spyOn(media, "paused", "get").mockImplementation(function (this: HTMLMediaElement) {
    return !playing.has(this);
  });
  vi.spyOn(media, "currentTime", "get").mockImplementation(function (this: HTMLMediaElement) {
    return times.get(this) ?? 0;
  });
  vi.spyOn(media, "currentTime", "set").mockImplementation(function (this: HTMLMediaElement, to) {
    times.set(this, to);
  });
  vi.spyOn(media, "play").mockImplementation(async function (this: HTMLMediaElement) {
    playing.add(this);
    fireEvent.play(this);
    fireEvent.playing(this);
  });
  vi.spyOn(media, "pause").mockImplementation(function (this: HTMLMediaElement) {
    playing.delete(this);
    fireEvent.pause(this);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function show(...titles: string[]) {
  return render(
    <div data-hk-scope="" data-hk-theme="light">
      {titles.map((title) => (
        <AudioPlayer
          key={title}
          src={`x:${title}`}
          title={title}
          artist="Chopin"
          duration={200}
          className="extra"
          menu={<MenuItem onSelect={() => {}}>Copy path</MenuItem>}
        />
      ))}
    </div>,
  );
}
const getAudio = (index = 0) => document.querySelectorAll("audio")[index]!;
const getWave = () => document.querySelector('[data-slot="audio-player-wave"]');
const scrollTo = (isSeen: boolean) => act(() => observers.forEach((tell) => tell(isSeen)));

it("plays and pauses, one at a time", () => {
  show("Nocturne", "Waltz");
  expect(screen.getByRole("group", { name: "Nocturne" }).className).toContain("extra");
  fireEvent.click(screen.getAllByRole("button", { name: "Play" })[0]!);
  expect(getAudio(0).paused).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  expect([getAudio(0).paused, getAudio(1).paused]).toEqual([true, false]);
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getAllByRole("button", { name: "Play" })).toHaveLength(2);
});

it("moves by 5 seconds with the arrows and 30 with Page Up, and says the time", () => {
  show("Nocturne");
  const slider = screen.getByRole("slider", { name: "Seek Nocturne" });
  slider.focus();
  for (const [key, time, text] of [
    ["ArrowRight", 5, "0:05"],
    ["ArrowRight", 10, "0:10"],
    ["ArrowLeft", 5, "0:05"],
    ["ArrowLeft", 0, "0:00"],
    ["PageUp", 30, "0:30"],
    ["End", 200, "3:20"],
    ["Home", 0, "0:00"],
  ] as const) {
    fireEvent.keyDown(slider, { key });
    fireEvent.keyUp(slider, { key });
    expect(getAudio().currentTime).toBe(time);
    expect(slider.getAttribute("aria-valuetext")).toBe(text);
  }
});

it("can be moved by an agent", async () => {
  const agent = createAgent();
  show("Nocturne");
  await act(async () => {
    await agent.act({ steps: [{ ref: "Seek Nocturne", action: "setValue", args: [80] }] });
  });
  expect(getAudio().currentTime).toBe(80);
});

it("reads nothing until it is near the screen", () => {
  show("Nocturne");
  expect(getAudio().preload).toBe("none");
  expect(screen.getByText(/3:20/)).toBeTruthy();
  scrollTo(true);
  expect(getAudio().preload).toBe("metadata");
  scrollTo(false);
  expect(getAudio().preload).toBe("metadata");
});

it("runs its timer only while it plays in view", () => {
  vi.useFakeTimers();
  // Only the player's own timer: UI SDK keeps some of its own.
  const running = new Set<unknown>();
  const { setInterval: start, clearInterval: stop } = globalThis;
  vi.stubGlobal("setInterval", (run: () => void, delay: number) => {
    const timer = start(run, delay);
    running.add(timer);
    return timer;
  });
  vi.stubGlobal("clearInterval", (timer: number) => {
    running.delete(timer);
    stop(timer);
  });
  show("Nocturne");
  scrollTo(true);
  expect(running.size).toBe(0);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(getWave()).toBeTruthy();
  getAudio().currentTime = 61;
  act(() => vi.advanceTimersByTime(50));
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("1:01");

  scrollTo(false);
  act(() => vi.advanceTimersByTime(1000));
  expect(running.size).toBe(0);
  expect(getWave()).toBeNull();

  scrollTo(true);
  expect(running.size).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  act(() => vi.advanceTimersByTime(1000));
  expect(running.size).toBe(0);
  expect(getWave()).toBeNull();
});

it("has no wave with reduced motion, and keeps the time", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  show("Nocturne");
  scrollTo(true);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(1000));
  expect(getWave()).toBeNull();
  getAudio().currentTime = 30;
  act(() => vi.advanceTimersByTime(250));
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("0:30");
});

it("offers its menu from More", async () => {
  show("Nocturne");
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  expect(await screen.findByRole("menuitem", { name: "Copy path" })).toBeTruthy();
});

it("can't be sought before its length is known", () => {
  render(<AudioPlayer src="x:a" title="Unknown" />);
  expect(screen.getByRole<HTMLInputElement>("slider").disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "More" })).toBeNull();
});
