import type { Act, Frame, Mascot } from "./types";

/** Screen pixels per pixel of the drawing. */
export const PIXEL = 2;

export interface MascotState {
  /** From the lane's left edge, in screen pixels. */
  x: number;
  facing: 1 | -1;
  act: Act;
  frame: Frame;
  frameIndex: number;
  /** How many more times the act plays after this one. */
  repeatsLeft: number;
  /** Where it is walking to; null while it does something else. */
  target: number | null;
}

type Random = () => number;

/** Starts at the left, standing a moment before its first walk. */
export function createMascotState(mascot: Mascot): MascotState {
  const frame = { pose: mascot.still, ms: 1200 };
  return {
    x: 0,
    facing: 1,
    act: { frames: [frame] },
    frame,
    frameIndex: 0,
    repeatsLeft: 0,
    target: null,
  };
}

/** The next frame. `maxX` is the furthest right it can stand, which changes with the window. */
export function advanceMascot(
  state: MascotState,
  mascot: Mascot,
  maxX: number,
  random: Random,
): MascotState {
  const { act, frameIndex, repeatsLeft, target } = state;
  const isLastFrame = frameIndex + 1 >= act.frames.length;

  if (target !== null) {
    const hasArrived = state.facing === 1 ? state.x >= Math.min(target, maxX) : state.x <= target;
    if (hasArrived) return startAct(state, pickAct(mascot, random), maxX, random);
    return showFrame(state, isLastFrame ? 0 : frameIndex + 1, maxX);
  }
  if (!isLastFrame) return showFrame(state, frameIndex + 1, maxX);
  if (repeatsLeft > 0) return showFrame({ ...state, repeatsLeft: repeatsLeft - 1 }, 0, maxX);
  return startWalk(state, mascot, maxX, random);
}

export function startAct(state: MascotState, act: Act, maxX: number, random: Random): MascotState {
  const [min, max] = act.repeat ?? [1, 1];
  const plays = min + Math.floor(random() * (max - min + 1));
  return showFrame({ ...state, act, repeatsLeft: plays - 1, target: null }, 0, maxX);
}

function startWalk(state: MascotState, mascot: Mascot, maxX: number, random: Random): MascotState {
  // Too little room for a walk to look like one.
  if (maxX < mascot.columns * PIXEL) return startAct(state, pickAct(mascot, random), maxX, random);
  const x = Math.min(state.x, maxX);
  const spot = random() * maxX;
  // A spot too near becomes the far end, so every walk goes somewhere.
  const isNear = Math.abs(spot - x) < maxX / 4;
  const target = isNear ? (x < maxX / 2 ? maxX : 0) : spot;
  return showFrame(
    { ...state, x, facing: target > x ? 1 : -1, act: mascot.walk, repeatsLeft: 0, target },
    0,
    maxX,
  );
}

function showFrame(state: MascotState, frameIndex: number, maxX: number): MascotState {
  const frame = state.act.frames[frameIndex] ?? state.frame;
  const x = state.x + state.facing * (frame.step ?? 0) * PIXEL;
  return { ...state, frame, frameIndex, x: Math.max(0, Math.min(x, maxX)) };
}

function pickAct(mascot: Mascot, random: Random): Act {
  const total = mascot.acts.reduce((sum, act) => sum + act.weight, 0);
  let left = random() * total;
  return mascot.acts.find((act) => (left -= act.weight) < 0) ?? mascot.greet;
}
