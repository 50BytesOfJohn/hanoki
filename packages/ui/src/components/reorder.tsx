// Reorder: a vertical list people put in their own order, around rows or menu choices.
// <ReorderList value={ids} onValueChange={save}>
//   {(id, index) => (
//     <ReorderItem key={id} value={id} gap={index === 3}><Row …><ReorderGrip />…</Row></ReorderItem>
//   )}
// </ReorderList>
// Drag an item, or press ⌥↑ and ⌥↓ on its control (name them there: aria-keyshortcuts={REORDER_KEYS}).
// Escape puts a dragged item back; a drag never clicks. `onValueChange` hears the new order once, on
// drop. In a menu, give the list and its items role="none".
// ReorderGrip goes first in the control: it says the item can be dragged and shows the grab hand, though
// the whole item drags. `gap` sets an item
// apart from those above it, where a list has two parts; by index, so it stays put while items move.
import { DragDropVerticalIcon } from "@hugeicons/core-free-icons";
import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps, ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import { reorderList } from "../primitives/reorder";
import { Icon } from "./icon";

const parts = createParts(reorderList, { root: "div", item: "div" });

const REORDER_KEYS = "Alt+ArrowUp Alt+ArrowDown";

function ReorderList({
  children,
  ...props
}: Omit<ComponentProps<typeof parts.Root>, "children"> & {
  children: (value: string, index: number) => ReactNode;
}) {
  return (
    <parts.Root {...props}>
      {({ order }) => order.map((value, index) => children(value, index))}
    </parts.Root>
  );
}

// The lifted item gets a solid ground, so what it passes over doesn't show through.
function ReorderItem({
  gap,
  className,
  ...props
}: ComponentProps<typeof parts.Item> & { gap?: boolean }) {
  return (
    <parts.Item
      className={withClassName(
        cn(
          "relative data-dragging:z-1 data-dragging:translate-y-(--drag-y,0) data-dragging:cursor-grabbing",
          "before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-hk-md",
          gap && "mt-2.5",
          "data-dragging:before:bg-hk-pop data-dragging:before:shadow-hk-pop",
        ),
        className,
      )}
      {...props}
    />
  );
}

// A press on it that never becomes a drag does nothing, rather than picking the item.
function ReorderGrip() {
  return (
    <span
      data-slot="reorder-grip"
      aria-hidden
      onClick={(event) => event.stopPropagation()}
      className="-me-1 flex h-full shrink-0 cursor-grab items-center text-hk-muted in-data-dragging:cursor-grabbing"
    >
      <Icon icon={DragDropVerticalIcon} size={14} />
    </span>
  );
}

export { REORDER_KEYS, ReorderGrip, ReorderItem, ReorderList };
