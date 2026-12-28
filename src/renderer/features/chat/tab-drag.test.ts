import { describe, expect, it } from "vitest";

import {
  layoutCollision,
  TAB_STRIP_ID,
  type LayoutDragData,
  type LayoutDropData,
} from "./tab-drag";

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

const targets: Array<[string, ReturnType<typeof rect>, LayoutDropData]> = [
  [TAB_STRIP_ID, rect(100, 0, 700, 38), { type: "strip", orientation: "horizontal" }],
  ["a", rect(100, 6, 110, 26), { type: "tab", tabId: "a", orientation: "horizontal" }],
  ["b", rect(212, 6, 110, 26), { type: "tab", tabId: "b", orientation: "horizontal" }],
  ["drop:p:left", rect(0, 38, 400, 600), { type: "zone", paneId: "p", position: "left" }],
  ["drop:p:right", rect(400, 38, 400, 600), { type: "zone", paneId: "p", position: "right" }],
  ["drop:p:top", rect(240, 38, 320, 150), { type: "zone", paneId: "p", position: "top" }],
];

function over(drag: LayoutDragData, x: number, y: number) {
  const args = {
    active: { id: "active", data: { current: drag } },
    collisionRect: rect(x - 55, y - 13, 110, 26),
    droppableRects: new Map(targets.map(([id, box]) => [id, box])),
    droppableContainers: targets.map(([id, , data]) => ({ id, data: { current: data } })),
    pointerCoordinates: { x, y },
  };
  // SAFETY: the detector only reads these fields of dnd-kit's arguments.
  const hits = layoutCollision(args as unknown as Parameters<typeof layoutCollision>[0]);
  return hits[0]?.id;
}

const tab: LayoutDragData = { type: "tab", tabId: "a" };
const pane = (canDetach: boolean): LayoutDragData => ({ type: "pane", paneId: "q", canDetach });

describe("dragging a tab", () => {
  it("reorders on the strip, past its end and through a small slip below it", () => {
    expect(over(tab, 260, 19)).toBe("b");
    expect(over(tab, 1200, 19)).toBe("b");
    expect(over(tab, 260, 50)).toBe("b");
  });

  it("lands beside a pane once pulled off, with top winning over the halves", () => {
    expect(over(tab, 260, 100)).toBe("drop:p:top");
    expect(over(tab, 700, 100)).toBe("drop:p:right");
    expect(over(tab, 390, 400)).toBe("drop:p:left");
  });

  it("goes nowhere outside the page", () => {
    expect(over(tab, 1200, 400)).toBeUndefined();
  });
});

describe("dragging a pane", () => {
  it("lands on the strip only when it has a neighbour to leave", () => {
    expect(over(pane(true), 260, 19)).toBe(TAB_STRIP_ID);
    expect(over(pane(false), 260, 19)).toBeUndefined();
  });

  it("reaches the page right below the strip", () => {
    expect(over(pane(true), 700, 40)).toBe("drop:p:right");
  });
});
