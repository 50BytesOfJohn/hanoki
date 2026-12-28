import { bush } from "./mascots/bush";
import { fireMage } from "./mascots/fire-mage";
import { geode } from "./mascots/geode";
import { nightOwl } from "./mascots/night-owl";
import { paperFox } from "./mascots/paper-fox";
import { spaceCrab } from "./mascots/space-crab";
import type { Mascot } from "./types";

const DEFAULT_MASCOT = bush;

/** Every mascot, in the order Settings lists them. */
export const mascots: readonly Mascot[] = [
  DEFAULT_MASCOT,
  fireMage,
  nightOwl,
  spaceCrab,
  paperFox,
  geode,
];

/** The mascot with this id, or the first one if a saved id no longer exists. */
export function getMascot(id: string): Mascot {
  return mascots.find((mascot) => mascot.id === id) ?? DEFAULT_MASCOT;
}
