import "../lib/electron-api";
import type { ChatAttachment } from "@shared/chat/attachments";

export const attachmentsApi = {
  importAttachment(name: string, data: ArrayBuffer): Promise<ChatAttachment> {
    return window.electronAPI.importAttachment(name, data);
  },

  openAttachment(id: string, name: string): Promise<void> {
    return window.electronAPI.openAttachment(id, name);
  },
};
