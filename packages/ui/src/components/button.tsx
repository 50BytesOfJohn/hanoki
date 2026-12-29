// Button (DECISIONS.md, Buttons and fields): Soft, grounds only. One primary per view.
// <Button variant="primary">Save</Button>
// <Button icon={Search01Icon} label="Search" shortcut="mod+k" />   icon-only, square, with a tooltip
// Variants: primary, secondary, ghost, quiet (muted ghost, for status bars), toggle (aria-pressed),
// danger, confirm (only in a confirmation), send (only the composer's send button).
// warn: a quiet word in the warning colour, for a risky state that is on (Auto-approve).
// word (size s): sits in a line of words, as in the composer's bar: regular weight, tight sides.
// busyLabel: set while the button's own work runs, when that outlives the press or needs words
// (“Fixing grammar…”). A spinner takes the icon's place. Without it, a promise from onClick is enough.
// Sizes: xs 20 px (status bars), s 24 px, m 28 px (the frame), l 36 px (pages).
import { Button as ButtonRoot } from "@ui-sdk/react/button";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import { Icon, type IconSvgElement } from "./icon";
import { Spinner } from "./spinner";
import { Hint } from "./tooltip";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "quiet"
  | "toggle"
  | "warn"
  | "danger"
  | "confirm"
  | "send";
type ButtonSize = "xs" | "s" | "m" | "l";

// Shared by every control that looks like a button (Toggle, triggers rendered as buttons), keyed
// on data-variant, data-size and data-square so the look lives in one place.
const buttonClassName = cn(
  "relative inline-flex h-(--h) min-w-(--h) shrink-0 select-none items-center justify-center gap-(--gap) rounded-(--r) px-(--px) text-(length:--fs) leading-normal font-medium whitespace-nowrap",
  "[--fs:13px] [--gap:6px] [--h:28px] [--px:12px] [--r:var(--hk-radius-md)]",
  "data-[size=xs]:[--fs:12px] data-[size=xs]:[--gap:4px] data-[size=xs]:[--h:20px] data-[size=xs]:[--px:6px] data-[size=xs]:[--r:var(--hk-radius-sm)]",
  "data-[size=s]:[--fs:12.5px] data-[size=s]:[--gap:4px] data-[size=s]:[--h:24px] data-[size=s]:[--px:8px] data-[size=s]:[--r:var(--hk-radius-sm)]",
  "data-[size=l]:[--fs:14px] data-[size=l]:[--gap:8px] data-[size=l]:[--h:36px] data-[size=l]:[--px:16px] data-[size=l]:[--r:var(--hk-radius-lg)]",
  "data-square:w-(--h) data-square:px-0",
  "data-word:font-normal data-[size=s]:data-word:[--px:4px]",
  // An icon among words is 20 px wide, so its gaps match theirs; the target stays 24 px.
  "data-word:data-square:w-5 data-word:data-square:min-w-5 data-word:data-square:after:absolute data-word:data-square:after:inset-y-0 data-word:data-square:after:-inset-x-0.5",
  "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2",
  "transition-[background-color,color,translate,opacity] duration-(--hk-motion-fast) ease-hk active:translate-y-px active:duration-(--hk-motion-press) motion-reduce:transition-none",
  "aria-disabled:opacity-42 data-disabled:opacity-42 aria-disabled:active:translate-y-0",
  "data-busy:aria-disabled:opacity-100 data-busy:data-disabled:opacity-100",
  "data-[variant=primary]:bg-hk-primary data-[variant=primary]:text-hk-on-primary data-[variant=primary]:hover:bg-hk-primary-hover data-[variant=primary]:active:bg-hk-primary-pressed",
  "data-[variant=secondary]:bg-hk-field data-[variant=secondary]:text-hk-ink data-[variant=secondary]:hover:bg-hk-field-hover data-[variant=secondary]:active:bg-hk-field-pressed",
  "data-[variant=secondary]:[backdrop-filter:var(--hk-field-backdrop)] data-[variant=secondary]:[box-shadow:var(--hk-field-edge)]",
  "data-[variant=ghost]:text-hk-soft data-[variant=ghost]:hover:bg-hk-field data-[variant=ghost]:hover:text-hk-ink data-[variant=ghost]:active:bg-hk-active data-[variant=ghost]:data-square:text-hk-muted data-[variant=ghost]:data-square:hover:text-hk-ink",
  "data-[variant=quiet]:text-hk-muted data-[variant=quiet]:hover:bg-hk-field data-[variant=quiet]:hover:text-hk-ink data-[variant=quiet]:active:bg-hk-active data-[variant=quiet]:data-open:bg-hk-active data-[variant=quiet]:data-open:text-hk-ink",
  "data-[variant=toggle]:text-hk-muted data-[variant=toggle]:hover:bg-hk-field data-[variant=toggle]:hover:text-hk-ink data-[variant=toggle]:active:bg-hk-active",
  "data-[variant=toggle]:aria-pressed:bg-hk-active data-[variant=toggle]:aria-pressed:text-hk-ink data-[variant=toggle]:data-pressed:bg-hk-active data-[variant=toggle]:data-pressed:text-hk-ink data-[variant=toggle]:data-open:bg-hk-active data-[variant=toggle]:data-open:text-hk-ink",
  "data-[variant=ghost]:data-open:bg-hk-active data-[variant=ghost]:data-open:text-hk-ink",
  "data-[variant=warn]:text-hk-warn data-[variant=warn]:hover:bg-hk-field data-[variant=warn]:active:bg-hk-active",
  "data-[variant=danger]:bg-hk-danger-soft data-[variant=danger]:text-hk-danger data-[variant=danger]:hover:bg-hk-danger-hover data-[variant=danger]:active:bg-hk-danger-pressed",
  "data-[variant=confirm]:bg-hk-danger data-[variant=confirm]:text-hk-on-primary",
  "data-[variant=send]:isolate data-[variant=send]:overflow-clip data-[variant=send]:bg-hk-send data-[variant=send]:text-hk-on-send data-[variant=send]:shadow-hk-send",
  "data-[variant=send]:before:absolute data-[variant=send]:before:inset-0 data-[variant=send]:before:-z-1 data-[variant=send]:before:bg-(image:--hk-send-glow) data-[variant=send]:before:opacity-85 data-[variant=send]:before:mix-blend-screen data-[variant=send]:before:transition-[opacity,scale] data-[variant=send]:before:duration-(--hk-motion-base) data-[variant=send]:before:ease-hk data-[variant=send]:hover:before:scale-115 data-[variant=send]:hover:before:opacity-100",
  "data-[variant=send]:after:absolute data-[variant=send]:after:inset-0 data-[variant=send]:after:-z-1 data-[variant=send]:after:bg-(image:--hk-grain) data-[variant=send]:after:bg-size-[230px_230px] data-[variant=send]:after:opacity-35 data-[variant=send]:after:mix-blend-overlay",
  "data-[variant=send]:forced-colors:before:hidden data-[variant=send]:forced-colors:after:hidden",
  "data-[variant=send]:aria-disabled:bg-hk-active data-[variant=send]:aria-disabled:text-hk-muted data-[variant=send]:aria-disabled:opacity-100 data-[variant=send]:aria-disabled:shadow-none data-[variant=send]:aria-disabled:before:opacity-0 data-[variant=send]:aria-disabled:after:opacity-0",
  "data-[variant=send]:data-disabled:bg-hk-active data-[variant=send]:data-disabled:text-hk-muted data-[variant=send]:data-disabled:opacity-100 data-[variant=send]:data-disabled:shadow-none data-[variant=send]:data-disabled:before:opacity-0 data-[variant=send]:data-disabled:after:opacity-0",
  // Pending: the label hides after 150 ms and a spinner takes its place; the width never changes.
  "[&>[data-slot=button-label]]:transition-opacity [&>[data-slot=button-label]]:duration-(--hk-motion-fast) data-pending:[&>[data-slot=button-label]]:opacity-0 data-pending:[&>[data-slot=button-label]]:delay-150",
);

type ButtonLookProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconSvgElement;
  iconEnd?: IconSvgElement;
  // Names an icon-only button and shows as its tooltip.
  label?: string;
  shortcut?: string;
  // Square without an icon, for a picture or a short word (a workspace's avatar).
  square?: boolean;
  word?: boolean;
};

type ButtonProps = ComponentProps<typeof ButtonRoot> &
  ButtonLookProps & { busyLabel?: string | null };

function buttonLook({
  variant,
  size,
  icon,
  label,
  square: squareProp,
  word,
  children,
}: ButtonLookProps & { children?: unknown }) {
  const square = squareProp ?? Boolean(icon && !children);
  return {
    "data-variant": variant ?? (square ? "ghost" : "secondary"),
    "data-size": size ?? "m",
    "data-square": square || undefined,
    "data-word": word || undefined,
    "aria-label": square ? label : undefined,
  };
}

function ButtonContent({
  icon,
  iconEnd,
  size,
  children,
}: Pick<ButtonLookProps, "icon" | "iconEnd" | "size"> & { children?: ReactNode }) {
  const iconSize = size === "xs" ? 12 : size === "s" ? 14 : 16;
  return (
    <>
      <span data-slot="button-label" className="contents">
        {icon ? (
          <Icon icon={icon} size={iconSize} className={children ? "-ms-0.5" : undefined} />
        ) : null}
        {children}
        {iconEnd ? <Icon icon={iconEnd} size={12} className="-me-1 text-hk-muted" /> : null}
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden place-items-center opacity-0 transition-opacity delay-150 duration-(--hk-motion-fast) in-data-pending:grid in-data-pending:opacity-100"
      >
        <Spinner />
      </span>
    </>
  );
}

function Button({
  variant,
  size,
  icon,
  iconEnd,
  label,
  shortcut,
  square,
  word,
  busyLabel,
  className,
  children,
  ...props
}: ButtonProps) {
  const look = buttonLook({ variant, size, icon, label, square, word, children });
  const button = (
    <ButtonRoot
      {...look}
      aria-label={props["aria-label"] ?? look["aria-label"]}
      className={withClassName(buttonClassName, className)}
      {...props}
      // Disabled but focusable, so the press that started the work doesn't lose its place.
      {...(busyLabel
        ? { "data-busy": "", "aria-busy": true, disabled: true, focusableWhenDisabled: true }
        : null)}
    >
      {busyLabel ? (
        <>
          <span className="-ms-0.5 grid size-4 shrink-0 place-items-center">
            <Spinner />
          </span>
          <span className="truncate">{busyLabel}</span>
        </>
      ) : (
        <ButtonContent icon={icon} iconEnd={iconEnd} size={size}>
          {children as ReactNode}
        </ButtonContent>
      )}
    </ButtonRoot>
  );
  return !look["data-square"] ? (
    button
  ) : (
    <Hint label={label} shortcut={shortcut}>
      {button}
    </Hint>
  );
}

export { Button, ButtonContent, buttonClassName, buttonLook };
export type { ButtonLookProps, ButtonProps, ButtonSize, ButtonVariant };
