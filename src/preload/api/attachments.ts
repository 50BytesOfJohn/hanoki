import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type AttachmentsApi = Pick<
  IpcApi,
  | "importAttachment"
  | "importNoteFile"
  | "importNotePicture"
  | "copyPicture"
  | "reuseAttachment"
  | "openAttachment"
  | "openMedia"
  | "showMediaInFolder"
>;

export function createAttachmentsApi(): AttachmentsApi {
  return {
    importAttachment: (name, data) => invokeIpc(IPC_CHANNELS.attachments.import, name, data),
    importNoteFile: (name, data) => invokeIpc(IPC_CHANNELS.attachments.importForNote, name, data),
    importNotePicture: (url) => invokeIpc(IPC_CHANNELS.attachments.importPictureForNote, url),
    copyPicture: (id, html) => invokeIpc(IPC_CHANNELS.attachments.copyPicture, id, html),
    reuseAttachment: (id, name) => invokeIpc(IPC_CHANNELS.attachments.reuse, id, name),
    openAttachment: (id, name) => invokeIpc(IPC_CHANNELS.attachments.open, id, name),
    openMedia: (filePath) => invokeIpc(IPC_CHANNELS.attachments.openMedia, filePath),
    showMediaInFolder: (filePath) =>
      invokeIpc(IPC_CHANNELS.attachments.showMediaInFolder, filePath),
  };
}
