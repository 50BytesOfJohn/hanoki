import { useEffect, useRef, useState } from "react";

// The app's own mascot. These files are plain data and functions, with nothing of the app in them.
import {
  PIXEL,
  advanceMascot,
  createMascotState,
  startAct,
} from "../../../../src/renderer/features/mascot/behaviour";
import { getPosePaths } from "../../../../src/renderer/features/mascot/draw";
import { bush } from "../../../../src/renderer/features/mascot/mascots/bush";

/** The bush from the app's bottom bar, let out for a walk along the edge it is placed on. */
export function MascotWalk() {
  const lane = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [isMoving, setIsMoving] = useState(false);
  const [state, setState] = useState(() => createMascotState(bush));
  const maxX = Math.max(0, width - bush.columns * PIXEL);

  useEffect(() => {
    if (!lane.current) return;
    const size = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const visibility = new IntersectionObserver(([entry]) =>
      setIsMoving(Boolean(entry?.isIntersecting) && !still),
    );
    size.observe(lane.current);
    visibility.observe(lane.current);
    return () => {
      size.disconnect();
      visibility.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isMoving || maxX === 0) return;
    const timer = window.setTimeout(
      () => setState(advanceMascot(state, bush, maxX, Math.random)),
      state.frame.ms,
    );
    return () => window.clearTimeout(timer);
  }, [state, maxX, isMoving]);

  return (
    <div ref={lane} aria-hidden className="mascot-lane">
      <svg
        width={bush.columns * PIXEL}
        height={bush.rows * PIXEL}
        viewBox={`0 0 ${bush.columns} ${bush.rows}`}
        shapeRendering="crispEdges"
        style={{
          transform: `translate(${Math.min(state.x, maxX)}px, ${-(state.frame.lift ?? 0) * PIXEL}px) scaleX(${state.facing})`,
        }}
        onClick={() => setState(startAct(state, bush.greet, maxX, Math.random))}
      >
        {getPosePaths(state.frame.pose).map(({ key, d }) => (
          <path key={key} d={d} fill={bush.palette[key]} />
        ))}
      </svg>
    </div>
  );
}
