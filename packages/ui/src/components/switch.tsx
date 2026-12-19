// Switch: a setting that is on or off and takes effect at once. Provisional (DECISIONS.md,
// Settings round 1) until Buttons and fields designs it: a 32 × 18 px track, 15% ink off, ink on.
// <Switch aria-label="Show activity" checked={on} onCheckedChange={setOn} />
import { Switch as SwitchRoot, SwitchThumb } from "@ui-sdk/react/switch";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";

function Switch({ className, ...props }: ComponentProps<typeof SwitchRoot>) {
  return (
    <SwitchRoot
      className={withClassName(
        [
          "relative inline-flex h-4.5 w-8 shrink-0 cursor-default items-center rounded-full bg-hk-strong p-0.5",
          "transition-[background-color,opacity] duration-(--hk-motion-fast) ease-hk motion-reduce:transition-none",
          "data-checked:bg-hk-ink data-disabled:opacity-42",
          "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2",
        ].join(" "),
        className,
      )}
      {...props}
    >
      <SwitchThumb className="size-3.5 rounded-full bg-hk-ink opacity-75 transition-[translate,background-color,opacity] duration-(--hk-motion-fast) ease-hk motion-reduce:transition-none data-checked:translate-x-3.5 data-checked:bg-hk-surface data-checked:opacity-100 rtl:data-checked:-translate-x-3.5" />
    </SwitchRoot>
  );
}

export { Switch };
