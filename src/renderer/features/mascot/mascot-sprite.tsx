import * as React from "react";
import { PIXEL } from "./behaviour";
import { getPosePaths } from "./draw";
import type { Mascot, Pose } from "./types";

/** One pose of a mascot. Decoration: hidden from screen readers. */
export function MascotSprite({
  mascot,
  pose = mascot.still,
  ...props
}: { mascot: Mascot; pose?: Pose } & Omit<React.ComponentProps<"svg">, "children">) {
  const paths = React.useMemo(() => getPosePaths(pose), [pose]);
  return (
    <svg
      aria-hidden
      width={mascot.columns * PIXEL}
      height={mascot.rows * PIXEL}
      viewBox={`0 0 ${mascot.columns} ${mascot.rows}`}
      shapeRendering="crispEdges"
      {...props}
    >
      {paths.map(({ key, d }) => (
        <path key={key} d={d} fill={mascot.palette[key]} />
      ))}
    </svg>
  );
}
