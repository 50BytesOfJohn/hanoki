// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toast, ToastRegion } from "./toast";

beforeEach(() => {
  vi.useFakeTimers();
  render(
    <div data-hk-scope="" data-hk-theme="light">
      <ToastRegion className="extra" />
    </div>,
  );
});

afterEach(() => {
  act(() => toast.dismiss());
  cleanup();
  vi.useRealTimers();
});

const show = (options: Parameters<typeof toast>[0]) => {
  let id = "";
  act(() => void (id = toast(options)));
  return id;
};
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
// The announcer repeats the words outside the region.
const getItem = (title: string) =>
  screen
    .getAllByText(title)
    .map((element) => element.closest("li"))
    .find(Boolean)!;
const isShown = (text: string) =>
  screen.queryAllByText(text).some((element) => element.closest("li"));

describe("toast", () => {
  it("shows its words and closes from its button", async () => {
    show({ title: "Rename failed", type: "error", description: "The name is taken." });
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region.className).toContain("extra");
    expect(within(region).getByText("The name is taken.")).toBeTruthy();
    expect(getItem("Rename failed").getAttribute("data-type")).toBe("error");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await pass(500);
    expect(isShown("Rename failed")).toBe(false);
  });

  it("keeps plain ones briefly, ones to act on longer, and errors and work until closed", async () => {
    show({ title: "Plain" });
    await pass(5500);
    expect(isShown("Plain")).toBe(false);

    show({ title: "Undoable", action: { label: "Undo", onAction: () => {} } });
    await pass(9000);
    expect(isShown("Undoable")).toBe(true);
    await pass(1500);
    expect(isShown("Undoable")).toBe(false);

    show({ title: "Failed", type: "error" });
    show({ title: "Working", type: "loading" });
    await pass(60_000);
    expect(isShown("Failed")).toBe(true);
    expect(isShown("Working")).toBe(true);
  });

  it("closes after its action, or turns into what the action did", async () => {
    const restart = vi.fn();
    show({ title: "Ready", action: { label: "Restart", onAction: restart } });
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    await pass(500);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(isShown("Ready")).toBe(false);

    show({
      title: "Note created",
      description: "In Letters",
      action: { label: "Undo", onAction: async () => {}, done: "Note removed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await pass(100);
    expect(getItem("Note removed").getAttribute("data-type")).toBe("success");
    expect(isShown("Note created")).toBe(false);
    expect(isShown("In Letters")).toBe(false);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("stays when its action fails", async () => {
    show({
      title: "Note created",
      action: { label: "Undo", onAction: () => Promise.reject(new Error("No")), done: "Removed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await pass(500);
    expect(isShown("Note created")).toBe(true);
    expect(isShown("Removed")).toBe(false);
  });

  it("updates in place, and says when it is gone", async () => {
    const id = show({ title: "Fixing…", type: "loading" });
    act(() => void toast.update(id, { title: "Fixed", type: "success" }));
    expect(getItem("Fixed").getAttribute("data-type")).toBe("success");
    await pass(5500);
    expect(isShown("Fixed")).toBe(false);
    expect(toast.update(id, { title: "Late" })).toBe(false);
  });

  it("asks with two buttons, and the second only closes it", async () => {
    const restart = vi.fn();
    show({
      title: "0.9 is ready",
      action: { label: "Restart", onAction: restart },
      cancel: { label: "Later" },
    });
    await pass(60_000);
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    await pass(500);
    expect(isShown("0.9 is ready")).toBe(false);
    expect(restart).not.toHaveBeenCalled();
  });

  it("puts the newest in front and the rest out of reach until the stack opens", () => {
    show({ title: "First" });
    show({ title: "Second" });
    expect(getItem("Second").hasAttribute("data-front")).toBe(true);
    expect(getItem("First").hasAttribute("inert")).toBe(true);

    fireEvent.keyDown(document.body, { key: "F6" });
    expect(document.activeElement).toBe(getItem("Second"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(getItem("First").hasAttribute("inert")).toBe(false);
  });
});
