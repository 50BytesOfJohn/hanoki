// Meter: a small bar for a measured amount, like the context used. Amber from `warnAt`.
import { Meter as MeterRoot, MeterIndicator, MeterTrack } from "@ui-sdk/react/meter";
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";

type MeterProps = ComponentProps<typeof MeterRoot> & { warnAt?: number };

function Meter({ value = 0, max = 100, warnAt, className, ...props }: MeterProps) {
  const warn = warnAt !== undefined && value !== null && value >= warnAt;
  return (
    <MeterRoot value={value} max={max} className={cn("inline-flex", className)} {...props}>
      <MeterTrack className="h-1 w-8 overflow-hidden rounded-full bg-hk-active">
        <MeterIndicator
          className={cn("h-full rounded-full", warn ? "bg-hk-warn" : "bg-hk-muted")}
        />
      </MeterTrack>
    </MeterRoot>
  );
}

export { Meter };
