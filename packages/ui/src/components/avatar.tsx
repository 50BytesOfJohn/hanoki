// Avatar: the small square picture of something of yours, such as a workspace. Decorative: its name
// always stands beside it or in the control's label.
// <Avatar src={url} size="l" fallback={otherUrl} />
// Sizes: s 16 px (a row's icon column), m 22 px (in a frame button), l 36 px (a page's title), xl 40 px.
// `quiet` steps it back until its button is on or under the pointer, as icons go from muted to ink.
// Choosing one: <AvatarPicker aria-label="Avatar" value={id} onValueChange={choose}> around
// <AvatarOption value="fox" label="Fox" src={fox} />. One tab stop; arrows move, Enter picks.
import {
  Avatar as AvatarRoot,
  AvatarFallback as AvatarFallbackRoot,
  AvatarImage as AvatarImageRoot,
} from "@ui-sdk/react/avatar";
import { Toggle as ToggleRoot, ToggleGroup as ToggleGroupRoot } from "@ui-sdk/react/toggle";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import { Hint } from "./tooltip";

type AvatarSize = "s" | "m" | "l" | "xl";

type AvatarProps = Omit<ComponentProps<typeof AvatarRoot>, "children"> & {
  src: string;
  // Shown instead when `src` can't be loaded.
  fallback?: string;
  size?: AvatarSize;
  quiet?: boolean;
};

const pictureClassName = "size-full object-cover";

function Avatar({ src, fallback, size = "m", quiet, className, ...props }: AvatarProps) {
  return (
    <AvatarRoot
      aria-hidden
      data-size={size}
      className={withClassName(
        cn(
          "block size-(--avatar) shrink-0 overflow-hidden rounded-(--avatar-r) bg-hk-hover select-none",
          "[--avatar-r:6px] [--avatar:22px] data-[size=l]:[--avatar-r:var(--hk-radius-xl)] data-[size=l]:[--avatar:36px] data-[size=s]:[--avatar-r:4px] data-[size=s]:[--avatar:16px] data-[size=xl]:[--avatar-r:var(--hk-radius-xl)] data-[size=xl]:[--avatar:40px]",
          quiet &&
            "opacity-55 transition-opacity duration-(--hk-motion-fast) ease-hk in-[button:hover]:opacity-100 in-aria-pressed:opacity-100 motion-reduce:transition-none",
        ),
        className,
      )}
      {...props}
    >
      <AvatarImageRoot
        src={src}
        alt=""
        decoding="async"
        draggable={false}
        className={pictureClassName}
      />
      {fallback ? (
        <AvatarFallbackRoot delay={600}>
          <img src={fallback} alt="" draggable={false} className={pictureClassName} />
        </AvatarFallbackRoot>
      ) : null}
    </AvatarRoot>
  );
}

// Pulled out by the ring's 3 px, so the pictures themselves stand on the text edge.
function AvatarPicker({
  value,
  onValueChange,
  className,
  ...props
}: Omit<
  ComponentProps<typeof ToggleGroupRoot>,
  "value" | "defaultValue" | "onValueChange" | "multiple" | "deselectable"
> & { value: string; onValueChange: (value: string) => void }) {
  return (
    <ToggleGroupRoot
      value={[value]}
      onValueChange={([next]) => {
        if (typeof next === "string") onValueChange(next);
      }}
      deselectable={false}
      className={withClassName("-mx-0.75 flex flex-wrap gap-2", className)}
      {...props}
    />
  );
}

// The picked one has an ink ring, which stays clear of the picture whatever its colours are.
function AvatarOption({
  label,
  src,
  className,
  ...props
}: Omit<ComponentProps<typeof ToggleRoot>, "children"> & { label: string; src: string }) {
  return (
    <Hint label={label}>
      <ToggleRoot
        aria-label={label}
        className={withClassName(
          cn(
            "grid size-11.5 shrink-0 place-items-center rounded-[13px] outline-0 outline-offset-2 outline-hk-ring select-none focus-visible:outline-2",
            "transition-[background-color,box-shadow] duration-(--hk-motion-fast) ease-hk hover:bg-hk-hover motion-reduce:transition-none",
            "aria-pressed:shadow-[inset_0_0_0_1.5px_var(--hk-ink)] forced-colors:aria-pressed:border-2",
            "aria-disabled:opacity-42 data-disabled:opacity-42",
          ),
          className,
        )}
        {...props}
      >
        <Avatar src={src} size="xl" />
      </ToggleRoot>
    </Hint>
  );
}

export { Avatar, AvatarOption, AvatarPicker };
export type { AvatarProps, AvatarSize };
