import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type AttachmentsApi = Pick<IpcApi, "importAttachment" | "reuseAttachment" | "openAttachment">;

export function createAttachmentsApi(): AttachmentsApi {
  return {
    importAttachment: (name, data) => invokeIpc(IPC_CHANNELS.attachments.import, name, data),
    reuseAttachment: (id, name) => invokeIpc(IPC_CHANNELS.attachments.reuse, id, name),
    openAttachment: (id, name) => invokeIpc(IPC_CHANNELS.attachments.open, id, name),
  };
}
