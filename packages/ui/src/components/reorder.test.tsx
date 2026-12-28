// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReorderGrip, ReorderItem, ReorderList } from "./reorder";

const onOrder = vi.fn();
const onPick = vi.fn();

function Example() {
  const [order, setOrder] = useState(["One", "Two", "Three"]);
  return (
    <div data-hk-scope="" data-hk-theme="light">
      <ReorderList
        value={order}
        onValueChange={(next) => {
          onOrder(next);
          setOrder(next);
        }}
      >
        {(id) => (
          <ReorderItem key={id} value={id}>
            <button type="button" onClick={() => onPick(id)}>
              <ReorderGrip />
              {id}
            </button>
          </ReorderItem>
        )}
      </ReorderList>
    </div>
  );
}

const names = () => screen.getAllByRole("button").map((button) => button.textContent);
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

beforeEach(() => {
  // jsdom has no layout: 20 px rows, in the order they stand.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const top = [...(this.parentElement?.children ?? [])].indexOf(this) * 20;
    return new DOMRect(0, top, 100, 20);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  onOrder.mockClear();
  onPick.mockClear();
});

describe("ReorderList", () => {
  it("moves the focused item with Alt and an arrow, and keeps its focus", async () => {
    render(<Example />);
    const one = screen.getByRole("button", { name: "One" });
    one.focus();
    fireEvent.keyDown(one, { key: "ArrowDown", altKey: true });
    await settle();
    expect(names()).toEqual(["Two", "One", "Three"]);
    expect(onOrder).toHaveBeenCalledExactlyOnceWith(["Two", "One", "Three"]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "One" }));
  });

  it("stays put at the ends and leaves plain arrows and Enter to the control", async () => {
    render(<Example />);
    const one = screen.getByRole("button", { name: "One" });
    fireEvent.keyDown(one, { key: "ArrowUp", altKey: true });
    fireEvent.keyDown(one, { key: "ArrowDown" });
    fireEvent.keyDown(one, { key: "Enter" });
    await settle();
    expect(onOrder).not.toHaveBeenCalled();
    expect(names()).toEqual(["One", "Two", "Three"]);
  });

  async function drag(name: string, from: number, to: number) {
    const button = screen.getByRole("button", { name });
    const pointer = { pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(button, { ...pointer, buttons: 1, clientX: 10, clientY: from });
    fireEvent.pointerMove(document, { ...pointer, buttons: 1, clientX: 10, clientY: to });
    await settle();
    return () => {
      fireEvent.pointerUp(document, { ...pointer, clientX: 10, clientY: to });
      fireEvent.click(button);
    };
  }

  it("drags an item to a new place, saves once, and doesn't click it", async () => {
    render(<Example />);
    const drop = await drag("Three", 50, 2);
    expect(names()).toEqual(["Three", "One", "Two"]);
    expect(onOrder).not.toHaveBeenCalled();
    drop();
    await settle();
    expect(onOrder).toHaveBeenCalledExactlyOnceWith(["Three", "One", "Two"]);
    expect(onPick).not.toHaveBeenCalled();
  });

  it("puts a dragged item back on Escape", async () => {
    render(<Example />);
    const release = await drag("Three", 50, 2);
    fireEvent.keyDown(document.body, { key: "Escape" });
    release();
    await settle();
    expect(names()).toEqual(["One", "Two", "Three"]);
    expect(onOrder).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });

  it("does nothing when the grip is pressed without dragging", () => {
    render(<Example />);
    const two = screen.getByRole("button", { name: "Two" });
    fireEvent.click(two.querySelector("[data-slot=reorder-grip]")!);
    expect(onPick).not.toHaveBeenCalled();
  });

  it("still clicks when nothing was dragged", () => {
    render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith("Two");
  });
});
