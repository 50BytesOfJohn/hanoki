// Toolbar: a small floating bar of controls over what they act on, such as selected text.
// <Toolbar aria-label="Formatting">
//   <Toggle size="s" icon={TextBoldIcon} label="Bold" pressed={…} onPressedChange={…} />
//   <ToolbarSeparator />
//   <ToolbarButton icon={Link01Icon} label="Link" onClick={…} />
// </Toolbar>
// One tab stop; arrows move inside. A press leaves the text's selection and focus where they are.
// `ground="plain"` drops the popup material, for controls that sit on their own ground.
import {
  Toolbar as ToolbarRoot,
  ToolbarButton as ToolbarButtonRoot,
  ToolbarSeparator as ToolbarSeparatorRoot,
} from "@ui-sdk/react/toolbar";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import { Button, type ButtonProps } from "./button";

function Toolbar({
  ground = "pop",
  className,
  onMouseDown,
  ...props
}: ComponentProps<typeof ToolbarRoot> & { ground?: "pop" | "plain" }) {
  return (
    <ToolbarRoot
      className={withClassName(
        cn(
          "flex w-max items-center gap-0.5 font-hk-ui",
          ground === "pop" &&
            "rounded-hk-xl bg-hk-glass p-1 text-hk-ink shadow-hk-pop backdrop-blur-[24px] backdrop-saturate-150",
        ),
        className,
      )}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
      }}
      {...props}
    />
  );
}

function ToolbarButton({ size = "s", variant = "ghost", ...props }: ButtonProps) {
  return <ToolbarButtonRoot render={<Button size={size} variant={variant} {...props} />} />;
}

function ToolbarSeparator({ className, ...props }: ComponentProps<typeof ToolbarSeparatorRoot>) {
  return (
    <ToolbarSeparatorRoot
      className={withClassName("mx-1 h-4 w-px bg-hk-hair", className)}
      {...props}
    />
  );
}

export { Toolbar, ToolbarButton, ToolbarSeparator };
