// Input: the Soft field. A leading icon sits on the text edge, the value after it.
// <Input aria-label="Filter" icon={Search01Icon} placeholder="Filter" />
import { Input as InputRoot, InputGroup } from "@ui-sdk/react/input";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { fieldClassName, fieldInputClassName } from "../lib/field";
import { Icon, type IconSvgElement } from "./icon";

type InputProps = Omit<ComponentProps<typeof InputRoot>, "size" | "className"> & {
  className?: string;
  size?: "s" | "m" | "l";
  icon?: IconSvgElement;
  // Controls inside the field's end, such as a clear button, one size down.
  end?: ReactNode;
};

function Input({ size = "m", icon, end, className, ...props }: InputProps) {
  return (
    <InputGroup data-size={size} className={cn(fieldClassName, className)}>
      {icon ? <Icon icon={icon} size={size === "s" ? 14 : 16} className="text-hk-muted" /> : null}
      <InputRoot className={fieldInputClassName} {...props} />
      {end ? <span className={cn("-me-2.5 flex shrink-0 items-center gap-0.5")}>{end}</span> : null}
    </InputGroup>
  );
}

export { Input };
export type { InputProps };
