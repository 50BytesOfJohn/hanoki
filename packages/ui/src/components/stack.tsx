// Stack and Spacer: spacing from the system's rules instead of margins.
// gap: group 4 px (one setting), label 6 px (label to control), section 16 px (between groups).
// <Stack gap="section"><Stack gap="group">…</Stack><Stack gap="group">…</Stack></Stack>
import type { ComponentProps, CSSProperties } from "react";

import { cn } from "../lib/cn";

type Gap = "none" | "group" | "label" | "section";

const GAP = {
  none: "0px",
  group: "var(--hk-space-group)",
  label: "var(--hk-space-label)",
  section: "var(--hk-space-section)",
} satisfies Record<Gap, string>;

type StackProps = ComponentProps<"div"> & {
  gap?: Gap;
  direction?: "column" | "row";
  align?: CSSProperties["alignItems"];
};

function Stack({
  gap = "none",
  direction = "column",
  align,
  className,
  style,
  ...props
}: StackProps) {
  return (
    <div
      data-slot="stack"
      className={cn("flex min-w-0", direction === "column" ? "flex-col" : "flex-row", className)}
      style={{ gap: GAP[gap], alignItems: align, ...style }}
      {...props}
    />
  );
}

// No size: takes the free space (pushes what follows to the end). A size: a fixed gap.
function Spacer({ size, className, ...props }: ComponentProps<"div"> & { size?: Gap }) {
  return (
    <div
      aria-hidden
      data-slot="spacer"
      className={cn(size ? "shrink-0" : "flex-1", className)}
      style={size ? { flexBasis: GAP[size] } : undefined}
      {...props}
    />
  );
}

export { Spacer, Stack };
export type { Gap, StackProps };
