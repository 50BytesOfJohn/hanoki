import { closestCenter, pointerWithin } from "@dnd-kit/core";
import type { ClientRect, CollisionDetection, Modifier } from "@dnd-kit/core";

import type { PaneDropPosition } from "@/features/workspace/store/layout-tree";

/** Tabs and panes share one drag context, so a tab can land in a page and a pane in the strip. */
export type LayoutDragData =
  | { type: "tab"; tabId: string }
  /** `canDetach`: it has a neighbour, so it can leave for a tab of its own. */
  | { type: "pane"; paneId: string; canDetach: boolean };

export type StripOrientation = "horizontal" | "vertical";
export type LayoutDropData =
  | { type: "tab"; tabId: string; orientation: StripOrientation }
  | { type: "strip"; orientation: StripOrientation }
  | { type: "zone"; paneId: string; position: PaneDropPosition };

export const TAB_STRIP_ID = "tab-strip";

/** How far a tab must be pulled off the strip before it stops being a reorder. */
const PULL_OUT_DISTANCE = 16;

function isInStrip(
  point: { x: number; y: number },
  rect: ClientRect,
  orientation: StripOrientation,
  slack: number,
) {
  const inRows = point.y >= rect.top - slack && point.y <= rect.bottom + slack;
  // The top bar is one row: past either end of the tabs still means first or last.
  if (orientation === "horizontal") return inRows;
  return inRows && point.x >= rect.left - slack && point.x <= rect.right + slack;
}

export const layoutCollision: CollisionDetection = (args) => {
  const { active, droppableContainers, droppableRects, pointerCoordinates } = args;
  if (!pointerCoordinates) return [];
  const drag = active.data.current as LayoutDragData | undefined;
  const typeOf = (container: (typeof droppableContainers)[number]) =>
    (container.data.current as LayoutDropData | undefined)?.type;

  const strip = droppableContainers.find((container) => container.id === TAB_STRIP_ID);
  const stripRect = droppableRects.get(TAB_STRIP_ID);
  if (strip && stripRect) {
    const { orientation } = strip.data.current as Extract<LayoutDropData, { type: "strip" }>;
    const slack = drag?.type === "tab" ? PULL_OUT_DISTANCE : 0;
    if (isInStrip(pointerCoordinates, stripRect, orientation, slack)) {
      if (drag?.type === "tab") {
        const tabs = droppableContainers.filter((container) => typeOf(container) === "tab");
        return closestCenter({ ...args, droppableContainers: tabs });
      }
      return drag?.canDetach ? [{ id: TAB_STRIP_ID }] : [];
    }
  }

  const zones = droppableContainers.filter((container) => typeOf(container) === "zone");
  const hits = pointerWithin({ ...args, droppableContainers: zones });
  // For a tab, the top and bottom zones lie over the left and right halves.
  const stacked = hits.find((hit) => /:(top|bottom)$/.test(String(hit.id)));
  return stacked ? [stacked] : hits;
};

/**
 * Where the dragged copy goes. On the strip a tab slides along it; pulled off, it follows the
 * pointer, and never past the window's edge, which would cut it off.
 */
export const placeDragged: Modifier = (args) => {
  const { active, activatorEvent, over, transform, draggingNodeRect: node, windowRect } = args;
  if (!node) return transform;
  // A pane is held by its wide head, so its small label starts at the pointer instead.
  if (active?.data.current?.type === "pane") {
    if (!(activatorEvent instanceof MouseEvent)) return transform;
    return {
      ...transform,
      x: transform.x + activatorEvent.clientX - node.left + 8,
      y: transform.y + activatorEvent.clientY - node.top + 8,
    };
  }
  const target = over?.data.current as LayoutDropData | undefined;
  const orientation = target?.type === "tab" ? target.orientation : null;
  const x = orientation === "vertical" ? 0 : transform.x;
  const y = orientation === "horizontal" ? 0 : transform.y;
  if (!windowRect) return { ...transform, x, y };
  return {
    ...transform,
    x: Math.min(Math.max(x, -node.left), windowRect.width - node.width - node.left),
    y: Math.min(Math.max(y, -node.top), windowRect.height - node.height - node.top),
  };
};
