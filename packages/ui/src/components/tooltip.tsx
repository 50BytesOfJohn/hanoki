// Tooltip: a short name or hint on hover and focus, with an optional shortcut.
// <Tooltip shortcut="mod+k"><TooltipTrigger render={<Button … />} /><TooltipContent>Search</TooltipContent></Tooltip>
import {
  Tooltip as TooltipRoot,
  TooltipContent as TooltipContentRoot,
  TooltipShortcut as TooltipShortcutRoot,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import type { ComponentProps, ReactElement } from "react";

import { withClassName } from "../lib/class-name";

function Tooltip({ delay = 500, ...props }: ComponentProps<typeof TooltipRoot>) {
  return <TooltipRoot delay={delay} {...props} />;
}

function TooltipContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: ComponentProps<typeof TooltipContentRoot>) {
  return (
    <TooltipContentRoot
      sideOffset={sideOffset}
      className={withClassName(
        "pointer-events-none flex items-center gap-2 rounded-hk-sm bg-hk-pop px-2 py-1 text-hk-label text-hk-soft shadow-hk-pop transition-opacity duration-(--hk-motion-fast) ease-hk data-ending-style:opacity-0 data-starting-style:opacity-0 data-instant:transition-none",
        className,
      )}
      {...props}
    >
      {children}
    </TooltipContentRoot>
  );
}

function TooltipShortcut({ className, ...props }: ComponentProps<typeof TooltipShortcutRoot>) {
  return (
    <TooltipShortcutRoot
      className={withClassName("text-hk-muted tabular-nums", className)}
      {...props}
    />
  );
}

// Hint: the common case, a name (and shortcut) for one control, usually an icon button.
function Hint({
  label,
  shortcut,
  side,
  children,
}: {
  label?: string;
  shortcut?: string;
  side?: ComponentProps<typeof TooltipContentRoot>["side"];
  children: ReactElement;
}) {
  if (!label) return children;
  return (
    <Tooltip shortcut={shortcut}>
      <TooltipTrigger render={children} />
      <TooltipContent side={side}>
        {label}
        {shortcut ? <TooltipShortcut /> : null}
      </TooltipContent>
    </Tooltip>
  );
}

export { Hint, Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger };
