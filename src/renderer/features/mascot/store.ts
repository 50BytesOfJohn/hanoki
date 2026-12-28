import { create } from "zustand";
import { persist } from "zustand/middleware";
import { scopedKey, type AppearanceScope } from "@/features/appearance/scope";

interface MascotPreferences {
  enabled: boolean;
  mascotId: string;
}

function createMascotPreferences(scope: AppearanceScope) {
  return create<MascotPreferences>()(
    persist((): MascotPreferences => ({ enabled: false, mascotId: "bush" }), {
      name: scopedKey("mascot-preferences", scope),
      version: 1,
    }),
  );
}

const stores = new Map<AppearanceScope, ReturnType<typeof createMascotPreferences>>();

/** Whether a mascot walks the status bar, and which one: for the app, or a workspace's own. */
export function getMascotPreferences(scope: AppearanceScope) {
  let store = stores.get(scope);
  if (!store) {
    store = createMascotPreferences(scope);
    stores.set(scope, store);
  }
  return store;
}
