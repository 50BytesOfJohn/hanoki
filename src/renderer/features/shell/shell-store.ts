import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ShellPreferences {
  leftOpen: boolean;
  rightOpen: boolean;
  toggleLeft: () => void;
  toggleRight: () => void;
  setLeftOpen: (open: boolean) => void;
  /** Search (⌘K): not remembered. */
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

/** App-wide: how you like the window laid out. The rails never change; sidebars open beside them. */
export const useShellPreferences = create<ShellPreferences>()(
  persist(
    (set) => ({
      leftOpen: true,
      rightOpen: true,
      toggleLeft: () => set((state) => ({ leftOpen: !state.leftOpen })),
      toggleRight: () => set((state) => ({ rightOpen: !state.rightOpen })),
      setLeftOpen: (leftOpen) => set({ leftOpen }),
      searchOpen: false,
      setSearchOpen: (searchOpen) => set({ searchOpen }),
    }),
    {
      name: "shell-preferences",
      version: 1,
      partialize: ({ leftOpen, rightOpen }) => ({ leftOpen, rightOpen }),
    },
  ),
);
