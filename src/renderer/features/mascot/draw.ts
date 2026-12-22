import type { Pose } from "./types";

export type Layer = readonly [drawing: Pose, column: number, row: number];

/** Stacks drawings into one pose, later ones on top, so a face or feet are drawn only once. */
export function drawPose(columns: number, rows: number, ...layers: Layer[]): Pose {
  const grid = Array.from({ length: rows }, () => Array.from({ length: columns }, () => " "));
  for (const [drawing, left, top] of layers) {
    drawing.forEach((line, y) => {
      [...line].forEach((key, x) => {
        const row = grid[top + y];
        if (key !== " " && row && left + x >= 0 && left + x < columns) row[left + x] = key;
      });
    });
  }
  return grid.map((row) => row.join(""));
}

/** One SVG path per colour, with each run of pixels as a single rectangle. */
export function getPosePaths(pose: Pose): Array<{ key: string; d: string }> {
  const paths = new Map<string, string>();
  pose.forEach((line, y) => {
    for (const { 0: run, index: x } of line.matchAll(/([^ ])\1*/g)) {
      const key = run.charAt(0);
      paths.set(key, `${paths.get(key) ?? ""}M${x} ${y}h${run.length}v1h-${run.length}z`);
    }
  });
  return [...paths].map(([key, d]) => ({ key, d }));
}
