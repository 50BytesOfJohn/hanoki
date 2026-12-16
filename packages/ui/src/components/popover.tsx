// Popover: the menu material holding anything interactive (status bar details, pickers).
import {
  Popover,
  PopoverClose,
  PopoverContent as PopoverContentRoot,
  PopoverDescription,
  PopoverTitle as PopoverTitleRoot,
  PopoverTrigger,
  createPopoverController,
} from "@ui-sdk/react/popover";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";
import { popupClassName } from "../lib/popup";

function PopoverContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof PopoverContentRoot>) {
  return (
    <PopoverContentRoot
      sideOffset={sideOffset}
      className={withClassName(`${popupClassName} select-auto`, className)}
      {...props}
    />
  );
}

function PopoverTitle({ className, ...props }: ComponentProps<typeof PopoverTitleRoot>) {
  return (
    <PopoverTitleRoot
      className={withClassName("px-2 pt-1 pb-1.5 text-hk-ui font-semibold", className)}
      {...props}
    />
  );
}

export {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  createPopoverController,
};
