import { create } from "zustand";

interface ChatMapOpenState {
  /** The chat whose map is open, wherever it was opened from (This chat or ⇧⌘G). */
  openChatId: string | null;
  setOpenChatId: (chatId: string | null) => void;
  toggle: (chatId: string) => void;
}

/** Not remembered: the map is a look at the chat, then back. */
export const useChatMapOpen = create<ChatMapOpenState>()((set) => ({
  openChatId: null,
  setOpenChatId: (openChatId) => set({ openChatId }),
  toggle: (chatId) => set((state) => ({ openChatId: state.openChatId === chatId ? null : chatId })),
}));
