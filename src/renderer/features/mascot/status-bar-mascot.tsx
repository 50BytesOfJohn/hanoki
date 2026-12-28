import * as React from "react";
import { useStore } from "zustand";
import { useShownScope } from "@/features/appearance/shown";
import { advanceMascot, createMascotState, PIXEL, startAct } from "./behaviour";
import { MascotSprite } from "./mascot-sprite";
import { getMascot } from "./registry";
import { getMascotPreferences } from "./store";
import type { Mascot } from "./types";

/** The mascot's walk: whatever room the status bar's text leaves. Nothing when it's turned off. */
export function StatusBarMascot() {
  const { enabled, mascotId } = useStore(getMascotPreferences(useShownScope()));
  if (!enabled) return null;
  const mascot = getMascot(mascotId);
  return <MascotLane key={mascot.id} mascot={mascot} />;
}

function MascotLane({ mascot }: { mascot: Mascot }) {
  const laneRef = React.useRef<HTMLDivElement>(null);
  const [laneWidth, setLaneWidth] = React.useState(0);
  const [state, setState] = React.useState(() => createMascotState(mascot));
  const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
  const isPageVisible = usePageVisible();

  React.useLayoutEffect(() => {
    const lane = laneRef.current;
    if (!lane) return;
    const observer = new ResizeObserver(() => setLaneWidth(lane.clientWidth));
    observer.observe(lane);
    return () => observer.disconnect();
  }, []);

  const maxX = laneWidth - mascot.columns * PIXEL;
  const hasRoom = maxX >= 0;
  const isMoving = hasRoom && isPageVisible && !isStill;

  // One timer per frame, a few a second, and none while nobody can see it.
  React.useEffect(() => {
    if (!isMoving) return;
    const timer = window.setTimeout(
      () => setState(advanceMascot(state, mascot, maxX, Math.random)),
      state.frame.ms,
    );
    return () => window.clearTimeout(timer);
  }, [state, mascot, maxX, isMoving]);

  const x = Math.min(state.x, maxX);
  const lift = isStill ? 0 : (state.frame.lift ?? 0) * PIXEL;

  return (
    <div ref={laneRef} aria-hidden className="relative h-full min-w-0 flex-1 overflow-hidden">
      {hasRoom ? (
        <MascotSprite
          mascot={mascot}
          pose={isStill ? mascot.still : state.frame.pose}
          className="absolute bottom-0.5 left-0"
          style={{ transform: `translate(${x}px, ${-lift}px) scaleX(${state.facing})` }}
          onClick={() => setState(startAct(state, mascot.greet, maxX, Math.random))}
        />
      ) : null}
    </div>
  );
}

function useMediaQuery(query: string): boolean {
  return React.useSyncExternalStore(
    React.useCallback(
      (onChange) => {
        const media = window.matchMedia(query);
        media.addEventListener("change", onChange);
        return () => media.removeEventListener("change", onChange);
      },
      [query],
    ),
    () => window.matchMedia(query).matches,
  );
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function usePageVisible(): boolean {
  return React.useSyncExternalStore(subscribeToVisibility, () => !document.hidden);
}
