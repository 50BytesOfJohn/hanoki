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
// its name goes to full ink and the seal says it. In a tree, `level` steps each depth in by the icon
// column and its gap, so a child's icon sits under its parent's name, and the gutter (the seal)
// moves to the parent's column. `multiline` lets the label wrap, for previews.
import type { CSSProperties, ComponentProps, ReactElement, ReactNode } from "react";

import { cn } from "../lib/cn";
import { renderWith } from "../lib/render";
import { Icon, type IconSvgElement } from "./icon";
import { Input, type InputProps } from "./input";

const LEVEL_STEP = 24;

type RowProps = ComponentProps<"div"> & {
  render?: ReactElement;
  current?: boolean;
  selected?: boolean;
  strong?: boolean;
  level?: number;
  multiline?: boolean;
};

function Row({
  render,
  current,
  selected,
  strong,
  level = 0,
  multiline,
  className,
  style,
  children,
  ...props
}: RowProps) {
  return renderWith(
    render,
    <div
      data-slot="row"
      data-current={current || undefined}
      data-selected={selected || undefined}
      data-multiline={multiline || undefined}
      style={
        {
          "--row-level": level,
          paddingInlineStart: 14 + LEVEL_STEP * level,
          ...style,
        } as CSSProperties
      }
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative mx-1.5 flex min-h-6.5 w-[calc(100%-12px)] min-w-0 items-center rounded-hk-md pe-1 text-start text-hk-ui whitespace-nowrap text-hk-soft select-none",
        "outline-0 -outline-offset-2 outline-hk-ring focus-visible:outline-2",
        "hover:bg-hk-hover data-selected:bg-hk-active data-current:text-hk-ink data-[drop-target=true]:bg-hk-active",
        "data-multiline:items-start data-multiline:py-1 data-multiline:whitespace-normal",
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
    <span
      aria-hidden
      className="absolute start-[max(4px,calc(var(--row-level)*24px-5px))] top-1/2 flex -translate-y-1/2 in-data-multiline:top-3"
    >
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
      className={cn(
        "me-2 grid size-4 shrink-0 place-items-center text-hk-muted in-data-multiline:mt-px",
        className,
      )}
    >
      {icon ? <Icon icon={icon} size={15} /> : children}
    </span>
  );
}

// `lines` clamps a multiline label: 3 for what you wrote, 2 for replies.
function RowLabel({
  lines,
  className,
  style,
  ...props
}: ComponentProps<"span"> & { lines?: number }) {
  return (
    <span
      data-slot="row-label"
      className={cn(
        "min-w-0 flex-1",
        lines ? "line-clamp-(--lines) text-hk-list" : "truncate",
        className,
      )}
      style={lines ? ({ "--lines": lines, ...style } as CSSProperties) : style}
      {...props}
    />
  );
}

// Renaming in place: the field's text lands on the label's edge.
function RowInput(props: Omit<InputProps, "size">) {
  return <Input size="s" className="-ms-2 min-w-0 flex-1" {...props} />;
}

// Where a dragged row will land between two others.
function RowDropLine({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-1.5 h-0.5 rounded-full bg-hk-ink",
        className,
      )}
      {...props}
    />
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

export { Row, RowDropLine, RowEnd, RowGutter, RowIcon, RowInput, RowLabel };
export type { RowProps };
