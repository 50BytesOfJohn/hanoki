// Switch: a setting that is on or off and takes effect at once (DECISIONS.md, Switch · round 1).
// Squircle + Sweep: the fields' corner, and ink that fills the track as the knob travels.
// <Switch aria-label="Show activity" checked={on} onCheckedChange={setOn} />
// Sizes: s in the frame's 26 px rows, m (default) in the frame and Settings, l on pages.
import { Switch as SwitchRoot, SwitchThumb } from "@ui-sdk/react/switch";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";

type SwitchSize = "s" | "m" | "l";

const root = [
  // Geometry: track, knob and their concentric corners, per size. --kw widens the knob on press.
  "[--w:32px] [--h:18px] [--k:14px] [--r:6px] [--kr:4px] [--kw:var(--k)]",
  "data-[size=s]:[--w:26px] data-[size=s]:[--h:16px] data-[size=s]:[--k:12px] data-[size=s]:[--r:5px] data-[size=s]:[--kr:3px]",
  "data-[size=l]:[--w:38px] data-[size=l]:[--h:22px] data-[size=l]:[--k:18px] data-[size=l]:[--r:8px] data-[size=l]:[--kr:6px]",
  "relative inline-flex h-(--h) w-(--w) shrink-0 cursor-default items-center rounded-(--r) p-0.5",
  // The track is --track; the ink fill is a gradient sized 0 → 100% from the start edge, on the knob's
  // duration and curve, so the fill's edge stays under the knob. Once on, the track takes the fill's
  // colour after the sweep, so no grey shows at the anti-aliased corners.
  "[--track:var(--hk-strong)] [--fill:var(--hk-ink)]",
  "not-data-checked:not-data-disabled:shadow-[inset_0_0_0_1px_var(--hk-control-edge)]",
  "bg-(--track) bg-[image:linear-gradient(var(--fill),var(--fill))] bg-size-[0%_100%] bg-left bg-no-repeat rtl:bg-right",
  "data-checked:bg-size-[100%_100%] data-checked:[--track:var(--fill)]",
  "[transition:background-size_var(--hk-motion-switch)_var(--hk-ease),background-color_var(--hk-motion-fast)_var(--hk-ease)]",
  "data-checked:[transition:background-size_var(--hk-motion-switch)_var(--hk-ease),background-color_0s_linear_var(--hk-motion-switch)]",
  "motion-reduce:transition-none",
  // Hover: one step on the part that shows, the track when off, the fill when on.
  "not-data-checked:hover:not-data-disabled:[--track:color-mix(in_oklab,var(--hk-ink)_20%,transparent)]",
  "data-checked:hover:not-data-disabled:[--fill:color-mix(in_oklab,var(--hk-ink)_86%,var(--hk-surface))]",
  "active:not-data-disabled:[--kw:calc(var(--k)+4px)]",
  // Disabled has its own quiet colours: 42% of everything left the off knob nearly invisible on dark.
  "not-data-checked:data-disabled:[--track:color-mix(in_oklab,var(--hk-ink)_8%,transparent)]",
  "data-checked:data-disabled:[--fill:color-mix(in_oklab,var(--hk-ink)_34%,transparent)]",
  "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2",
].join(" ");

const thumb = [
  "block h-(--k) w-(--kw) rounded-(--kr) bg-[color-mix(in_oklab,var(--hk-ink)_75%,transparent)]",
  "data-checked:translate-x-[calc(var(--w)-var(--kw)-4px)] data-checked:bg-hk-surface rtl:data-checked:-translate-x-[calc(var(--w)-var(--kw)-4px)]",
  "not-data-checked:data-disabled:bg-[color-mix(in_oklab,var(--hk-ink)_34%,transparent)]",
  "transition-[translate,width,background-color] duration-(--hk-motion-switch) ease-hk motion-reduce:transition-none",
].join(" ");

function Switch({
  className,
  size,
  ...props
}: ComponentProps<typeof SwitchRoot> & { size?: SwitchSize }) {
  return (
    <SwitchRoot data-size={size ?? "m"} className={withClassName(root, className)} {...props}>
      <SwitchThumb className={thumb} />
    </SwitchRoot>
  );
}

export { Switch };
export type { SwitchSize };
