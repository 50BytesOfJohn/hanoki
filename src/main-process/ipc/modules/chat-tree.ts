import {
  IPC_CHANNELS,
  type ChatTreeItemRef,
  type ChatTreeChildrenSlice,
  type ChatTreeSnapshot,
  type ChatTreeUiState,
  type DeleteChatTreeItemsResult,
  type TextSearchItemType,
  type TextSearchMatch,
} from "@shared/ipc";
import { parseChatId } from "@shared/chat/chat-id";
import { parseFolderId } from "@shared/folder/folder-id";
import { parseWorkspaceId } from "@shared/workspace/workspace-id";
import type { IpcHandlerContext } from "../core/context";
import { AppError } from "../core/errors";
import { registerInvokeHandler } from "../core/register-invoke-handler";

function expectArgCount(args: unknown[], min: number, max = min): void {
  if (args.length < min || args.length > max) {
    throw AppError.badRequest(
      `Invalid IPC argument count. Expected ${min === max ? `${min}` : `${min}-${max}`}, received ${args.length}.`,
    );
  }
}

function parseValidWorkspaceId(input: unknown): string {
  const parsed = parseWorkspaceId(input);
  if (!parsed.ok) {
    throw AppError.badRequest(parsed.error);
  }

  return parsed.value;
}

function parseNullableFolderId(input: unknown): string | null {
  if (input === null || input === undefined) {
    return null;
  }

  const parsed = parseFolderId(input);
  if (!parsed.ok) {
    throw AppError.badRequest(parsed.error);
  }

  return parsed.value;
}

function parseStringArray(input: unknown, label: string): string[] {
  if (!Array.isArray(input)) {
    throw AppError.badRequest(`${label} must be an array.`);
  }

  const values: string[] = [];
  for (const entry of input) {
    if (typeof entry !== "string") {
      throw AppError.badRequest(`${label} must contain only strings.`);
    }

    values.push(entry);
  }

  return values;
}

function parseChatTreeItemRefs(input: unknown): ChatTreeItemRef[] {
  if (!Array.isArray(input)) {
    throw AppError.badRequest("Chat tree items must be an array.");
  }

  const items: ChatTreeItemRef[] = [];

  for (const entry of input) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw AppError.badRequest("Each chat tree item must be an object.");
    }

    const record = entry as Record<string, unknown>;

    if (record.kind === "item") {
      const parsedChatId = parseChatId(record.id);
      if (!parsedChatId.ok) {
        throw AppError.badRequest(parsedChatId.error);
      }

      items.push({ kind: "item", id: parsedChatId.value });
      continue;
    }

    if (record.kind === "folder") {
      const parsedFolderId = parseFolderId(record.id);
      if (!parsedFolderId.ok) {
        throw AppError.badRequest(parsedFolderId.error);
      }

      items.push({ kind: "folder", id: parsedFolderId.value });
      continue;
    }

    throw AppError.badRequest("Chat tree item kind must be 'item' or 'folder'.");
  }

  return items;
}

const MAX_TEXT_QUERY_LENGTH = 500;

function parseTextQuery(input: unknown): string {
  if (typeof input !== "string" || input.length > MAX_TEXT_QUERY_LENGTH) {
    throw AppError.badRequest(`Search query must be up to ${MAX_TEXT_QUERY_LENGTH} characters.`);
  }
  return input;
}

function parseTextSearchItemType(input: unknown): TextSearchItemType | null {
  if (input === null || input === "chat" || input === "markdown") return input;
  throw AppError.badRequest("Text search type must be 'chat', 'markdown' or null.");
}

export function registerChatTreeIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[string], ChatTreeSnapshot>(context, registeredChannels, {
    channel: IPC_CHANNELS.chatTree.get,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceId(args[0])];
    },
    handler: ({ services }, _event, workspaceId) => services.chatTree.getChatTree(workspaceId),
  });

  registerInvokeHandler<[string, string | null], ChatTreeChildrenSlice>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.chatTree.getChildren,
      parseArgs: (args) => {
        expectArgCount(args, 1, 2);
        return [parseValidWorkspaceId(args[0]), parseNullableFolderId(args[1])];
      },
      handler: ({ services }, _event, workspaceId, parentFolderId) =>
        services.chatTree.getChatTreeChildren(workspaceId, parentFolderId),
    },
  );

  registerInvokeHandler<[string], ChatTreeUiState>(context, registeredChannels, {
    channel: IPC_CHANNELS.chatTree.getUiState,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceId(args[0])];
    },
    handler: ({ services }, _event, workspaceId) =>
      services.chatTree.getChatTreeUiState(workspaceId),
  });

  registerInvokeHandler<[string, string[]], ChatTreeUiState>(context, registeredChannels, {
    channel: IPC_CHANNELS.chatTree.setUiState,
    parseArgs: (args) => {
      expectArgCount(args, 2);
      return [parseValidWorkspaceId(args[0]), parseStringArray(args[1], "Expanded folder IDs")];
    },
    handler: ({ services }, _event, workspaceId, expandedFolderIds) =>
      services.chatTree.setChatTreeUiState(workspaceId, expandedFolderIds),
  });

  registerInvokeHandler<[string, ChatTreeItemRef[]], DeleteChatTreeItemsResult>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.chatTree.deleteItems,
      parseArgs: (args) => {
        expectArgCount(args, 2);
        return [parseValidWorkspaceId(args[0]), parseChatTreeItemRefs(args[1])];
      },
      handler: async ({ services }, _event, workspaceId, items) => {
        const result = services.chatTree.deleteChatTreeItems(workspaceId, items);
        await services.terminals.pruneMissingItems();
        return result;
      },
    },
  );

  registerInvokeHandler<[string, string, TextSearchItemType | null], TextSearchMatch[]>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.chatTree.searchText,
      parseArgs: (args) => {
        expectArgCount(args, 3);
        return [
          parseValidWorkspaceId(args[0]),
          parseTextQuery(args[1]),
          parseTextSearchItemType(args[2]),
        ];
      },
      handler: ({ services }, _event, workspaceId, query, type) =>
        services.chatTree.searchText(workspaceId, query, type),
    },
  );
}
