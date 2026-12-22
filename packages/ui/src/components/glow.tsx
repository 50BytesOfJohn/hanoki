// Glow: the app icon's light behind an empty page. Sage from the top left, earth from the bottom
// right, under a fine grain; in a tinted theme, the tint's colours. Decoration only: it fills the nearest positioned parent, so later
// siblings need `relative` to paint above it.
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

function Glow({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="glow"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ease-hk forced-colors:hidden motion-reduce:transition-none starting:opacity-0",
        className,
      )}
      {...props}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_0%_0%,var(--hk-glow-sage),transparent),radial-gradient(ellipse_70%_60%_at_100%_100%,var(--hk-glow-earth),transparent)]" />
      <div className="absolute inset-0 bg-(image:--hk-grain) bg-size-[230px_230px] opacity-(--hk-grain-strength)" />
    </div>
  );
}

export { Glow };
