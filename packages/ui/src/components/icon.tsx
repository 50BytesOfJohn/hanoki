// Icon: a Hugeicons glyph at one of the system's sizes. Decorative by default; give it a
// `label` only when nothing beside it names what it means.
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

type IconSize = 12 | 13 | 14 | 15 | 16;

type IconProps = Omit<ComponentProps<typeof HugeiconsIcon>, "icon" | "size"> & {
  icon: IconSvgElement;
  size?: IconSize;
  label?: string;
};

function Icon({ icon, size = 16, label, className, strokeWidth, ...props }: IconProps) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={strokeWidth ?? (size <= 13 ? 1.8 : 1.6)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      data-slot="icon"
      className={cn("shrink-0", className)}
      {...props}
    />
  );
}

export { Icon };
export type { IconProps, IconSize, IconSvgElement };
