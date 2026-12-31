import { isMcpToolName, type McpToolName } from "../mcp/tool-name";

/**
 * One approval policy for every tool, shared by the chat route (which decides)
 * and the renderer (which labels the prompt and the chat's allowances).
 *
 * "ask" pauses each call that can change something until the user answers;
 * "allow-all" runs every call in that chat straight away.
 */
export const TOOL_APPROVAL_MODES = ["ask", "allow-all"] as const;

export type ToolApprovalMode = (typeof TOOL_APPROVAL_MODES)[number];

/** What a call can reach: the Hanoki workspace, or the user's computer. */
export type ToolApprovalScope = "workspace" | "computer";

interface ApprovalToolEntry {
  scope: ToolApprovalScope;
  /** Completes "Allow … in this chat" and the tools menu's allowance list. */
  label: string;
}

/**
 * Tools that ask before they run. Reads and creates run freely: a new item is
 * easy to spot and remove. hanokiSendMessage only asks when it starts a reply
 * in another chat; the chat route checks that before consulting this table.
 */
export const APPROVAL_TOOLS = {
  hanokiMoveItems: { scope: "workspace", label: "moving items" },
  hanokiRenameItem: { scope: "workspace", label: "renaming items" },
  hanokiEditNote: { scope: "workspace", label: "editing notes" },
  hanokiDeleteItems: { scope: "workspace", label: "deleting items" },
  hanokiSendMessage: { scope: "workspace", label: "starting replies in other chats" },
  terminalRun: { scope: "computer", label: "running commands" },
  terminalReadFile: { scope: "computer", label: "reading files" },
  terminalWriteFile: { scope: "computer", label: "saving files" },
  terminalEditFile: { scope: "computer", label: "editing files" },
  terminalDownloadFile: { scope: "computer", label: "downloading files" },
  hanokiTerminalRun: { scope: "computer", label: "running commands in Hanoki terminals" },
  hanokiTerminalWrite: { scope: "computer", label: "typing into Hanoki terminals" },
  hanokiTerminalInterrupt: { scope: "computer", label: "interrupting Hanoki terminals" },
} as const satisfies Record<string, ApprovalToolEntry>;

export type ApprovalToolName = keyof typeof APPROVAL_TOOLS;

/** A tool that "Allow for this chat" can be chosen on: one of the app's own, or an MCP server's. */
export type AllowableToolName = ApprovalToolName | McpToolName;

/** What the legacy `terminalAutoApprove` flag covered. */
export const LEGACY_TERMINAL_APPROVAL_TOOLS: readonly ApprovalToolName[] = [
  "terminalRun",
  "terminalReadFile",
  "terminalWriteFile",
];

export function isApprovalToolName(name: unknown): name is ApprovalToolName {
  return typeof name === "string" && Object.hasOwn(APPROVAL_TOOLS, name);
}

export function isAllowableToolName(name: unknown): name is AllowableToolName {
  return isApprovalToolName(name) || isMcpToolName(name);
}

export function isToolApprovalMode(value: unknown): value is ToolApprovalMode {
  return value === "ask" || value === "allow-all";
}

export interface ToolApprovalPolicy {
  mode?: ToolApprovalMode;
  allowedTools?: readonly string[];
  /** App-wide "Run without asking" for commands and files on this computer. */
  computerToolsAlwaysAllowed: boolean;
  /** The MCP server says this tool changes nothing. Its word is taken: the user added the server. */
  isReadOnlyMcpTool?: boolean;
}

export type ToolApprovalDecision =
  | { type: "not-applicable" }
  | { type: "approved"; reason: string }
  | { type: "user-approval" };

export function decideToolApproval(
  toolName: string,
  policy: ToolApprovalPolicy,
): ToolApprovalDecision {
  if (!isAllowableToolName(toolName) || policy.isReadOnlyMcpTool) {
    return { type: "not-applicable" };
  }
  if (policy.mode === "allow-all") {
    return { type: "approved", reason: "All actions are allowed in this chat." };
  }
  if (isMcpToolName(toolName)) {
    return policy.allowedTools?.includes(toolName)
      ? { type: "approved", reason: "You allowed this tool in this chat." }
      : { type: "user-approval" };
  }
  if (policy.allowedTools?.includes(toolName)) {
    return { type: "approved", reason: `Allowed ${APPROVAL_TOOLS[toolName].label} in this chat.` };
  }
  if (APPROVAL_TOOLS[toolName].scope === "computer" && policy.computerToolsAlwaysAllowed) {
    return { type: "approved", reason: "Settings allow commands to run without asking." };
  }
  return { type: "user-approval" };
}

/** Deduped, known names only, in table order so stored lists compare cleanly. MCP tools follow. */
export function normalizeAllowedTools(value: readonly unknown[]): AllowableToolName[] {
  return [
    ...(Object.keys(APPROVAL_TOOLS) as ApprovalToolName[]).filter((name) => value.includes(name)),
    ...[...new Set(value.filter(isMcpToolName))].sort(),
  ];
}
