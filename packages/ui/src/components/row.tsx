// Row: one line of a sidebar list (library, activity, pinned, the messages list).
// 26 px, 7 px radius, 6 px from the panel's edges. 14 px of inset, a 16 px column for the icon or
// chevron, 8 px, then the name; something quiet at the end.
// <Row render={<button onClick={open} />} current={isOpen}>
//   <RowIcon icon={NoteIcon} />
//   <RowLabel>Chapter 3</RowLabel>
//   <RowEnd>3 h</RowEnd>
// </Row>
// With a button of its own: the row can't hold it, so both sit in a RowItem, and the action takes the
// end while the pointer or focus is there.
// <ul><RowItem><Row …/><RowAction icon={Add01Icon} label="Add to message" onClick={add} /></RowItem></ul>
// States: `current` (the open one) a 4% ink ground and its name in full ink; hover 6%; `selected`
// (picked on purpose) 10%. Hover, picked and drop target win over current. In a tree, `level`
// steps each depth in 16 px. RowTwig draws the grey path to the open item through the rows
// (DECISIONS.md, The open item). `multiline` lets the label wrap. `size="l"` is 30 px, for lists in a
// dialog's page-sized frame, such as Settings' sections.
import type { CSSProperties, ComponentProps, ReactElement, ReactNode } from "react";

import { cn } from "../lib/cn";
import { renderWith } from "../lib/render";
import { Button, type ButtonProps } from "./button";
import { Icon, type IconSvgElement } from "./icon";
import { Input, type InputProps } from "./input";

const LEVEL_STEP = 16;

type RowProps = ComponentProps<"div"> & {
  render?: ReactElement;
  current?: boolean;
  selected?: boolean;
  strong?: boolean;
  level?: number;
  multiline?: boolean;
  size?: "m" | "l";
};

function Row({
  render,
  current,
  selected,
  strong,
  level = 0,
  multiline,
  size = "m",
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
      data-size={size === "l" ? "l" : undefined}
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
        // Current sits under :where() so hover, picked and the drop target always win over it.
        "[&:where([data-current])]:bg-hk-current data-current:text-hk-ink",
        "hover:bg-hk-hover data-selected:bg-hk-active data-[drop-target=true]:bg-hk-active",
        "data-multiline:items-start data-multiline:py-1 data-multiline:whitespace-normal",
        "data-[size=l]:min-h-7.5",
        "group-hover/row-item:bg-hk-hover group-hover/row-item:pe-8 group-has-focus-visible/row-item:pe-8",
        strong && "text-hk-ink",
        className,
      )}
      {...props}
    >
      {children}
    </div>,
  );
}

type TwigPart = "start" | "through" | "curve";

// One piece of the twig in a row, on the icon column of the ancestor at `column` (its depth).
// start: leaves the folder's chevron downwards; through: crosses a row; curve: turns 5 px into the
// next row's chevron or icon. Always grey: the twig only shows the way.
function RowTwig({ column, part }: { column: number; part: TwigPart }) {
  return (
    <span
      aria-hidden
      style={{ insetInlineStart: 14 + LEVEL_STEP * column + 7.5 }}
      className={cn(
        "pointer-events-none absolute w-0 border-s border-hk-twig",
        part === "start" && "top-[calc(50%+7px)] bottom-0",
        part === "through" && "inset-y-0",
        part === "curve" && "top-0 h-1/2 w-1.25 rounded-es-[5px] border-b",
      )}
    />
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

// A small picture in the icon's place, for a photo.
function RowPhoto({ src }: { src: string }) {
  return (
    <RowIcon>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className="size-4 rounded-[3px] bg-hk-hover object-cover"
      />
    </RowIcon>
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

// A quiet line in a list, not a row you act on: “Empty” under an open empty folder. Its text sits on
// the name column of `level`.
function RowNote({
  level = 0,
  className,
  style,
  ...props
}: ComponentProps<"div"> & { level?: number }) {
  return (
    <div
      role="none"
      style={{ paddingInlineStart: 14 + LEVEL_STEP * level + 24, ...style }}
      className={cn(
        "mx-1.5 flex h-6.5 items-center text-hk-ui text-hk-muted select-none",
        className,
      )}
      {...props}
    />
  );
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
        "group-hover/row-item:hidden group-has-focus-visible/row-item:hidden",
        className,
      )}
      {...props}
    />
  );
}

function RowItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      data-slot="row-item"
      className={cn("group/row-item relative list-none", className)}
      {...props}
    />
  );
}

function RowAction({
  className,
  ...props
}: Omit<ButtonProps, "variant" | "size" | "className"> & {
  icon: IconSvgElement;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "absolute end-2.5 top-0.75 flex opacity-0 group-hover/row-item:opacity-100 group-has-focus-visible/row-item:opacity-100",
        className,
      )}
    >
      <Button variant="ghost" size="xs" focusableWhenDisabled {...props} />
    </span>
  );
}

export {
  Row,
  RowAction,
  RowDropLine,
  RowEnd,
  RowIcon,
  RowInput,
  RowItem,
  RowLabel,
  RowNote,
  RowPhoto,
  RowTwig,
};
export type { RowProps, TwigPart };
