import type { IpcApi } from "@shared/ipc";
import { createApplicationMenuApi } from "./application-menu";
import { createAttachmentsApi } from "./attachments";
import { createChatsApi } from "./chats";
import { createChatTreeApi } from "./chat-tree";
import { createContextMenuApi } from "./context-menu";
import { createEventsApi } from "../events";
import { createFoldersApi } from "./folders";
import { createMessagesApi } from "./messages";
import { createItemsApi } from "./items";
import { createMarkdownApi } from "./markdown";
import { createMarketplaceApi } from "./marketplace";
import { createMcpServersApi } from "./mcp-servers";
import { createModelsApi } from "./models";
import { createProvidersApi } from "./providers";
import { createSettingsApi } from "./settings";
import { createUpdatesApi } from "./updates";
import { createTerminalsApi } from "./terminals";
import { createWorkflowsApi } from "./workflows";
import { createWorkspaceApi } from "./workspaces";

export function createElectronApi(): IpcApi {
  return {
    platform: process.platform,
    ...createWorkspaceApi(),
    ...createSettingsApi(),
    ...createContextMenuApi(),
    ...createApplicationMenuApi(),
    ...createChatTreeApi(),
    ...createFoldersApi(),
    ...createItemsApi(),
    ...createMarkdownApi(),
    ...createWorkflowsApi(),
    ...createChatsApi(),
    ...createMessagesApi(),
    ...createAttachmentsApi(),
    ...createTerminalsApi(),
    ...createModelsApi(),
    ...createProvidersApi(),
    ...createMcpServersApi(),
    ...createMarketplaceApi(),
    ...createUpdatesApi(),
    ...createEventsApi(),
  };
}
