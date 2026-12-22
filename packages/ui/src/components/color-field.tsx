// ColorField: a field showing the colour and its hex; the picker opens under it.
// <ColorField label="Tint colour" value={color} onValueChange={preview} onValueCommit={save} />
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
} from "@ui-sdk/react/color-picker";
import type { ComponentProps } from "react";

import { cn } from "../lib/cn";
import { fieldClassName } from "../lib/field";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

const thumbClassName =
  "size-3.5 -translate-1/2 rounded-full bg-(--color-picker-color) shadow-[0_0_0_2px_var(--hk-ink),0_0_0_3px_var(--hk-scrim)] outline-0 outline-offset-4 outline-hk-ring focus-visible:outline-2 has-[:focus-visible]:outline-2";

type ColorFieldProps = Pick<
  ComponentProps<typeof ColorPicker>,
  "value" | "defaultValue" | "disabled" | "onValueChange" | "onValueCommit"
> & { label: string; className?: string };

function ColorField({ label, className, ...props }: ColorFieldProps) {
  return (
    <ColorPicker {...props} aria-label={label} space="hsv" format="hex">
      <Popover>
        <PopoverTrigger
          aria-label={label}
          disabled={props.disabled}
          className={cn(fieldClassName, "w-55 cursor-default ps-2 select-none", className)}
        >
          <ColorPickerSwatch
            aria-hidden
            className="size-4 shrink-0 rounded-hk-sm bg-(--color-picker-color) shadow-[inset_0_0_0_1px_var(--hk-hair)]"
          />
          <ColorPickerSwatch aria-hidden className="uppercase tabular-nums">
            {({ value }) => <>{value}</>}
          </ColorPickerSwatch>
        </PopoverTrigger>
        <PopoverContent align="start" aria-label={label} className="flex w-55 flex-col gap-3 p-3">
          <ColorPickerArea className="relative h-32 w-full touch-none rounded-hk-md [background:var(--color-area-background)]">
            <ColorPickerAreaThumb className={thumbClassName} />
          </ColorPickerArea>
          <ColorPickerSlider
            channel="hue"
            className="relative h-2.5 w-full touch-none rounded-full [background:var(--color-slider-background)]"
          >
            <ColorPickerSliderThumb className={cn(thumbClassName, "top-1/2")} />
          </ColorPickerSlider>
          <ColorPickerInput aria-label="Hex" className={fieldClassName} />
        </PopoverContent>
      </Popover>
    </ColorPicker>
  );
}

export { ColorField };
