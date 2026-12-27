import "../lib/electron-api";
import type { ChatAttachment } from "@shared/chat/attachments";

export const attachmentsApi = {
  importAttachment(name: string, data: ArrayBuffer): Promise<ChatAttachment> {
    return window.electronAPI.importAttachment(name, data);
  },

  reuseAttachment(id: string, name: string): Promise<ChatAttachment> {
    return window.electronAPI.reuseAttachment(id, name);
  },

  openAttachment(id: string, name: string): Promise<void> {
    return window.electronAPI.openAttachment(id, name);
  },
};
