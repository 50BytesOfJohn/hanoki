import type { ProviderId } from "../providers/catalog";
import type { ModelFileSupport } from "../models/file-support";
import type { ReasoningEffort } from "../models/reasoning";
import type { HanokiUiMessage, MessageTranslation } from "../chat/message-metadata";
import type { ChatAttachment, StoredNoteFile } from "../chat/attachments";
import type { ChatCost } from "../chat/chat-cost";
import type { ChatExportFormat, ChatExportResult } from "../chat/chat-export";
import type { NotesFolderExportResult, NotesFolderImportResult } from "../markdown/folder-io";
import type { PinnedBranchSummary } from "../chat/pinned-branch";
import type { TiptapDocument } from "../tiptap/document";
import type { MarketplaceCatalog, MarketplaceSource } from "../marketplace/catalog";
import type { AllowableToolName, ToolApprovalMode } from "../chat/tool-approval";
import type { ToolDefaults } from "../chat/tool-groups";
import type { RefinePreset } from "../sumi/refine";
import type { WorkflowGraph, WorkflowModelOverride } from "../workflow/graph";
import type { WorkspaceAvatar } from "../workspace/workspace-avatar";

export const IPC_CHANNELS = {
  workspaces: {
    list: "workspaces:list",
    getActive: "workspaces:getActive",
    create: "workspaces:create",
    setActive: "workspaces:setActive",
    update: "workspaces:update",
    reorder: "workspaces:reorder",
    setAvatarImage: "workspaces:setAvatarImage",
    getSettings: "workspaces:getSettings",
    updateSettings: "workspaces:updateSettings",
    getTabsUiState: "workspaces:getTabsUiState",
    setTabsUiState: "workspaces:setTabsUiState",
  },
  settings: {
    getGlobalChat: "settings:getGlobalChat",
    updateGlobalChat: "settings:updateGlobalChat",
    getSumi: "settings:getSumi",
    updateSumi: "settings:updateSumi",
    getTools: "settings:getTools",
    updateTerminalTool: "settings:updateTerminalTool",
    updateToolDefaults: "settings:updateToolDefaults",
    setCanvasMaterial: "settings:setCanvasMaterial",
    pickTerminalWorkingDirectory: "settings:pickTerminalWorkingDirectory",
  },
  contextMenu: {
    execute: "contextMenu:execute",
  },
  applicationMenu: {
    setUnreadChatCount: "applicationMenu:setUnreadChatCount",
  },
  chatTree: {
    get: "chatTree:get",
    getChildren: "chatTree:getChildren",
    getUiState: "chatTree:getUiState",
    setUiState: "chatTree:setUiState",
    deleteItems: "chatTree:deleteItems",
    searchText: "chatTree:searchText",
  },
  items: {
    get: "items:get",
    updateTitle: "items:updateTitle",
    move: "items:move",
    delete: "items:delete",
  },
  folders: {
    create: "folders:create",
    updateName: "folders:updateName",
    move: "folders:move",
    delete: "folders:delete",
  },
  chats: {
    get: "chats:get",
    create: "chats:create",
    listEmpty: "chats:listEmpty",
    clone: "chats:clone",
    export: "chats:export",
    updateTitle: "chats:updateTitle",
    updateSettings: "chats:updateSettings",
    move: "chats:move",
    delete: "chats:delete",
  },
  terminals: {
    create: "terminals:create",
    start: "terminals:start",
    write: "terminals:write",
    resize: "terminals:resize",
  },
  markdown: {
    create: "markdown:create",
    queueContent: "markdown:queueContent",
    flushContent: "markdown:flushContent",
    listTitles: "markdown:listTitles",
    listBacklinks: "markdown:listBacklinks",
    exportFolder: "markdown:exportFolder",
    importFolder: "markdown:importFolder",
  },
  workflows: {
    create: "workflows:create",
    updateGraph: "workflows:updateGraph",
    list: "workflows:list",
  },
  attachments: {
    import: "attachments:import",
    importForNote: "attachments:import-for-note",
    importPictureForNote: "attachments:import-picture-for-note",
    copyPicture: "attachments:copy-picture",
    reuse: "attachments:reuse",
    open: "attachments:open",
    openMedia: "attachments:open-media",
    showMediaInFolder: "attachments:show-media-in-folder",
  },
  messages: {
    listByChat: "messages:listByChat",
    listAllByChat: "messages:listAllByChat",
    switchBranch: "messages:switchBranch",
    edit: "messages:edit",
    delete: "messages:delete",
    setPinned: "messages:setPinned",
    setTranslation: "messages:setTranslation",
    listPinned: "messages:listPinned",
    applyWorkflowStep: "messages:applyWorkflowStep",
  },
  providers: {
    list: "providers:list",
    listModels: "providers:listModels",
    syncModels: "providers:syncModels",
    testCredentials: "providers:testCredentials",
    save: "providers:save",
    rename: "providers:rename",
    updateSecrets: "providers:updateSecrets",
    delete: "providers:delete",
    getBalance: "providers:getBalance",
  },
  mcpServers: {
    list: "mcpServers:list",
    add: "mcpServers:add",
    signIn: "mcpServers:signIn",
    cancelSignIn: "mcpServers:cancelSignIn",
    refresh: "mcpServers:refresh",
    rename: "mcpServers:rename",
    delete: "mcpServers:delete",
  },
  marketplace: {
    getSavedCatalog: "marketplace:getSavedCatalog",
    getCatalog: "marketplace:getCatalog",
    addServer: "marketplace:addServer",
  },
  models: {
    list: "models:list",
    listRecent: "models:listRecent",
    removeRecent: "models:removeRecent",
    update: "models:update",
    setProviderEnabled: "models:setProviderEnabled",
  },
  updates: {
    check: "updates:check",
    install: "updates:install",
    openReleases: "updates:openReleases",
  },
} as const;

export interface WorkspaceInfo {
  id: string;
  name: string;
  /** Which picture is shown; absent for the one drawn from the name. */
  avatar?: WorkspaceAvatar;
  /** The person's own image, kept while another picture is shown. */
  avatarImageId?: string;
}

export interface ActiveWorkspaceInfo extends WorkspaceInfo {
  settings?: WorkspaceSettings;
}

export interface GetActiveWorkspaceOptions {
  includeSettings?: boolean;
}

export interface WorkspaceUpdateInput {
  name?: string;
  /** Null goes back to the picture drawn from the name. */
  avatar?: WorkspaceAvatar | null;
}

export type ChatFormSubmitBehavior = "enter" | "mod-enter";

export type ChatSidebarViewMode = "tree" | "activity";

export type ChatTabsPosition = "top" | "sidebar";

/** What a plain click on a sidebar item does when the item is not open yet. */
export type ChatTabOpenBehavior = "preview" | "new-tab" | "current-tab";

export type ChatTabInsertPosition = "next-to-active" | "end";

/** Which tab takes over when the active one closes. */
export type ChatTabCloseFocus = "recent" | "adjacent";

/** Sort order of the sidebar folder tree. Per workspace; the activity view is always recency-sorted. */
export type ChatTreeSortOrder =
  | "name-asc"
  | "name-desc"
  | "updated-desc"
  | "updated-asc"
  | "created-desc"
  | "created-asc";

export type ChatTreeFolderPlacement = "first" | "last" | "mixed";

export interface GlobalChatSettings {
  promptStickyPosition: boolean;
  formSubmitBehavior: ChatFormSubmitBehavior;
  sidebarViewMode: ChatSidebarViewMode;
  tabsPosition: ChatTabsPosition;
  tabOpenBehavior: ChatTabOpenBehavior;
  tabInsertPosition: ChatTabInsertPosition;
  tabCloseFocus: ChatTabCloseFocus;
  activityPanelEnabled: boolean;
}

export interface GlobalChatSettingsUpdateInput {
  promptStickyPosition?: boolean;
  formSubmitBehavior?: ChatFormSubmitBehavior;
  sidebarViewMode?: ChatSidebarViewMode;
  tabsPosition?: ChatTabsPosition;
  tabOpenBehavior?: ChatTabOpenBehavior;
  tabInsertPosition?: ChatTabInsertPosition;
  tabCloseFocus?: ChatTabCloseFocus;
  activityPanelEnabled?: boolean;
}

export interface SumiModelReference {
  providerId: string;
  providerModelId: string;
  /** Thinking effort; missing or null leaves it to the model's own default. */
  reasoningEffort?: ReasoningEffort | null;
}

export interface SumiPromptActionsSettings {
  enabled: boolean;
  model: SumiModelReference | null;
}

export interface SumiTitleGenerationSettings {
  enabled: boolean;
  autoGenerate: boolean;
  model: SumiModelReference | null;
}

export interface SumiTranslationSettings {
  enabled: boolean;
  model: SumiModelReference | null;
  /** Language codes offered in the translate menus, in this order. */
  languages: string[];
  /** Custom system prompt, where `{{language}}` is the target. Empty means the default. */
  prompt: string;
}

export interface SumiRefineSettings {
  model: SumiModelReference | null;
  /** The person's own, after the ones that come with the app. */
  presets: RefinePreset[];
}

export interface SumiSettings {
  promptActions: SumiPromptActionsSettings;
  titleGeneration: SumiTitleGenerationSettings;
  translation: SumiTranslationSettings;
  refine: SumiRefineSettings;
}

export interface SumiPromptActionsSettingsUpdateInput {
  enabled?: boolean;
  model?: SumiModelReference;
}

export interface SumiTitleGenerationSettingsUpdateInput {
  enabled?: boolean;
  autoGenerate?: boolean;
  model?: SumiModelReference;
}

export interface SumiTranslationSettingsUpdateInput {
  enabled?: boolean;
  model?: SumiModelReference;
  languages?: string[];
  prompt?: string;
}

export interface SumiSettingsUpdateInput {
  promptActions?: SumiPromptActionsSettingsUpdateInput;
  titleGeneration?: SumiTitleGenerationSettingsUpdateInput;
  translation?: SumiTranslationSettingsUpdateInput;
  refine?: { model?: SumiModelReference; presets?: RefinePreset[] };
}

/**
 * - `ask`: every call waits for approval in the chat.
 * - `always`: calls run without asking.
 *
 * Covers commands and files on this computer, in every chat. Whether a chat has
 * the tools at all is up to `ToolDefaults` and the chat's own switches.
 */
export type TerminalToolMode = "ask" | "always";

export const TERMINAL_TOOL_MODES: readonly TerminalToolMode[] = ["ask", "always"];

export interface TerminalToolSettings {
  mode: TerminalToolMode;
  /** Directory new chats start in. Absolute path; defaults to the home folder. */
  workingDirectory: string;
  /** The login shell commands will run in, for display in settings. */
  shell: string;
}

export interface TerminalToolSettingsUpdateInput {
  mode?: TerminalToolMode;
  workingDirectory?: string;
}

export interface ToolSettings {
  terminal: TerminalToolSettings;
  defaults: ToolDefaults;
}

export type ContextMenuCommand =
  | "undo"
  | "redo"
  | "cut"
  | "copy"
  | "paste"
  | "paste-and-match-style"
  | "delete"
  | "select-all"
  | "look-up"
  | "search-web";

export interface ContextMenuCommandInput {
  command: ContextMenuCommand;
  selectionText?: string;
}

export interface FolderInfo {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatInfo {
  type: "chat";
  id: string;
  workspaceId: string;
  folderId: string | null;
  title: string;
  data: ChatItemData;
  metadata: Record<string, unknown>;
  extensions: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface ChatItemData extends Record<string, unknown> {
  settings: ChatSettings;
  currentBranchId?: string;
  /** Absent until the first reply ends. */
  cost?: ChatCost;
}

export interface TerminalItemData extends Record<string, unknown> {
  workingDirectory: string;
  shell: string;
  columns: number;
  rows: number;
  scrollback: string;
  scrollbackVersion: number;
}

export const TERMINAL_SCROLLBACK_VERSION = 2;

export interface TerminalInfo {
  type: "terminal";
  id: string;
  workspaceId: string;
  folderId: string | null;
  title: string;
  data: TerminalItemData;
  metadata: Record<string, unknown>;
  extensions: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface MarkdownItemData extends Record<string, unknown> {
  markdown: string;
}

export interface MarkdownTitleOption {
  id: string;
  title: string;
  folderPath: string;
  createdAt: number;
}

export interface NoteBacklink {
  itemId: string;
  title: string;
  snippet: string;
}

export interface MarkdownInfo {
  type: "markdown";
  id: string;
  workspaceId: string;
  folderId: string | null;
  title: string;
  data: MarkdownItemData;
  metadata: Record<string, unknown>;
  extensions: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface WorkflowItemData extends Record<string, unknown> {
  graph: WorkflowGraph;
  /**
   * Set when the stored graph can't be read. `graph` is then empty, the stored
   * data is left as it is, and the workflow can't be edited or run.
   */
  graphError?: string;
}

export interface WorkflowInfo {
  type: "workflow";
  id: string;
  workspaceId: string;
  folderId: string | null;
  title: string;
  data: WorkflowItemData;
  metadata: Record<string, unknown>;
  extensions: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

/** A workflow as the chat's workflow picker lists it. */
export interface WorkflowSummary {
  id: string;
  title: string;
  folderPath: string;
}

export type ItemType =
  | ChatInfo["type"]
  | TerminalInfo["type"]
  | MarkdownInfo["type"]
  | WorkflowInfo["type"];
export type ItemInfo = ChatInfo | TerminalInfo | MarkdownInfo | WorkflowInfo;

export const ITEM_TYPES: readonly ItemType[] = ["chat", "terminal", "markdown", "workflow"];

export function isItemType(value: unknown): value is ItemType {
  return value === "chat" || value === "terminal" || value === "markdown" || value === "workflow";
}

export interface TerminalSessionSnapshot {
  itemId: string;
  sequence: number;
  scrollback: string;
  status: "running" | "exited";
  exitCode: number | null;
}

export type TerminalEvent =
  | { type: "data"; itemId: string; sequence: number; data: string }
  | { type: "exit"; itemId: string; sequence: number; exitCode: number | null };

export const TERMINAL_EVENT_CHANNEL = "terminals:event";

export interface ChatSettings {
  modelId?: string | null;
  systemPrompt?: string | null;
  modelConfig?: ChatModelConfig;
  /** Tool switches; an unset one follows the app-wide default. See `resolveChatTools`. */
  webEnabled?: boolean;
  filesEnabled?: boolean;
  hanokiEnabled?: boolean;
  terminalEnabled?: boolean;
  /** The MCP servers this chat may use. Unset means none. */
  mcpServerIds?: string[];
  /** Unset means "ask". See `decideToolApproval`. */
  toolApprovalMode?: ToolApprovalMode;
  /** Tools the user chose "Allow for this chat" on; they stop asking here. */
  allowedTools?: AllowableToolName[];
  /** The workflow new replies run through; unset sends messages straight to the model. */
  workflowId?: string | null;
  /**
   * Per-step model picks made from the chat's workflow sidebar, keyed by
   * workflow id, then step node id. The workflow itself stays unchanged.
   */
  workflowModelOverrides?: Record<string, Record<string, WorkflowModelOverride>>;
}

export interface ChatModelConfig {
  /** Sampling override (0–2); unset uses the provider's default. Model limits vary. */
  temperature?: number;
  /** Unset means the provider's own default. */
  reasoningEffort?: ReasoningEffort;
}

export interface ChatSettingsUpdateInput {
  modelId?: string | null;
  systemPrompt?: string | null;
  modelConfig?: {
    temperature?: number | null;
    reasoningEffort?: ReasoningEffort | null;
  };
  webEnabled?: boolean;
  filesEnabled?: boolean;
  hanokiEnabled?: boolean;
  terminalEnabled?: boolean;
  /** Replaces the whole list. */
  mcpServerIds?: string[];
  toolApprovalMode?: ToolApprovalMode;
  /** Replaces the whole list; an empty list forgets every allowance. */
  allowedTools?: AllowableToolName[];
  workflowId?: string | null;
  /** Sets one step's model override; a null `model` removes it. */
  workflowModelOverride?: {
    workflowId: string;
    nodeId: string;
    model: WorkflowModelOverride | null;
  };
}

export interface ChatTreeFolderNode extends FolderInfo {
  folders: ChatTreeFolderNode[];
  items: ItemInfo[];
}

export interface ChatTreeSnapshot {
  workspaceId: string;
  rootFolders: ChatTreeFolderNode[];
  rootItems: ItemInfo[];
}

export interface ChatTreeFolderListItem extends FolderInfo {
  childFolderCount: number;
  childItemCount: number;
}

export interface ChatTreeChildrenSlice {
  workspaceId: string;
  parentFolderId: string | null;
  folders: ChatTreeFolderListItem[];
  items: ItemInfo[];
}

export type TextSearchItemType = "chat" | "markdown";

/** A chat or note with the words in its text, and the line they are in. */
export interface TextSearchMatch {
  itemId: string;
  /** The message with the words; null in a note. */
  messageId: string | null;
  excerpt: string;
  /** Where the words are in `excerpt`, in order and apart. */
  ranges: [start: number, end: number][];
}

export interface ChatTreeUiState {
  expandedFolderIds: string[];
}

export interface ChatTreeItemRef {
  kind: "item" | "folder";
  id: string;
}

export interface DeleteChatTreeItemsResult {
  workspaceId: string;
  deletedItemIds: string[];
  deletedFolderIds: string[];
}

export type TabType = "item";

export type ChatPaneView = "/chat";

export interface ChatItemPaneState {
  id: string;
  type: "pane";
  itemId: string;
  itemType: "chat";
  view: ChatPaneView;
}

export interface TerminalItemPaneState {
  id: string;
  type: "pane";
  itemId: string;
  itemType: "terminal";
  view: "/terminal";
}

export interface MarkdownItemPaneState {
  id: string;
  type: "pane";
  itemId: string;
  itemType: "markdown";
  view: "/markdown";
}

export interface WorkflowItemPaneState {
  id: string;
  type: "pane";
  itemId: string;
  itemType: "workflow";
  view: "/workflow";
}

/** A tab with no item yet. Nothing is in the library until a message is sent or a type is picked. */
export interface NewTabPaneState {
  id: string;
  type: "pane";
  /** Not a library item: names the page's unsent draft in `chatDrafts`. Starts with `new:`. */
  itemId: string;
  itemType: "new";
  view: "/new";
  /** The folder what is made here goes into. Absent = the top of the library. */
  folderId?: string;
}

export const NEW_TAB_ID_PREFIX = "new:";

export type ItemPaneState =
  | NewTabPaneState
  | ChatItemPaneState
  | TerminalItemPaneState
  | MarkdownItemPaneState
  | WorkflowItemPaneState;

export interface ItemSplitState {
  id: string;
  type: "split";
  orientation: "horizontal" | "vertical";
  children: ItemLayoutNode[];
  sizes: number[];
}

export type ItemLayoutNode = ItemPaneState | ItemSplitState;

export interface TabStateItem {
  id: string;
  type: TabType;
  layout: ItemLayoutNode;
  focusedPaneId: string;
  /** Temporary tab: the next item opened from the sidebar takes its place. Absent = kept. */
  preview?: boolean;
}

export interface TabsUiState {
  tabs: TabStateItem[];
  activeTabId: string | null;
}

export interface WorkspaceSettings {
  chatTreeExpandedFolderIds?: string[];
  tabs?: TabStateItem[];
  activeTabId?: string | null;
  sidebarViewMode?: ChatSidebarViewMode;
  chatTreeSortOrder?: ChatTreeSortOrder;
  chatTreeFolderPlacement?: ChatTreeFolderPlacement;
  /** Unsent composer documents per chat id. Strings are legacy drafts. */
  chatDrafts?: Record<string, TiptapDocument | string>;
  /** Files added to unsent messages, per chat id. */
  chatDraftAttachments?: Record<string, ChatAttachment[]>;
}

export type WorkspaceSettingsPatch = Partial<WorkspaceSettings>;

export interface ProviderCredentialTestInput {
  providerId: ProviderId;
  config: Record<string, unknown>;
}

export interface ProviderCredentialTestResult {
  providerId: ProviderId;
  ok: boolean;
  message: string;
}

/** Remaining prepaid credit. `spent` is null when the provider doesn't report it. */
export interface ProviderBalance {
  balance: number;
  /** ISO 4217 code; DeepSeek accounts can be in CNY, the rest are in USD. */
  currency: string;
  spent: number | null;
}

export interface ProviderInfo {
  id: string;
  displayName: string;
  catalogId: ProviderId;
}

export type ProviderModelStatus = "active" | "deprecated" | "removed";

export interface ProviderModelInfo {
  id: string;
  providerId: string;
  providerModelId: string;
  displayName: string | null;
  isEnabled: boolean;
  status: ProviderModelStatus;
  /**
   * Raw model entry as the provider returned it — see `getModelDetails`.
   * Only `listProviderModels` carries it; the chat-side enabled-model list
   * leaves it off so a large catalog is not cloned over IPC for nothing.
   */
  metadata?: Record<string, unknown>;
  /** Thinking efforts this model accepts; empty when it does not reason. */
  reasoningEfforts?: ReasoningEffort[];
  /** Which files this model takes as they are. */
  fileSupport?: ModelFileSupport;
  /** Custom temperature limit; null when unsupported. */
  temperatureMax?: number | null;
  /** Context window in tokens; null when the provider does not report one. */
  contextLength?: number | null;
  /** Who made the model, as the provider reported it (e.g. "anthropic"). */
  creator?: string | null;
  /** When the model was pinned in the picker; null when it is not pinned. */
  pinnedAt?: number | null;
  /**
   * Effort last chosen for this model, restored when it is picked again.
   * `null` is an explicit provider default; absent means never chosen.
   */
  rememberedEffort?: ReasoningEffort | null;
}

/** A model + effort pair sent with a chat request. */
export interface RecentModelUsage {
  modelId: string;
  /** Null for the provider default. */
  reasoningEffort: ReasoningEffort | null;
  usedAt: number;
}

export interface SaveProviderInput {
  catalogId: ProviderId;
  displayName?: string;
  config: Record<string, unknown>;
}

export interface SaveProviderResult {
  id: string;
  displayName: string;
  catalogId: ProviderId;
}

export interface RenameProviderInput {
  providerId: string;
  displayName: string;
}

export interface UpdateProviderSecretsInput {
  providerId: string;
  config: Record<string, unknown>;
}

export interface McpToolInfo {
  name: string;
  title: string;
  description: string;
  /** The server says it changes nothing, so it runs without asking. */
  isReadOnly: boolean;
}

export interface McpServerInfo {
  id: string;
  name: string;
  url: string;
  /** Its sign-in ended; it can't be used until the user signs in again. */
  needsSignIn: boolean;
  /** As last reported by the server. */
  tools: McpToolInfo[];
  /** Unset when the user typed its address instead. */
  marketplace?: MarketplaceSource;
}

export interface MarketplaceCatalogInfo extends MarketplaceCatalog {
  /** When this copy was downloaded, in epoch milliseconds. */
  savedAt: number;
}

export interface UpdateModelInput {
  isEnabled?: boolean;
  displayName?: string | null;
  isPinned?: boolean;
  /** Remembers the effort for this model; null records the provider default. */
  rememberedEffort?: ReasoningEffort | null;
}

export interface UpdateModelResult {
  id: string;
  providerId: string;
  providerModelId: string;
  displayName: string | null;
  isEnabled: boolean;
  status: ProviderModelStatus;
  pinnedAt: number | null;
  rememberedEffort?: ReasoningEffort | null;
}

export interface SetProviderModelsEnabledResult {
  providerId: string;
  isEnabled: boolean;
  matchedCount: number;
  updatedCount: number;
}

export type EditMessageBehavior = "branch" | "overwrite";

/** "message": the message and its descendants. "branch": all siblings (same parentId) and their descendants. */
export type DeleteMessageScope = "message" | "branch";

export interface IpcApi {
  platform: NodeJS.Platform;
  onSystemEvent: (callback: (event: import("../events").SystemEvent) => void) => () => void;
  onTerminalEvent: (callback: (event: TerminalEvent) => void) => () => void;
  onFlushMarkdownEditors: (callback: (requestId: string) => void) => () => void;
  ackMarkdownEditorsFlushed: (requestId: string) => void;
  getSystemState: () => Promise<import("../events").SystemState>;
  listWorkspaces: () => Promise<WorkspaceInfo[]>;
  /** Takes every workspace's id in the new order; returns the list as saved. */
  reorderWorkspaces: (ids: string[]) => Promise<WorkspaceInfo[]>;
  getActiveWorkspace: (options?: GetActiveWorkspaceOptions) => Promise<ActiveWorkspaceInfo>;
  createWorkspace: (name: string) => Promise<WorkspaceInfo>;
  setActiveWorkspace: (id: string) => Promise<ActiveWorkspaceInfo>;
  updateWorkspace: (id: string, input: WorkspaceUpdateInput) => Promise<WorkspaceInfo>;
  /** Stores a copy of an image and shows it as the workspace's picture. */
  setWorkspaceAvatarImage: (id: string, data: ArrayBuffer) => Promise<WorkspaceInfo>;
  getWorkspaceSettings: (id: string) => Promise<WorkspaceSettings>;
  updateWorkspaceSettings: (
    id: string,
    settingsPatch: WorkspaceSettingsPatch,
  ) => Promise<WorkspaceSettings>;
  getGlobalChatSettings: () => Promise<GlobalChatSettings>;
  updateGlobalChatSettings: (input: GlobalChatSettingsUpdateInput) => Promise<GlobalChatSettings>;
  getSumiSettings: () => Promise<SumiSettings>;
  updateSumiSettings: (input: SumiSettingsUpdateInput) => Promise<SumiSettings>;
  getToolSettings: () => Promise<ToolSettings>;
  updateTerminalToolSettings: (
    input: TerminalToolSettingsUpdateInput,
  ) => Promise<TerminalToolSettings>;
  updateToolDefaults: (input: Partial<ToolDefaults>) => Promise<ToolDefaults>;
  /** Opens a native folder picker. Resolves to null when the user cancels. */
  canvasMaterialsSupported: boolean;
  setCanvasMaterial: (material: import("../canvas").CanvasMaterial) => Promise<void>;
  pickTerminalWorkingDirectory: () => Promise<string | null>;
  executeContextMenuCommand: (input: ContextMenuCommandInput) => Promise<void>;
  /** Mirrors the unread chat count onto the application menu. */
  setUnreadChatCount: (count: number) => Promise<void>;
  getChatTree: (workspaceId: string) => Promise<ChatTreeSnapshot>;
  getChatTreeChildren: (
    workspaceId: string,
    parentFolderId?: string | null,
  ) => Promise<ChatTreeChildrenSlice>;
  /** Looks inside chats and notes, not at their names. */
  searchText: (
    workspaceId: string,
    query: string,
    type: TextSearchItemType | null,
  ) => Promise<TextSearchMatch[]>;
  getChatTreeUiState: (workspaceId: string) => Promise<ChatTreeUiState>;
  setChatTreeUiState: (
    workspaceId: string,
    expandedFolderIds: string[],
  ) => Promise<ChatTreeUiState>;
  deleteChatTreeItems: (
    workspaceId: string,
    items: ChatTreeItemRef[],
  ) => Promise<DeleteChatTreeItemsResult>;
  getWorkspaceTabsUiState: (workspaceId: string) => Promise<TabsUiState>;
  setWorkspaceTabsUiState: (workspaceId: string, tabs: TabStateItem[]) => Promise<TabsUiState>;
  getItem: (id: string) => Promise<ItemInfo>;
  updateItemTitle: (id: string, title: string) => Promise<ItemInfo>;
  moveItem: (id: string, folderId: string | null) => Promise<ItemInfo>;
  deleteItem: (id: string) => Promise<void>;
  getChat: (id: string) => Promise<ChatInfo>;
  listChatMessages: (chatId: string, branchId?: string | null) => Promise<HanokiUiMessage[]>;
  listAllChatMessages: (chatId: string) => Promise<HanokiUiMessage[]>;
  switchChatBranch: (chatId: string, branchId: string) => Promise<HanokiUiMessage[]>;
  editMessage: (
    messageId: string,
    content: TiptapDocument | string,
    behavior: EditMessageBehavior,
  ) => Promise<HanokiUiMessage[]>;
  deleteMessage: (messageId: string, scope: DeleteMessageScope) => Promise<HanokiUiMessage[]>;
  setMessagePinned: (messageId: string, pinned: boolean) => Promise<void>;
  /** Stores a translation for reading, or removes it with `null`. Never changes the chat context. */
  setMessageTranslation: (
    messageId: string,
    language: string,
    translation: MessageTranslation | null,
  ) => Promise<void>;
  listPinnedBranches: () => Promise<PinnedBranchSummary[]>;
  /** Adds a new version of a workflow message that uses `nodeId`'s output as its text. */
  /** `iteration` picks an earlier pass of a step a loop ran again; absent is its latest. */
  applyWorkflowStepAsMessage: (
    messageId: string,
    nodeId: string,
    iteration?: number,
  ) => Promise<HanokiUiMessage[]>;
  createFolder: (
    workspaceId: string,
    name: string,
    parentId?: string | null,
  ) => Promise<FolderInfo>;
  updateFolderName: (id: string, name: string) => Promise<FolderInfo>;
  moveFolder: (id: string, parentId: string | null) => Promise<FolderInfo>;
  deleteFolder: (id: string) => Promise<void>;
  createChat: (workspaceId: string, title: string, folderId?: string | null) => Promise<ChatInfo>;
  /** Chats never written in: no messages, the default title, nothing set up in them. */
  listEmptyChats: (workspaceId: string) => Promise<ChatInfo[]>;
  cloneChat: (chatId: string) => Promise<ChatInfo>;
  /** Stores a file and reads its text; rejects with what to tell the user when it can't. */
  importAttachment: (name: string, data: ArrayBuffer) => Promise<ChatAttachment>;
  /** Keeps any file for a note. Rejects with what to tell the user when it can't. */
  importNoteFile: (name: string, data: ArrayBuffer) => Promise<StoredNoteFile>;
  /** Keeps a copy of a picture on the web for a note, or null when there is none to keep. */
  importNotePicture: (url: string) => Promise<StoredNoteFile | null>;
  /** Puts a stored picture on the clipboard, with HTML for apps that prefer it. */
  copyPicture: (id: string, html: string) => Promise<void>;
  /** A stored file, ready to go on another message. */
  reuseAttachment: (id: string, name: string) => Promise<ChatAttachment>;
  /** Opens a copy in the system's app for that kind of file. */
  openAttachment: (id: string, name: string) => Promise<void>;
  /** Opens a file shown in a chat, or shows it in its folder when opening could run it. */
  openMedia: (filePath: string) => Promise<void>;
  showMediaInFolder: (filePath: string) => Promise<void>;
  exportChat: (chatId: string, format: ChatExportFormat) => Promise<ChatExportResult>;
  updateChatTitle: (id: string, title: string) => Promise<ChatInfo>;
  updateChatSettings: (id: string, input: ChatSettingsUpdateInput) => Promise<ChatInfo>;
  moveChat: (id: string, folderId: string | null) => Promise<ChatInfo>;
  deleteChat: (id: string) => Promise<void>;
  createTerminal: (
    workspaceId: string,
    title: string,
    folderId?: string | null,
  ) => Promise<TerminalInfo>;
  startTerminal: (id: string) => Promise<TerminalSessionSnapshot>;
  writeTerminal: (id: string, data: string) => Promise<void>;
  resizeTerminal: (id: string, columns: number, rows: number) => Promise<void>;
  createMarkdown: (
    workspaceId: string,
    title: string,
    folderId?: string | null,
  ) => Promise<MarkdownInfo>;
  queueMarkdownContent: (id: string, markdown: string) => Promise<void>;
  flushMarkdownContent: (id: string) => Promise<MarkdownInfo>;
  listMarkdownTitles: (workspaceId: string) => Promise<MarkdownTitleOption[]>;
  listNoteBacklinks: (itemId: string) => Promise<NoteBacklink[]>;
  exportMarkdownNotesFolder: (workspaceId: string) => Promise<NotesFolderExportResult>;
  importMarkdownNotesFolder: (workspaceId: string) => Promise<NotesFolderImportResult>;
  createWorkflow: (
    workspaceId: string,
    title: string,
    folderId?: string | null,
  ) => Promise<WorkflowInfo>;
  updateWorkflowGraph: (id: string, graph: WorkflowGraph) => Promise<WorkflowInfo>;
  listWorkflows: (workspaceId: string) => Promise<WorkflowSummary[]>;
  listProviders: () => Promise<ProviderInfo[]>;
  listProviderModels: (providerId: string) => Promise<ProviderModelInfo[]>;
  /** Re-fetches the provider's model list; rejects with the sync error on failure. */
  syncProviderModels: (providerId: string) => Promise<void>;
  testProviderCredentials: (
    input: ProviderCredentialTestInput,
  ) => Promise<ProviderCredentialTestResult>;
  saveProvider: (input: SaveProviderInput) => Promise<SaveProviderResult>;
  renameProvider: (input: RenameProviderInput) => Promise<ProviderInfo>;
  updateProviderSecrets: (input: UpdateProviderSecretsInput) => Promise<ProviderInfo>;
  deleteProvider: (providerId: string) => Promise<void>;
  /** Null for providers that don't report a balance. */
  getProviderBalance: (providerId: string) => Promise<ProviderBalance | null>;
  listMcpServers: () => Promise<McpServerInfo[]>;
  /** Opens the server's sign-in in the browser; resolves once it is done and the server is saved. */
  addMcpServer: (url: string) => Promise<McpServerInfo>;
  signInToMcpServer: (id: string) => Promise<McpServerInfo>;
  /** Stops waiting for the browser; the pending add or sign-in rejects. */
  cancelMcpSignIn: () => Promise<void>;
  /** Connects to the server and reads its tools again. */
  refreshMcpServer: (id: string) => Promise<McpServerInfo>;
  renameMcpServer: (id: string, name: string) => Promise<McpServerInfo>;
  deleteMcpServer: (id: string) => Promise<void>;
  /** The copy on this computer, however old, without going online. Null when there is none. */
  getSavedMarketplaceCatalog: () => Promise<MarketplaceCatalogInfo | null>;
  /** Downloads the catalog, unless the saved copy is recent. */
  getMarketplaceCatalog: () => Promise<MarketplaceCatalogInfo>;
  /** Like `addMcpServer`, for a server in the catalog; the server remembers where it came from. */
  addMarketplaceServer: (source: MarketplaceSource) => Promise<McpServerInfo>;
  /** Every active model, enabled or not, with picker preferences. */
  listModels: () => Promise<ProviderModelInfo[]>;
  listRecentModels: () => Promise<RecentModelUsage[]>;
  removeRecentModel: (modelId: string, reasoningEffort: ReasoningEffort | null) => Promise<void>;
  updateModel: (modelId: string, input: UpdateModelInput) => Promise<UpdateModelResult>;
  setProviderModelsEnabled: (
    providerId: string,
    isEnabled: boolean,
  ) => Promise<SetProviderModelsEnabledResult>;
  checkForUpdates: () => Promise<import("../events").UpdateStateSnapshot>;
  installUpdate: () => Promise<void>;
  openReleasesPage: () => Promise<void>;
}
