import { describe, expect, it } from "vitest";
import { advanceMascot, createMascotState, PIXEL, type MascotState } from "./behaviour";
import { getPosePaths } from "./draw";
import { mascots } from "./registry";

/** Repeatable "random" numbers, so a failure can be run again. */
function createRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

describe.each(mascots)("$name", (mascot) => {
  const maxX = 400;
  const poses = [mascot.walk, mascot.greet, ...mascot.acts].flatMap((act) =>
    act.frames.map((frame) => frame.pose),
  );

  it("draws every pose at its size, in colours it has", () => {
    for (const pose of [mascot.still, ...poses]) {
      expect(pose).toHaveLength(mascot.rows);
      for (const line of pose) expect(line).toHaveLength(mascot.columns);
      for (const { key } of getPosePaths(pose)) expect(mascot.palette).toHaveProperty(key);
    }
  });

  it("stays on the lane, reaches both ends of it, and does everything it can", () => {
    const random = createRandom(7);
    const seen = new Set<MascotState["act"]>();
    const visited: number[] = [];
    let state = createMascotState(mascot);
    for (let i = 0; i < 30_000; i++) {
      state = advanceMascot(state, mascot, maxX, random);
      seen.add(state.act);
      visited.push(state.x);
    }
    expect(Math.min(...visited)).toBe(0);
    expect(Math.max(...visited)).toBe(maxX);
    for (const act of [mascot.walk, ...mascot.acts]) expect(seen).toContain(act);
  });

  it("comes back inside when the lane shrinks mid-walk", () => {
    const random = createRandom(7);
    let state: MascotState = {
      ...createMascotState(mascot),
      act: mascot.walk,
      x: 380,
      target: 400,
    };
    for (let i = 0; i < 500; i++) {
      state = advanceMascot(state, mascot, 100, random);
      expect(state.x).toBeLessThanOrEqual(100);
    }
  });

  it("doesn't walk where there's no room to", () => {
    const random = createRandom(7);
    let state = createMascotState(mascot);
    for (let i = 0; i < 500; i++) {
      state = advanceMascot(state, mascot, mascot.columns * PIXEL - 1, random);
      expect(state.act).not.toBe(mascot.walk);
    }
  });
});
