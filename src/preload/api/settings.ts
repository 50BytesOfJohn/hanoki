import { IPC_CHANNELS, type IpcApi } from "@shared/ipc";
import { invokeIpc } from "../invoke";

type SettingsApi = Pick<
  IpcApi,
  | "getGlobalChatSettings"
  | "updateGlobalChatSettings"
  | "getSumiSettings"
  | "updateSumiSettings"
  | "getToolSettings"
  | "updateTerminalToolSettings"
  | "updateToolDefaults"
  | "canvasMaterialsSupported"
  | "setCanvasMaterial"
  | "pickTerminalWorkingDirectory"
>;

export function createSettingsApi(): SettingsApi {
  return {
    canvasMaterialsSupported: process.argv.includes("--hanoki-canvas-materials"),
    setCanvasMaterial: (material) => invokeIpc(IPC_CHANNELS.settings.setCanvasMaterial, material),
    getGlobalChatSettings: () => invokeIpc(IPC_CHANNELS.settings.getGlobalChat),
    updateGlobalChatSettings: (input) => invokeIpc(IPC_CHANNELS.settings.updateGlobalChat, input),
    getSumiSettings: () => invokeIpc(IPC_CHANNELS.settings.getSumi),
    updateSumiSettings: (input) => invokeIpc(IPC_CHANNELS.settings.updateSumi, input),
    getToolSettings: () => invokeIpc(IPC_CHANNELS.settings.getTools),
    updateTerminalToolSettings: (input) =>
      invokeIpc(IPC_CHANNELS.settings.updateTerminalTool, input),
    updateToolDefaults: (input) => invokeIpc(IPC_CHANNELS.settings.updateToolDefaults, input),
    pickTerminalWorkingDirectory: () =>
      invokeIpc(IPC_CHANNELS.settings.pickTerminalWorkingDirectory),
  };
}
