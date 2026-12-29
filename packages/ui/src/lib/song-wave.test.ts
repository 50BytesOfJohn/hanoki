import { describe, expect, it } from "vitest";

import { getWaveLength, getWavePath, WAVE_FRAMES, WAVE_HEIGHT } from "./song-wave";

describe("getWaveLength", () => {
  it("leaves a short start plain, then grows to its full length", () => {
    expect([0, 39, 40, 97.5, 150, 600].map(getWaveLength)).toEqual([0, 0, 40, 90, 150, 150]);
  });
});

describe("getWavePath", () => {
  const frames = getWavePath(150)
    .split("M")
    .slice(1)
    .map((frame) => frame.split("L").map((point) => point.split(" ").map(Number)));

  it("draws every frame on its own row, level at both ends", () => {
    expect(frames).toHaveLength(WAVE_FRAMES);
    frames.forEach((points, index) => {
      const middle = index * WAVE_HEIGHT + WAVE_HEIGHT / 2;
      expect(points[0]).toEqual([0, middle]);
      expect(points.at(-1)).toEqual([150, middle]);
      // Half the 4 px line has to fit too, or the next frame would show at the edge.
      for (const [, y = 0] of points) expect(Math.abs(y - middle)).toBeLessThan(8);
    });
  });

  it("loops without a jump", () => {
    const getShift = (from: number, to: number) =>
      Math.max(
        ...frames[from]!.map(([, y = 0], index) =>
          Math.abs(y - from * WAVE_HEIGHT - (frames[to]![index]![1]! - to * WAVE_HEIGHT)),
        ),
      );
    expect(getShift(WAVE_FRAMES - 1, 0)).toBeLessThan(getShift(0, 1) * 1.5);
  });
});
