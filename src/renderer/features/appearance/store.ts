import { createStore } from "zustand";
import { isCanvasMaterial, type CanvasMaterial } from "@shared/canvas";
import { background, makeBackground } from "./image";
import { GLOBAL_SCOPE, scopedKey, type AppearanceScope } from "./scope";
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
  // Percent of the canvas (the image, or the window material) that shows through the page.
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

const storageKey = (scope: AppearanceScope) => scopedKey("canvas-appearance", scope);

function load(scope: AppearanceScope): Preferences {
  try {
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem(storageKey(scope)) ?? "{}") };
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

interface AppearanceState {
  preferences: Preferences;
  url?: string;
  // The blurred copy behind the page.
  softUrl?: string;
  // How light the image's bright parts are, 0–255. Sets the scrim.
  glare: number;
  effect: ImageEffect;
  busy: boolean;
  error?: string;
}

function createAppearance(scope: AppearanceScope) {
  const initial = load(scope);
  const store = createStore<AppearanceState>(() => ({
    preferences: initial,
    effect: "none",
    glare: 0,
    busy: initial.hasImage,
  }));
  const { setState, getState } = store;

  /** Shows a change without saving it, while a slider moves. */
  function preview(patch: Partial<Preferences>) {
    setState({ preferences: { ...getState().preferences, ...patch } });
  }

  function change(patch: Partial<Preferences>) {
    preview(patch);
    try {
      localStorage.setItem(storageKey(scope), JSON.stringify(getState().preferences));
    } catch {
      setState({ error: "Hanoki couldn’t save your appearance settings." });
    }
  }

  /** The window couldn't take this material: back to the default one. */
  function rejectMaterial(material: CanvasMaterial) {
    if (getState().preferences.material !== material) return;
    change({ material: "opaque" });
    setState({ error: "Hanoki couldn’t apply this window effect." });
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
      change({ imageColor, imageSecondColor });
  }

  async function setImage(effect: ImageEffect, file?: File) {
    if (getState().busy) return;
    setState({ busy: true, error: undefined });
    try {
      if (file && file.size > 50 * 1024 * 1024) {
        setState({ error: "Choose an image smaller than 50 MB." });
        return;
      }
      const record = await makeBackground(scope, file, effect);
      await background(scope, record);
      await display(record.rendered, effect);
      change({ hasImage: true });
    } catch {
      setState({ error: "Couldn’t save this background. Try a smaller PNG, JPEG or WebP image." });
    } finally {
      setState({ busy: false });
    }
  }

  async function removeImage(reset = false) {
    if (getState().busy) return;
    setState({ busy: true, error: undefined });
    try {
      if (getState().preferences.hasImage) await background(scope, null);
      await display();
      change(reset ? defaults : withoutImage(getState().preferences));
    } catch {
      setState({ error: "Couldn’t remove the saved background." });
    } finally {
      setState({ busy: false });
    }
  }

  async function loadImage() {
    try {
      const record = await background(scope);
      if (!record) throw new Error("Missing background");
      await display(record.rendered, record.effect);
    } catch {
      setState({ error: "Couldn’t load the saved background. Choose an image again." });
    } finally {
      setState({ busy: false });
    }
  }

  return {
    store,
    preview,
    change,
    rejectMaterial,
    setImage,
    removeImage,
    /** Settles once the saved image, if any, can be shown. */
    ready: initial.hasImage ? loadImage() : Promise.resolve(),
  };
}

export type Appearance = ReturnType<typeof createAppearance>;

function withoutImage(preferences: Preferences): Preferences {
  const { theme } = preferences;
  return { ...preferences, hasImage: false, theme: theme === "image" ? "neutral" : theme };
}

const appearances = new Map<AppearanceScope, Appearance>();

/** One per scope, kept with its image, so going back to a workspace has nothing to load. */
export function getAppearance(scope: AppearanceScope): Appearance {
  let appearance = appearances.get(scope);
  if (!appearance) {
    appearance = createAppearance(scope);
    appearances.set(scope, appearance);
  }
  return appearance;
}

/**
 * Starts a workspace's own appearance as a copy of the app's, image included. Returns false when it
 * already has one, which is kept.
 */
export async function copyGlobalAppearance(scope: AppearanceScope): Promise<boolean> {
  if (localStorage.getItem(storageKey(scope)) !== null) return false;
  let { preferences } = getAppearance(GLOBAL_SCOPE).store.getState();
  if (preferences.hasImage) {
    try {
      const record = await background(GLOBAL_SCOPE);
      if (!record) throw new Error("Missing background");
      await background(scope, record);
    } catch {
      preferences = withoutImage(preferences);
    }
  }
  localStorage.setItem(storageKey(scope), JSON.stringify(preferences));
  await getAppearance(scope).ready;
  return true;
}
