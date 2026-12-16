// Toggle: a button that stays on (aria-pressed), 10% ground and ink while on.
// <Toggle icon={SidebarLeftIcon} label="Library" pressed={open} onPressedChange={setOpen} />
import { Toggle as ToggleRoot } from "@ui-sdk/react/toggle";
import type { ComponentProps, ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { ButtonContent, buttonClassName, buttonLook, type ButtonLookProps } from "./button";
import { Hint } from "./tooltip";

type ToggleProps = ComponentProps<typeof ToggleRoot> & Omit<ButtonLookProps, "variant">;

function Toggle({
  size,
  icon,
  iconEnd,
  label,
  shortcut,
  square,
  className,
  children,
  ...props
}: ToggleProps) {
  const look = buttonLook({ variant: "toggle", size, icon, label, square, children });
  const toggle = (
    <ToggleRoot
      {...look}
      aria-label={props["aria-label"] ?? look["aria-label"]}
      className={withClassName(buttonClassName, className)}
      {...props}
    >
      <ButtonContent icon={icon} iconEnd={iconEnd} size={size}>
        {children as ReactNode}
      </ButtonContent>
    </ToggleRoot>
  );
  return !look["data-square"] ? (
    toggle
  ) : (
    <Hint label={label} shortcut={shortcut}>
      {toggle}
    </Hint>
  );
}

export { Toggle };
export type { ToggleProps };
