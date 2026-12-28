import {
  type ActiveWorkspaceInfo,
  type ItemLayoutNode,
  type GetActiveWorkspaceOptions,
  IPC_CHANNELS,
  type TabStateItem,
  type TabsUiState,
  type WorkspaceInfo,
  type WorkspaceSettings,
  type WorkspaceSettingsPatch,
  type WorkspaceUpdateInput,
} from "@shared/ipc";
import { parseChatId } from "@shared/chat/chat-id";
import { isWorkspaceAvatar } from "@shared/workspace/workspace-avatar";
import { parseWorkspaceId } from "@shared/workspace/workspace-id";
import { parseWorkspaceName } from "@shared/workspace/workspace-name";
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
  const parsedId = parseWorkspaceId(input);
  if (!parsedId.ok) {
    throw AppError.badRequest(parsedId.error);
  }

  return parsedId.value;
}

function parseValidWorkspaceName(input: unknown): string {
  const parsedName = parseWorkspaceName(input);
  if (!parsedName.ok) {
    throw AppError.badRequest(parsedName.error);
  }

  return parsedName.value;
}

function parseWorkspaceUpdateInput(args: unknown[]): [string, WorkspaceUpdateInput] {
  expectArgCount(args, 2);

  const workspaceId = parseValidWorkspaceId(args[0]);
  const rawInput = args[1];

  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    throw AppError.badRequest("Workspace update payload must be an object.");
  }

  const inputRecord = rawInput as Record<string, unknown>;
  const allowedKeys = new Set(["name", "avatar"]);
  for (const key of Object.keys(inputRecord)) {
    if (!allowedKeys.has(key)) {
      throw AppError.badRequest(`Unsupported workspace update field "${key}".`);
    }
  }

  const parsedInput: WorkspaceUpdateInput = {};

  if (inputRecord.name !== undefined) {
    parsedInput.name = parseValidWorkspaceName(inputRecord.name);
  }

  if (inputRecord.avatar !== undefined) {
    if (inputRecord.avatar !== null && !isWorkspaceAvatar(inputRecord.avatar)) {
      throw AppError.badRequest("Unknown workspace avatar.");
    }
    parsedInput.avatar = inputRecord.avatar;
  }

  return [workspaceId, parsedInput];
}

function parseWorkspaceSettingsUpdateInput(args: unknown[]): [string, WorkspaceSettingsPatch] {
  expectArgCount(args, 2);

  const workspaceId = parseValidWorkspaceId(args[0]);
  const rawPatch = args[1];
  if (!rawPatch || typeof rawPatch !== "object" || Array.isArray(rawPatch)) {
    throw AppError.badRequest("Workspace settings patch must be an object.");
  }

  return [workspaceId, rawPatch as WorkspaceSettingsPatch];
}

function parseValidTabId(input: unknown): string {
  if (typeof input !== "string" || input.trim().length === 0) {
    throw AppError.badRequest("tab.id must be a non-empty string.");
  }

  return input;
}

function parseValidChatId(input: unknown): string {
  const parsedId = parseChatId(input);
  if (!parsedId.ok) {
    throw AppError.badRequest(parsedId.error);
  }

  return parsedId.value;
}

function parseValidTabType(input: unknown): "item" {
  if (input !== "item") {
    throw AppError.badRequest('tab.type must be "item".');
  }

  return "item";
}

function parseTabsArray(input: unknown): TabStateItem[] {
  if (!Array.isArray(input)) {
    throw AppError.badRequest("Tabs must be an array.");
  }

  return input.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw AppError.badRequest(`Tab at index ${index} must be an object.`);
    }

    const record = entry as Record<string, unknown>;
    const allowedKeys = new Set(["id", "type", "layout", "focusedPaneId", "preview"]);
    for (const key of Object.keys(record)) {
      if (!allowedKeys.has(key)) {
        throw AppError.badRequest(`Unsupported tab field "${key}".`);
      }
    }

    const tab: TabStateItem = {
      id: parseValidTabId(record.id),
      type: parseValidTabType(record.type),
      layout: parseChatLayoutNode(record.layout),
      focusedPaneId: parseValidTabId(record.focusedPaneId),
    };
    if (record.preview === true) tab.preview = true;
    return tab;
  });
}

function parseChatLayoutNode(input: unknown, depth = 0): ItemLayoutNode {
  if (depth > 20 || !input || typeof input !== "object" || Array.isArray(input)) {
    throw AppError.badRequest("Invalid chat layout node.");
  }
  const record = input as Record<string, unknown>;
  const id = parseValidTabId(record.id);
  if (record.type === "pane") {
    const itemType = record.itemType;
    if (
      itemType !== "chat" &&
      itemType !== "terminal" &&
      itemType !== "markdown" &&
      itemType !== "workflow"
    ) {
      throw AppError.badRequest("Invalid item pane type.");
    }
    if (itemType === "workflow") {
      return {
        id,
        type: "pane",
        itemId: parseValidChatId(record.itemId),
        itemType: "workflow",
        view: "/workflow",
      };
    }
    if (itemType === "terminal") {
      return {
        id,
        type: "pane",
        itemId: parseValidChatId(record.itemId),
        itemType: "terminal",
        view: "/terminal",
      };
    }
    if (itemType === "markdown") {
      return {
        id,
        type: "pane",
        itemId: parseValidChatId(record.itemId),
        itemType: "markdown",
        view: "/markdown",
      };
    }
    if (record.view !== "/chat") {
      throw AppError.badRequest("Invalid chat pane view.");
    }
    return {
      id,
      type: "pane",
      itemId: parseValidChatId(record.itemId),
      itemType: "chat",
      view: "/chat",
    };
  }
  if (
    record.type !== "split" ||
    (record.orientation !== "horizontal" && record.orientation !== "vertical") ||
    !Array.isArray(record.children) ||
    record.children.length < 2 ||
    !Array.isArray(record.sizes) ||
    record.sizes.length !== record.children.length ||
    !record.sizes.every((size) => typeof size === "number" && Number.isFinite(size) && size > 0)
  ) {
    throw AppError.badRequest("Invalid chat split node.");
  }
  return {
    id,
    type: "split",
    orientation: record.orientation,
    children: record.children.map((child) => parseChatLayoutNode(child, depth + 1)),
    sizes: record.sizes as number[],
  };
}

function parseGetActiveWorkspaceInput(args: unknown[]): [GetActiveWorkspaceOptions] {
  expectArgCount(args, 0, 1);

  if (args.length === 0 || args[0] === undefined) {
    return [{}];
  }

  if (typeof args[0] !== "object" || args[0] === null || Array.isArray(args[0])) {
    throw AppError.badRequest("getActive options must be an object when provided.");
  }

  const options = args[0] as Record<string, unknown>;
  const allowedKeys = new Set(["includeSettings"]);
  for (const key of Object.keys(options)) {
    if (!allowedKeys.has(key)) {
      throw AppError.badRequest(`Unsupported getActive option field "${key}".`);
    }
  }

  if (options.includeSettings !== undefined && typeof options.includeSettings !== "boolean") {
    throw AppError.badRequest("includeSettings must be a boolean when provided.");
  }

  return [{ includeSettings: options.includeSettings as boolean | undefined }];
}

export function registerWorkspaceIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[], WorkspaceInfo[]>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.list,
    parseArgs: (args) => {
      expectArgCount(args, 0);
      return [];
    },
    handler: ({ services }) => services.workspaces.listWorkspaces(),
  });

  registerInvokeHandler<[GetActiveWorkspaceOptions], ActiveWorkspaceInfo>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.workspaces.getActive,
      parseArgs: parseGetActiveWorkspaceInput,
      handler: ({ services }, _event, options) => services.workspaces.getActiveWorkspace(options),
    },
  );

  registerInvokeHandler<[string], WorkspaceInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.create,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceName(args[0])];
    },
    handler: ({ services }, _event, name) => services.workspaces.createWorkspace(name),
  });

  registerInvokeHandler<[string], ActiveWorkspaceInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.setActive,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceId(args[0])];
    },
    handler: ({ services }, _event, id) => services.workspaces.setActiveWorkspace(id),
  });

  registerInvokeHandler<[string, WorkspaceUpdateInput], WorkspaceInfo>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.workspaces.update,
      parseArgs: parseWorkspaceUpdateInput,
      handler: ({ services }, _event, id, input) => services.workspaces.updateWorkspace(id, input),
    },
  );

  registerInvokeHandler<[string[]], WorkspaceInfo[]>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.reorder,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      if (!Array.isArray(args[0])) {
        throw AppError.badRequest("Workspace order must be an array of ids.");
      }
      return [args[0].map(parseValidWorkspaceId)];
    },
    handler: ({ services }, _event, ids) => services.workspaces.reorderWorkspaces(ids),
  });

  registerInvokeHandler<[string, Uint8Array], WorkspaceInfo>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.setAvatarImage,
    parseArgs: (args) => {
      expectArgCount(args, 2);
      const data = args[1];
      if (!(data instanceof ArrayBuffer) && !(data instanceof Uint8Array)) {
        throw AppError.badRequest("Image data must be binary.");
      }
      return [parseValidWorkspaceId(args[0]), new Uint8Array(data)];
    },
    handler: ({ services }, _event, id, data) =>
      services.workspaces.setWorkspaceAvatarImage(id, data),
  });

  registerInvokeHandler<[string], WorkspaceSettings>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.getSettings,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceId(args[0])];
    },
    handler: ({ services }, _event, id) => services.workspaces.getWorkspaceSettings(id),
  });

  registerInvokeHandler<[string, WorkspaceSettingsPatch], WorkspaceSettings>(
    context,
    registeredChannels,
    {
      channel: IPC_CHANNELS.workspaces.updateSettings,
      parseArgs: parseWorkspaceSettingsUpdateInput,
      handler: ({ services }, _event, id, settingsPatch) =>
        services.workspaces.updateWorkspaceSettings(id, settingsPatch),
    },
  );

  registerInvokeHandler<[string], TabsUiState>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.getTabsUiState,
    parseArgs: (args) => {
      expectArgCount(args, 1);
      return [parseValidWorkspaceId(args[0])];
    },
    handler: ({ services }, _event, workspaceId) => services.chatTree.getTabsUiState(workspaceId),
  });

  registerInvokeHandler<[string, TabStateItem[]], TabsUiState>(context, registeredChannels, {
    channel: IPC_CHANNELS.workspaces.setTabsUiState,
    parseArgs: (args) => {
      expectArgCount(args, 2);
      return [parseValidWorkspaceId(args[0]), parseTabsArray(args[1])];
    },
    handler: ({ services }, _event, workspaceId, tabs) =>
      services.chatTree.setTabsUiState(workspaceId, tabs),
  });
}
