/** One drawing, a string per row. Each character is a palette key; a space is empty. */
export type Pose = readonly string[];

/** One moment of an animation. `step` and `lift` are in the drawing's own pixels. */
export interface Frame {
  pose: Pose;
  ms: number;
  /** How far it moves forward as this frame starts. */
  step?: number;
  /** How high it is off the ground. */
  lift?: number;
}

export interface Act {
  frames: readonly Frame[];
  /** Plays this many times, picked between the two. Once if left out. */
  repeat?: readonly [min: number, max: number];
}

/**
 * A mascot is only data: drawings and what it does with them. To add one, write a file like
 * `mascots/bush.ts` and list it in `registry.ts`.
 */
export interface Mascot {
  id: string;
  name: string;
  /** The size of every pose, in its own pixels. At most 16 rows fit the status bar. */
  columns: number;
  rows: number;
  /** Palette key to CSS colour, from `--hk-*` tokens. */
  palette: Readonly<Record<string, string>>;
  /** Shown in Settings, and all it does when motion is reduced. */
  still: Pose;
  /** Drawn facing right, and turned around to go left. */
  walk: Act;
  /** What it does between walks. A higher weight comes up more often. */
  acts: ReadonlyArray<Act & { weight: number }>;
  /** When it's clicked. */
  greet: Act;
}
