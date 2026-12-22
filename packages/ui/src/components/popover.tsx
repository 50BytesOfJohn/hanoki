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

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import { popupClassName } from "../lib/popup";

// `frame`: a small window, as the model picker. Its page (`--pop`) sits on a darker frame with one
// 6 px gutter; sections and the footer sit flat on the frame.
function PopoverContent({
  className,
  sideOffset = 6,
  frame,
  ...props
}: ComponentProps<typeof PopoverContentRoot> & { frame?: boolean }) {
  return (
    <PopoverContentRoot
      data-hk-canvas="solid"
      sideOffset={sideOffset}
      className={withClassName(
        cn(
          popupClassName,
          "select-auto",
          frame &&
            "max-w-[calc(100vw-2rem)] rounded-[14px] bg-hk-panel p-1.5 pb-0 backdrop-blur-none",
        ),
        className,
      )}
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

// Words in a popover, on the menu's item edge.
function PopoverBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-body"
      className={cn("px-2 py-1.5 text-hk-list text-hk-soft", className)}
      {...props}
    />
  );
}

export {
  Popover,
  PopoverBody,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  createPopoverController,
};
