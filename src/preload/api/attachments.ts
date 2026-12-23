import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type AttachmentsApi = Pick<IpcApi, "importAttachment" | "openAttachment">;

export function createAttachmentsApi(): AttachmentsApi {
  return {
    importAttachment: (name, data) => invokeIpc(IPC_CHANNELS.attachments.import, name, data),
    openAttachment: (id, name) => invokeIpc(IPC_CHANNELS.attachments.open, id, name),
  };
}
