import { create } from "zustand";
import { isCanvasMaterial, type CanvasMaterial } from "@shared/canvas";
import { background, makeBackground } from "./image";
import { measureGlare } from "./scrim";

export type ImageEffect = "none" | "pixel" | "dither" | "ascii" | "noise";

interface Preferences {
  material: CanvasMaterial;
  tint: number;
  glassTint: number;
  grain: boolean;
  strength: number;
  opacity: number;
  hasImage: boolean;
}

const defaults: Preferences = {
  material: "opaque",
  tint: 65,
  glassTint: 0,
  grain: true,
  strength: 100,
  opacity: 25,
  hasImage: false,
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
  const glare = blob ? await measureGlare(blob) : 0;
  const old = getState().url;
  setState({ url: blob ? URL.createObjectURL(blob) : undefined, effect, glare });
  if (old) URL.revokeObjectURL(old);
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
    changeCanvas(reset ? defaults : { hasImage: false });
  } catch {
    setState({ error: "Couldn’t remove the saved background." });
  } finally {
    setState({ busy: false });
  }
}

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
