import {
  IPC_CHANNELS,
  type DeleteMessageScope,
  type EditMessageBehavior,
  type IpcApi,
} from "@shared/ipc";
import { invokeIpc } from "../invoke";

type MessagesApi = Pick<
  IpcApi,
  | "listChatMessages"
  | "listAllChatMessages"
  | "switchChatBranch"
  | "editMessage"
  | "deleteMessage"
  | "setMessagePinned"
  | "setMessageTranslation"
  | "listPinnedBranches"
  | "applyWorkflowStepAsMessage"
>;

export function createMessagesApi(): MessagesApi {
  return {
    listChatMessages: (chatId, branchId) =>
      invokeIpc(IPC_CHANNELS.messages.listByChat, chatId, branchId),
    listAllChatMessages: (chatId) => invokeIpc(IPC_CHANNELS.messages.listAllByChat, chatId),
    switchChatBranch: (chatId, branchId) =>
      invokeIpc(IPC_CHANNELS.messages.switchBranch, chatId, branchId),
    editMessage: (messageId, content, behavior: EditMessageBehavior) =>
      invokeIpc(IPC_CHANNELS.messages.edit, messageId, content, behavior),
    deleteMessage: (messageId, scope: DeleteMessageScope) =>
      invokeIpc(IPC_CHANNELS.messages.delete, messageId, scope),
    setMessagePinned: (messageId, pinned) =>
      invokeIpc(IPC_CHANNELS.messages.setPinned, messageId, pinned),
    setMessageTranslation: (messageId, language, translation) =>
      invokeIpc(IPC_CHANNELS.messages.setTranslation, messageId, language, translation),
    listPinnedBranches: () => invokeIpc(IPC_CHANNELS.messages.listPinned),
    applyWorkflowStepAsMessage: (messageId, nodeId, iteration) =>
      iteration === undefined
        ? invokeIpc(IPC_CHANNELS.messages.applyWorkflowStep, messageId, nodeId)
        : invokeIpc(IPC_CHANNELS.messages.applyWorkflowStep, messageId, nodeId, iteration),
  };
}
