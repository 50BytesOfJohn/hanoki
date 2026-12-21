import {
  Slider as Root,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
  SliderValue,
} from "@ui-sdk/react/slider";
import type { ComponentProps } from "react";
import { withClassName } from "../lib/class-name";

function Slider({
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof Root<number>>, "children" | "orientation"> & { label: string }) {
  return (
    <Root
      {...props}
      aria-label={label}
      className={withClassName("flex w-55 items-center gap-3 data-disabled:opacity-50", className)}
    >
      <SliderControl className="flex h-(--hk-control-h) flex-1 items-center px-2">
        <SliderTrack className="h-1 w-full rounded-full bg-hk-strong">
          <SliderIndicator className="rounded-full bg-hk-muted" />
          <SliderThumb
            aria-label={label}
            className="size-3.5 rounded-full bg-hk-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-hk-ring"
          />
        </SliderTrack>
      </SliderControl>
      <SliderValue className="w-11 text-end text-hk-label text-hk-soft tabular-nums" />
    </Root>
  );
}

export { Slider };
