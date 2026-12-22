import { create } from "zustand";
import { persist } from "zustand/middleware";

interface MascotPreferences {
  enabled: boolean;
  mascotId: string;
}

/** App-wide: whether a mascot walks the status bar, and which one. */
export const useMascotPreferences = create<MascotPreferences>()(
  persist((): MascotPreferences => ({ enabled: false, mascotId: "bush" }), {
    name: "mascot-preferences",
    version: 1,
  }),
);
