// Spinner: a quiet ring for work in progress. Use words ("Writing", "Running") in lists;
// the spinner is for controls that are busy, such as a pending button.
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

function Spinner({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="spinner"
      className={cn(
        "inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
