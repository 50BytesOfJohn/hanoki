import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type WorkspaceApi = Pick<
  IpcApi,
  | "listWorkspaces"
  | "getActiveWorkspace"
  | "createWorkspace"
  | "setActiveWorkspace"
  | "updateWorkspace"
  | "reorderWorkspaces"
  | "setWorkspaceAvatarImage"
  | "getWorkspaceSettings"
  | "updateWorkspaceSettings"
  | "getWorkspaceTabsUiState"
  | "setWorkspaceTabsUiState"
>;

export function createWorkspaceApi(): WorkspaceApi {
  return {
    listWorkspaces: () => invokeIpc(IPC_CHANNELS.workspaces.list),
    getActiveWorkspace: (options) => invokeIpc(IPC_CHANNELS.workspaces.getActive, options),
    createWorkspace: (name) => invokeIpc(IPC_CHANNELS.workspaces.create, name),
    setActiveWorkspace: (id) => invokeIpc(IPC_CHANNELS.workspaces.setActive, id),
    updateWorkspace: (id, input) => invokeIpc(IPC_CHANNELS.workspaces.update, id, input),
    reorderWorkspaces: (ids) => invokeIpc(IPC_CHANNELS.workspaces.reorder, ids),
    setWorkspaceAvatarImage: (id, data) =>
      invokeIpc(IPC_CHANNELS.workspaces.setAvatarImage, id, data),
    getWorkspaceSettings: (id) => invokeIpc(IPC_CHANNELS.workspaces.getSettings, id),
    updateWorkspaceSettings: (id, settingsPatch) =>
      invokeIpc(IPC_CHANNELS.workspaces.updateSettings, id, settingsPatch),
    getWorkspaceTabsUiState: (workspaceId) =>
      invokeIpc(IPC_CHANNELS.workspaces.getTabsUiState, workspaceId),
    setWorkspaceTabsUiState: (workspaceId, tabs) =>
      invokeIpc(IPC_CHANNELS.workspaces.setTabsUiState, workspaceId, tabs),
  };
}
