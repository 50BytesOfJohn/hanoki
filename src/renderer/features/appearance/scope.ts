/** Whose look it is: the whole app's, or one workspace's own (its id). */
export type AppearanceScope = string;

export const GLOBAL_SCOPE: AppearanceScope = "global";

/** Where a scope keeps `name` in localStorage. */
export function scopedKey(name: string, scope: AppearanceScope) {
  return scope === GLOBAL_SCOPE ? name : `${name}:${scope}`;
}
