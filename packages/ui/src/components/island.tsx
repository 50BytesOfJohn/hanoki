// Island: one soft ground (4.5% ink, 10 px radius) holding a group of buttons, as in the rails
// and the picker's view switch. The gap between islands replaces a divider.
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

function Island({
  orientation = "vertical",
  className,
  ...props
}: ComponentProps<"div"> & { orientation?: "vertical" | "horizontal" }) {
  return (
    <div
      data-slot="island"
      data-orientation={orientation}
      className={cn(
        "flex shrink-0 items-center gap-0.5 rounded-hk-xl bg-hk-island p-0.5",
        orientation === "vertical" ? "flex-col" : "flex-row",
        className,
      )}
      {...props}
    />
  );
}

export { Island };
