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

// Rail: a 40 px column of islands down a window edge; a Spacer pushes the rest to the bottom.
// Its icons are 14 px with a 1.7 stroke (about 1 px drawn): lighter than 16 px beside 13 px text,
// and centred on whole pixels in a 28 px button.
function Rail({ className, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      data-slot="rail"
      className={cn(
        "flex h-full flex-col items-center gap-1.5 pb-1.5 [&_[data-slot=icon]]:size-3.5 [&_[data-slot=icon]_*]:[stroke-width:1.7]",
        className,
      )}
      {...props}
    />
  );
}

export { Island, Rail };
