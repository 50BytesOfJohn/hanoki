import { create, useStore } from "zustand";
import { persist } from "zustand/middleware";
import type { CanvasMaterial } from "@shared/canvas";
import { getMascotPreferences } from "@/features/mascot/store";
import { GLOBAL_SCOPE, type AppearanceScope } from "./scope";
import { copyGlobalAppearance, getAppearance, type Appearance } from "./store";
import { applyTheme } from "./theme";

interface ShownState {
  // The open workspace. Saved, so the window starts in its look before the workspace has loaded.
  workspaceId: string | null;
  // The workspaces with a look of their own.
  customized: string[];
  // Shown instead while Settings previews it.
  previewing: AppearanceScope | null;
}

const useShown = create<ShownState>()(
  persist((): ShownState => ({ workspaceId: null, customized: [], previewing: null }), {
    name: "workspace-appearance",
    version: 1,
    partialize: ({ workspaceId, customized }) => ({ workspaceId, customized }),
  }),
);

function getShownScope({ workspaceId, customized, previewing }: ShownState): AppearanceScope {
  if (previewing !== null) return previewing;
  return workspaceId !== null && customized.includes(workspaceId) ? workspaceId : GLOBAL_SCOPE;
}

/** Whose look the window has now. */
export function useShownScope() {
  return useShown(getShownScope);
}

export function useShownAppearance<T>(
  selector: (state: ReturnType<Appearance["store"]["getState"]>) => T,
): T {
  return useStore(getAppearance(useShownScope()).store, selector);
}

export function useIsCustomized(workspaceId: string) {
  return useShown((s) => s.customized.includes(workspaceId));
}

export function useIsPreviewing() {
  return useShown((s) => s.previewing !== null);
}

export function previewWindow(scope: AppearanceScope | null) {
  useShown.setState({ previewing: scope });
}

export function showWorkspace(workspaceId: string) {
  if (useShown.getState().workspaceId !== workspaceId) useShown.setState({ workspaceId });
}

/** Turning it off keeps the workspace's choices for the next time. */
export async function setCustomized(workspaceId: string, isCustomized: boolean) {
  if (isCustomized && (await copyGlobalAppearance(workspaceId))) {
    getMascotPreferences(workspaceId).setState(getMascotPreferences(GLOBAL_SCOPE).getState());
  }
  useShown.setState(({ customized }) => {
    const others = customized.filter((id) => id !== workspaceId);
    return { customized: isCustomized ? [...others, workspaceId] : others };
  });
}

// The parts of a look that live outside React: the root's tint and the native window's material.
let applied: CanvasMaterial = "opaque";

function apply(appearance: Appearance) {
  const { preferences } = appearance.store.getState();
  applyTheme(preferences);
  const { material } = preferences;
  if (material === applied || !window.electronAPI?.canvasMaterialsSupported) return;
  applied = material;
  void window.electronAPI.setCanvasMaterial(material).catch(() => {
    if (applied === material) applied = "opaque";
    appearance.rejectMaterial(material);
  });
}

let shown: Appearance | undefined;
let unsubscribe: (() => void) | undefined;

function follow() {
  const next = getAppearance(getShownScope(useShown.getState()));
  if (next === shown) return;
  unsubscribe?.();
  shown = next;
  unsubscribe = next.store.subscribe(({ preferences }, previous) => {
    if (preferences !== previous.preferences) apply(next);
  });
  apply(next);
}

follow();
useShown.subscribe(follow);

// The other workspaces' images, so the first switch to each is as quick as the next.
window.requestIdleCallback?.(() => useShown.getState().customized.forEach(getAppearance));
