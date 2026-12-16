import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ModelPickerView = "list" | "details" | "grid";

interface ModelPickerPreferences {
  /** Rail section the picker reopens on; null until one is chosen. */
  pickerSectionId: string | null;
  view: ModelPickerView;
  /** Logos only: the section column folded to its icons. */
  isFolded: boolean;
  setView: (view: ModelPickerView) => void;
  setIsFolded: (isFolded: boolean) => void;
  /** Rail section the model library reopens on. */
  librarySectionId: string | null;
  setPickerSectionId: (sectionId: string) => void;
  setLibrarySectionId: (sectionId: string) => void;
}

/** App-wide, not per workspace: where you browse models is a personal habit. */
export const useModelPickerPreferences = create<ModelPickerPreferences>()(
  persist(
    (set) => ({
      pickerSectionId: null,
      librarySectionId: null,
      view: "list",
      isFolded: false,
      setView: (view) => set({ view }),
      setIsFolded: (isFolded) => set({ isFolded }),
      setPickerSectionId: (pickerSectionId) => set({ pickerSectionId }),
      setLibrarySectionId: (librarySectionId) => set({ librarySectionId }),
    }),
    {
      name: "model-picker-preferences",
      version: 1,
      partialize: ({ pickerSectionId, librarySectionId, view, isFolded }) => ({
        pickerSectionId,
        librarySectionId,
        view,
        isFolded,
      }),
    },
  ),
);

interface ModelPickerOpenState {
  /** The chat whose picker is open, wherever it was opened from (composer or This chat). */
  openChatId: string | null;
  setOpenChatId: (chatId: string | null) => void;
}

/** Not remembered: which picker is open right now. */
export const useModelPickerOpen = create<ModelPickerOpenState>()((set) => ({
  openChatId: null,
  setOpenChatId: (openChatId) => set({ openChatId }),
}));
