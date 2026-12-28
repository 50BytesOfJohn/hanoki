import type {
  GlobalChatSettingsUpdateInput,
  SumiSettingsUpdateInput,
  TerminalToolSettingsUpdateInput,
} from "@shared/ipc";
import type { ToolDefaults } from "@shared/chat/tool-groups";
import "../lib/electron-api";

export const settingsApi = {
  getGlobalChat() {
    return window.electronAPI.getGlobalChatSettings();
  },
  updateGlobalChat(input: GlobalChatSettingsUpdateInput) {
    return window.electronAPI.updateGlobalChatSettings(input);
  },
  getSumi() {
    return window.electronAPI.getSumiSettings();
  },
  updateSumi(input: SumiSettingsUpdateInput) {
    return window.electronAPI.updateSumiSettings(input);
  },
  getTools() {
    return window.electronAPI.getToolSettings();
  },
  updateTerminalTool(input: TerminalToolSettingsUpdateInput) {
    return window.electronAPI.updateTerminalToolSettings(input);
  },
  updateToolDefaults(input: Partial<ToolDefaults>) {
    return window.electronAPI.updateToolDefaults(input);
  },
  pickTerminalWorkingDirectory() {
    return window.electronAPI.pickTerminalWorkingDirectory();
  },
};
