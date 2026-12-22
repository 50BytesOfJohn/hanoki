import type { Preferences } from "./store";

/** The colour the theme takes, or null while it is neutral. */
export function themeTint({ theme, themeColor, imageColor }: Preferences) {
  return theme === "custom" ? themeColor : theme === "image" ? imageColor : null;
}

/** On the root, so legacy screens and popups follow too (semantic.css, Tinted theme). */
export function applyTheme(preferences: Preferences) {
  const root = document.documentElement;
  const tint = preferences.themeStrength > 0 ? themeTint(preferences) : null;
  root.toggleAttribute("data-hk-tint", tint !== null);
  const second = tint && preferences.theme === "image" ? preferences.imageSecondColor : null;
  const set = (name: string, value: string | null) =>
    value === null ? root.style.removeProperty(name) : root.style.setProperty(name, value);
  set("--hk-tint", tint);
  set("--hk-tint-second", second);
  set("--hk-tint-strength", tint && String(preferences.themeStrength / 100));
}
