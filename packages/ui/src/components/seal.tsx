// Seal: the 6 px sage square that says “this one is yours, in use”: the open item, the model or
// level in use, the choice in a menu. Never a check mark.
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

function Seal({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="seal"
      className={cn("inline-block size-1.5 shrink-0 rounded-[1px] bg-hk-accent", className)}
      {...props}
    />
  );
}

export { Seal };
