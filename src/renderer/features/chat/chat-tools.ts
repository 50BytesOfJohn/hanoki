import type { ChatSettings, ChatSettingsUpdateInput } from "@shared/ipc";
import type { ToolGroup } from "@shared/chat/tool-groups";

/** The settings the + menu and the Tools and MCP sidebar show. */
export type ChatToolSettings = Pick<
  ChatSettings,
  | "webEnabled"
  | "filesEnabled"
  | "hanokiEnabled"
  | "terminalEnabled"
  | "mcpServerIds"
  | "toolApprovalMode"
  | "allowedTools"
>;

/** The tools a chat can turn on or off, as the + menu and the Tools and MCP sidebar list them. */
export const CHAT_TOOLS: ReadonlyArray<{
  group: ToolGroup;
  label: string;
  /** The chat setting that turns it on or off. */
  toInput: (enabled: boolean) => ChatSettingsUpdateInput;
}> = [
  { group: "web", label: "Web", toInput: (webEnabled) => ({ webEnabled }) },
  { group: "files", label: "Files", toInput: (filesEnabled) => ({ filesEnabled }) },
  { group: "hanoki", label: "Hanoki", toInput: (hanokiEnabled) => ({ hanokiEnabled }) },
  { group: "terminal", label: "Terminal", toInput: (terminalEnabled) => ({ terminalEnabled }) },
];

/** MCP servers are off in a chat until it turns them on. */
export function toggleMcpServer(
  settings: ChatToolSettings | undefined,
  serverId: string,
  enabled: boolean,
): ChatSettingsUpdateInput {
  const others = (settings?.mcpServerIds ?? []).filter((id) => id !== serverId);
  return { mcpServerIds: enabled ? [...others, serverId] : others };
}
