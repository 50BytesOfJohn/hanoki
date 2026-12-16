// Row: one line of a sidebar list (library, activity, pinned, the messages list).
// 26 px, 7 px radius, 6 px from the panel's edges. A 14 px gutter (the seal sits in it), a 16 px
// column for the icon or chevron, 8 px, then the name; something quiet at the end.
// <Row render={<button onClick={open} />} current={isOpen}>
//   <RowGutter>{isOpen ? <Seal /> : null}</RowGutter>
//   <RowIcon icon={NoteIcon} />
//   <RowLabel>Chapter 3</RowLabel>
//   <RowEnd>3 h</RowEnd>
// </Row>
// States: hover 6%; `selected` (picked on purpose) 10%; `current` (the open one) has no ground,
// its name goes to full ink and the seal says it.
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { cn } from "../lib/cn";
import { renderWith } from "../lib/render";
import { Icon, type IconSvgElement } from "./icon";

type RowProps = ComponentProps<"div"> & {
  render?: ReactElement;
  current?: boolean;
  selected?: boolean;
  strong?: boolean;
};

function Row({ render, current, selected, strong, className, children, ...props }: RowProps) {
  return renderWith(
    render,
    <div
      data-slot="row"
      data-current={current || undefined}
      data-selected={selected || undefined}
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative mx-1.5 flex min-h-6.5 w-[calc(100%-12px)] min-w-0 items-center rounded-hk-md ps-3.5 pe-1 text-start text-hk-ui whitespace-nowrap text-hk-soft select-none",
        "outline-0 -outline-offset-2 outline-hk-ring focus-visible:outline-2",
        "hover:bg-hk-hover data-selected:bg-hk-active data-current:text-hk-ink",
        strong && "text-hk-ink",
        className,
      )}
      {...props}
    >
      {children}
    </div>,
  );
}

// The 14 px gutter before the icon column: holds the seal.
function RowGutter({ children }: { children?: ReactNode }) {
  return (
    <span aria-hidden className="absolute start-1 top-1/2 flex -translate-y-1/2">
      {children}
    </span>
  );
}

function RowIcon({
  icon,
  className,
  children,
}: {
  icon?: IconSvgElement;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      data-slot="row-icon"
      className={cn("me-2 grid size-4 shrink-0 place-items-center text-hk-muted", className)}
    >
      {icon ? <Icon icon={icon} size={15} /> : children}
    </span>
  );
}

function RowLabel({ className, ...props }: ComponentProps<"span">) {
  return (
    <span data-slot="row-label" className={cn("min-w-0 flex-1 truncate", className)} {...props} />
  );
}

function RowEnd({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="row-end"
      className={cn(
        "ms-2 flex shrink-0 items-center gap-0.5 text-hk-label text-hk-muted tabular-nums",
        className,
      )}
      {...props}
    />
  );
}

export { Row, RowEnd, RowGutter, RowIcon, RowLabel };
export type { RowProps };
