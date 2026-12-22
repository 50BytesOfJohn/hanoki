import { create } from "zustand";
import { isCanvasMaterial, type CanvasMaterial } from "@shared/canvas";
import { background, makeBackground } from "./image";
import { applyTheme } from "./theme";
import { readWallpaper } from "./wallpaper";

export type ImageEffect = "none" | "pixel" | "dither" | "ascii" | "noise";

export type ThemeColor = "neutral" | "image" | "custom";

export interface Preferences {
  material: CanvasMaterial;
  tint: number;
  glassTint: number;
  grain: boolean;
  strength: number;
  opacity: number;
  hasImage: boolean;
  // Percent of the wallpaper that shows through the page.
  pageTransparency: number;
  theme: ThemeColor;
  themeColor: string;
  themeStrength: number;
  // Kept from the image, so the theme is right before the image has loaded.
  imageColor: string | null;
  imageSecondColor: string | null;
}

const defaults: Preferences = {
  material: "opaque",
  tint: 65,
  glassTint: 0,
  grain: true,
  strength: 100,
  opacity: 25,
  hasImage: false,
  pageTransparency: 0,
  theme: "neutral",
  themeColor: "#5b7fb0",
  themeStrength: 50,
  imageColor: null,
  imageSecondColor: null,
};
// Native materials already tint the backdrop. Keep the clear window's tint separate.
export function tintKey(material: CanvasMaterial) {
  return material === "blur" || material === "frost" ? "glassTint" : "tint";
}

const key = "canvas-appearance";
function load(): Preferences {
  try {
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
    if (
      !window.electronAPI?.canvasMaterialsSupported ||
      !isCanvasMaterial(saved.material, window.electronAPI.platform)
    )
      saved.material = "opaque";
    return saved;
  } catch {
    return defaults;
  }
}

interface Appearance {
  preferences: Preferences;
  url?: string;
  // The blurred copy behind the page.
  softUrl?: string;
  // How light the image's bright parts are, 0–255. Sets the scrim.
  glare: number;
  effect: ImageEffect;
  busy: boolean;
  error?: string;
  preview: boolean;
}

const initial = load();
export const useAppearance = create<Appearance>(() => ({
  preferences: initial,
  effect: "none",
  glare: 0,
  busy: initial.hasImage,
  preview: false,
}));

const { setState, getState } = useAppearance;

export function previewCanvas(patch: Partial<Preferences>) {
  setState({ preferences: { ...getState().preferences, ...patch } });
}

export function changeCanvas(patch: Partial<Preferences>) {
  const preferences = { ...getState().preferences, ...patch };
  setState({ preferences });
  save(preferences);
  if (patch.material !== undefined) applyMaterial(patch.material);
}

function save(preferences: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(preferences));
  } catch {
    setState({ error: "Hanoki couldn’t save your appearance settings." });
  }
}

function applyMaterial(material: CanvasMaterial) {
  if (!window.electronAPI.canvasMaterialsSupported) return;
  void window.electronAPI.setCanvasMaterial(material).catch(() => {
    if (getState().preferences.material !== material) return;
    const preferences = { ...getState().preferences, material: "opaque" as const };
    setState({ preferences, error: "Hanoki couldn’t apply this window effect." });
    save(preferences);
  });
}

async function display(blob?: Blob, effect: ImageEffect = "none") {
  const wallpaper = blob ? await readWallpaper(blob) : undefined;
  const { url, softUrl } = getState();
  setState({
    url: blob ? URL.createObjectURL(blob) : undefined,
    softUrl: wallpaper?.soft ? URL.createObjectURL(wallpaper.soft) : undefined,
    glare: wallpaper?.glare ?? 0,
    effect,
  });
  if (url) URL.revokeObjectURL(url);
  if (softUrl) URL.revokeObjectURL(softUrl);
  const [imageColor = null, imageSecondColor = null] = wallpaper?.colors ?? [];
  const saved = getState().preferences;
  if (imageColor !== saved.imageColor || imageSecondColor !== saved.imageSecondColor)
    changeCanvas({ imageColor, imageSecondColor });
}

export async function setImage(effect: ImageEffect, file?: File) {
  if (getState().busy) return;
  setState({ busy: true, error: undefined });
  try {
    if (file && file.size > 50 * 1024 * 1024) {
      setState({ error: "Choose an image smaller than 50 MB." });
      return;
    }
    const record = await makeBackground(file, effect);
    await background(record);
    await display(record.rendered, effect);
    changeCanvas({ hasImage: true });
  } catch {
    setState({ error: "Couldn’t save this background. Try a smaller PNG, JPEG or WebP image." });
  } finally {
    setState({ busy: false });
  }
}

export async function removeImage(reset = false) {
  if (getState().busy) return;
  setState({ busy: true, error: undefined });
  try {
    if (getState().preferences.hasImage) await background(null);
    await display();
    const { theme } = getState().preferences;
    changeCanvas(
      reset ? defaults : { hasImage: false, theme: theme === "image" ? "neutral" : theme },
    );
  } catch {
    setState({ error: "Couldn’t remove the saved background." });
  } finally {
    setState({ busy: false });
  }
}

applyTheme(initial);
useAppearance.subscribe(({ preferences }, previous) => {
  if (preferences !== previous.preferences) applyTheme(preferences);
});

if (initial.material !== "opaque") applyMaterial(initial.material);
if (initial.hasImage) {
  void background()
    .then((record) => {
      if (!record) throw new Error("Missing background");
      return display(record.rendered, record.effect);
    })
    .catch(() => {
      setState({ error: "Couldn’t load the saved background. Choose an image again." });
    })
    .finally(() => setState({ busy: false }));
}
