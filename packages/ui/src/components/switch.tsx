// Switch: a setting that is on or off and takes effect at once (DECISIONS.md, Switch · round 2).
// Dusk: a sunk track, a fill in the theme's tint, touched by its second hue, under a fine grain, uncovered as
// a softly raised knob travels.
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
  "relative isolate inline-flex h-(--h) w-(--w) shrink-0 cursor-default items-center rounded-(--r) p-0.5",
  "bg-(--hk-switch-track) shadow-(--hk-switch-track-edge) data-checked:shadow-none transition-[background-color] duration-(--hk-motion-fast) ease-hk",
  // The fill (before) and its grain (after) stay still and are uncovered from the start edge, on the
  // knob's duration and curve, so the gradient never stretches.
  "[--angle:100deg] [--covered:inset(0_100%_0_0)] rtl:[--angle:-100deg] rtl:[--covered:inset(0_0_0_100%)]",
  "before:absolute before:inset-0 before:rounded-[inherit] before:[clip-path:var(--covered)] data-checked:before:[clip-path:inset(0)]",
  "before:bg-[linear-gradient(var(--angle)_in_oklab,var(--hk-switch-fill-start),var(--hk-switch-fill)_30%,var(--hk-switch-fill-end))] before:shadow-(--hk-switch-well)",
  "before:[transition:clip-path_var(--hk-motion-switch)_var(--hk-ease),filter_var(--hk-motion-fast)_var(--hk-ease)]",
  "after:absolute after:inset-0 after:rounded-[inherit] after:[clip-path:var(--covered)] data-checked:after:[clip-path:inset(0)]",
  "after:bg-(image:--hk-grain) after:bg-size-[128px_128px] after:opacity-40 after:mix-blend-overlay",
  "after:[transition:clip-path_var(--hk-motion-switch)_var(--hk-ease)]",
  "motion-reduce:transition-none motion-reduce:before:transition-none motion-reduce:after:transition-none",
  // Hover: one step on the part that shows. Press: the knob widens toward its travel.
  "hover:not-data-disabled:bg-(--hk-switch-track-hover) hover:not-data-disabled:before:brightness-93 hover:not-data-disabled:before:saturate-112",
  "active:not-data-disabled:[--kw:calc(var(--k)+4px)]",
  // Disabled has its own quiet, flat colours: fading everything left the off knob nearly invisible.
  "data-disabled:bg-(--hk-switch-track-disabled) data-disabled:shadow-none data-disabled:before:bg-(--hk-switch-fill-disabled) data-disabled:before:bg-none data-disabled:before:shadow-none data-disabled:after:hidden",
  "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2",
  // Forced colours drop the fill and shadows, so the state is said in system colours.
  "forced-colors:border forced-colors:p-px forced-colors:before:hidden forced-colors:after:hidden forced-colors:data-checked:bg-[Highlight] forced-colors:data-checked:forced-color-adjust-none",
].join(" ");

const thumb = [
  "relative z-1 block h-(--k) w-(--kw) rounded-(--kr) bg-(--hk-switch-knob) bg-(image:--hk-switch-sheen) shadow-(--hk-switch-knob-shadow)",
  "data-checked:translate-x-[calc(var(--w)-var(--kw)-4px)] data-checked:bg-(--hk-switch-knob-on) rtl:data-checked:-translate-x-[calc(var(--w)-var(--kw)-4px)]",
  "data-disabled:bg-(--hk-switch-knob-disabled) data-disabled:bg-none data-disabled:shadow-none data-checked:data-disabled:bg-(--hk-switch-knob-on-disabled)",
  "transition-[translate,width,background-color] duration-(--hk-motion-switch) ease-hk motion-reduce:transition-none",
  "forced-colors:bg-[ButtonText] forced-colors:bg-none forced-colors:forced-color-adjust-none forced-colors:data-checked:bg-[HighlightText]",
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
