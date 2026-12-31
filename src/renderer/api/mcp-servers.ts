import "../lib/electron-api";

export const mcpServersApi = {
  list() {
    return window.electronAPI.listMcpServers();
  },
  add(url: string) {
    return window.electronAPI.addMcpServer(url);
  },
  signIn(id: string) {
    return window.electronAPI.signInToMcpServer(id);
  },
  cancelSignIn() {
    return window.electronAPI.cancelMcpSignIn();
  },
  refresh(id: string) {
    return window.electronAPI.refreshMcpServer(id);
  },
  rename(id: string, name: string) {
    return window.electronAPI.renameMcpServer(id, name);
  },
  delete(id: string) {
    return window.electronAPI.deleteMcpServer(id);
  },
};
