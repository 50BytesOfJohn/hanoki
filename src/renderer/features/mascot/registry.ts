import { bush } from "./mascots/bush";
import type { Mascot } from "./types";

const DEFAULT_MASCOT = bush;

/** Every mascot, in the order Settings lists them. */
export const mascots: readonly Mascot[] = [DEFAULT_MASCOT];

/** The mascot with this id, or the first one if a saved id no longer exists. */
export function getMascot(id: string): Mascot {
  return mascots.find((mascot) => mascot.id === id) ?? DEFAULT_MASCOT;
}
