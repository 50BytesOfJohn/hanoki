import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type McpServersApi = Pick<
  IpcApi,
  | "listMcpServers"
  | "addMcpServer"
  | "signInToMcpServer"
  | "cancelMcpSignIn"
  | "refreshMcpServer"
  | "renameMcpServer"
  | "deleteMcpServer"
>;

export function createMcpServersApi(): McpServersApi {
  return {
    listMcpServers: () => invokeIpc(IPC_CHANNELS.mcpServers.list),
    addMcpServer: (url) => invokeIpc(IPC_CHANNELS.mcpServers.add, url),
    signInToMcpServer: (id) => invokeIpc(IPC_CHANNELS.mcpServers.signIn, id),
    cancelMcpSignIn: () => invokeIpc(IPC_CHANNELS.mcpServers.cancelSignIn),
    refreshMcpServer: (id) => invokeIpc(IPC_CHANNELS.mcpServers.refresh, id),
    renameMcpServer: (id, name) => invokeIpc(IPC_CHANNELS.mcpServers.rename, id, name),
    deleteMcpServer: (id) => invokeIpc(IPC_CHANNELS.mcpServers.delete, id),
  };
}
