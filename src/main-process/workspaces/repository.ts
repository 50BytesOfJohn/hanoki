import { asc, eq, max } from "drizzle-orm";

import { isWorkspaceAvatar, type WorkspaceAvatar } from "@shared/workspace/workspace-avatar";
import { DEFAULT_WORKSPACE_ID } from "@shared/workspace/workspace-id";
import {
  NEW_TAB_ID_PREFIX,
  type ItemLayoutNode,
  type WorkspaceSettings,
  type WorkspaceSettingsPatch,
} from "@shared/ipc";
import { isChatTreeFolderPlacement, isChatTreeSortOrder } from "@shared/chat/chat-tree-sort";
import { isChatAttachment } from "@shared/chat/attachments";
import { parseTiptapDocument } from "@shared/tiptap/document";
import { getAppDatabase } from "../db/database";
import { workspaces } from "../db/schema";

export interface WorkspaceRow {
  id: string;
  name: string;
  avatar: WorkspaceAvatar | null;
  avatarImageId: string | null;
  settings: WorkspaceSettings;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceInfoRow {
  id: string;
  name: string;
  avatar: WorkspaceAvatar | null;
  avatarImageId: string | null;
}

interface CreateWorkspaceInput {
  id: string;
  name: string;
  settings?: WorkspaceSettings;
}

interface UpdateWorkspaceInput {
  name?: string;
  avatar?: WorkspaceAvatar | null;
  avatarImageId?: string;
}

type WorkspaceTableRow = typeof workspaces.$inferSelect;
type WorkspaceInfoTableRow = Pick<WorkspaceTableRow, "id" | "name" | "avatar" | "avatarImageId">;

function isWorkspaceSettings(value: unknown): value is WorkspaceSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const allowedKeys = new Set<keyof WorkspaceSettings>([
    "chatTreeExpandedFolderIds",
    "tabs",
    "activeTabId",
    "sidebarViewMode",
    "chatTreeSortOrder",
    "chatTreeFolderPlacement",
    "chatDrafts",
    "chatDraftAttachments",
  ]);

  for (const key of Object.keys(record)) {
    if (!allowedKeys.has(key as keyof WorkspaceSettings)) {
      return false;
    }
  }

  if (
    record.chatTreeExpandedFolderIds !== undefined &&
    (!Array.isArray(record.chatTreeExpandedFolderIds) ||
      record.chatTreeExpandedFolderIds.some((entry) => typeof entry !== "string"))
  ) {
    return false;
  }

  if (
    record.tabs !== undefined &&
    (!Array.isArray(record.tabs) ||
      record.tabs.some((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          return true;
        }

        const tabRecord = entry as Record<string, unknown>;
        const hasOnlySupportedKeys = Object.keys(tabRecord).every((key) =>
          ["id", "type", "layout", "focusedPaneId", "preview"].includes(key),
        );
        if (!hasOnlySupportedKeys) {
          return true;
        }

        return (
          typeof tabRecord.id !== "string" ||
          tabRecord.id.trim().length === 0 ||
          tabRecord.type !== "item" ||
          !isChatLayoutNode(tabRecord.layout) ||
          typeof tabRecord.focusedPaneId !== "string" ||
          tabRecord.focusedPaneId.trim().length === 0 ||
          (tabRecord.preview !== undefined && typeof tabRecord.preview !== "boolean")
        );
      }))
  ) {
    return false;
  }

  if (
    record.activeTabId !== undefined &&
    record.activeTabId !== null &&
    typeof record.activeTabId !== "string"
  ) {
    return false;
  }

  if (
    record.sidebarViewMode !== undefined &&
    record.sidebarViewMode !== "tree" &&
    record.sidebarViewMode !== "activity"
  ) {
    return false;
  }

  if (record.chatTreeSortOrder !== undefined && !isChatTreeSortOrder(record.chatTreeSortOrder)) {
    return false;
  }

  if (
    record.chatTreeFolderPlacement !== undefined &&
    !isChatTreeFolderPlacement(record.chatTreeFolderPlacement)
  ) {
    return false;
  }

  if (record.chatDrafts !== undefined) {
    if (
      typeof record.chatDrafts !== "object" ||
      record.chatDrafts === null ||
      Array.isArray(record.chatDrafts) ||
      !Object.values(record.chatDrafts).every(
        (draft) => typeof draft === "string" || parseTiptapDocument(draft).ok,
      )
    ) {
      return false;
    }
  }

  if (record.chatDraftAttachments !== undefined) {
    if (
      typeof record.chatDraftAttachments !== "object" ||
      record.chatDraftAttachments === null ||
      Array.isArray(record.chatDraftAttachments) ||
      !Object.values(record.chatDraftAttachments).every(
        (attachments) => Array.isArray(attachments) && attachments.every(isChatAttachment),
      )
    ) {
      return false;
    }
  }

  return true;
}

function isChatLayoutNode(value: unknown, depth = 0): value is ItemLayoutNode {
  if (depth > 20 || !value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.type === "pane") {
    // Chat settings and Pinned moved into the right sidebar and the map into a dialog; panes
    // saved on them open the chat.
    if (record.itemType === "chat" && record.view !== "/chat") {
      record.view = "/chat";
      delete record.graphMessageId;
    }
    if (record.itemType === "new") {
      return (
        Object.keys(record).every((key) =>
          ["id", "type", "itemId", "itemType", "view", "folderId"].includes(key),
        ) &&
        typeof record.id === "string" &&
        record.id.trim().length > 0 &&
        typeof record.itemId === "string" &&
        record.itemId.startsWith(NEW_TAB_ID_PREFIX) &&
        record.view === "/new" &&
        (record.folderId === undefined || typeof record.folderId === "string")
      );
    }
    return (
      Object.keys(record).every((key) =>
        ["id", "type", "itemId", "itemType", "view"].includes(key),
      ) &&
      typeof record.id === "string" &&
      record.id.trim().length > 0 &&
      typeof record.itemId === "string" &&
      record.itemId.trim().length > 0 &&
      (record.itemType === "chat" ||
        record.itemType === "terminal" ||
        record.itemType === "markdown" ||
        record.itemType === "workflow") &&
      (record.itemType === "terminal"
        ? record.view === "/terminal"
        : record.itemType === "markdown"
          ? record.view === "/markdown"
          : record.itemType === "workflow"
            ? record.view === "/workflow"
            : record.view === "/chat")
    );
  }
  if (record.type !== "split") return false;
  return (
    Object.keys(record).every((key) =>
      ["id", "type", "orientation", "children", "sizes"].includes(key),
    ) &&
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    (record.orientation === "horizontal" || record.orientation === "vertical") &&
    Array.isArray(record.children) &&
    record.children.length >= 2 &&
    record.children.every((child) => isChatLayoutNode(child, depth + 1)) &&
    Array.isArray(record.sizes) &&
    record.sizes.length === record.children.length &&
    record.sizes.every((size) => typeof size === "number" && Number.isFinite(size) && size > 0)
  );
}

function normalizeWorkspaceSettings(raw: unknown, workspaceId: string): WorkspaceSettings {
  if (!isWorkspaceSettings(raw)) {
    console.warn(
      `[workspaces] Invalid settings JSON object for workspace "${workspaceId}", using empty object.`,
    );
    return {};
  }

  return raw;
}

function toWorkspaceRow(row: WorkspaceTableRow): WorkspaceRow {
  return {
    id: row.id,
    name: row.name,
    // A picture this version doesn't know falls back to the one drawn from the name.
    avatar: isWorkspaceAvatar(row.avatar) ? row.avatar : null,
    avatarImageId: row.avatarImageId,
    settings: normalizeWorkspaceSettings(row.settings, row.id),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toWorkspaceInfoRow(row: WorkspaceInfoTableRow): WorkspaceInfoRow {
  return {
    id: row.id,
    name: row.name,
    // A picture this version doesn't know falls back to the one drawn from the name.
    avatar: isWorkspaceAvatar(row.avatar) ? row.avatar : null,
    avatarImageId: row.avatarImageId,
  };
}

function requireWorkspaceById(id: string): WorkspaceRow {
  const workspace = getWorkspaceById(id);
  if (!workspace) {
    throw new Error(`Workspace "${id}" does not exist.`);
  }
  return workspace;
}

function requireWorkspaceInfoById(id: string): WorkspaceInfoRow {
  const workspace = getWorkspaceInfoById(id);
  if (!workspace) {
    throw new Error(`Workspace "${id}" does not exist.`);
  }
  return workspace;
}

export function getDefaultWorkspaceName(id: string): string {
  if (id === DEFAULT_WORKSPACE_ID) {
    return "Default";
  }

  return id.replace(/[-_]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

const inOrder = [asc(workspaces.position), asc(workspaces.id)];

export function listWorkspaces(): WorkspaceRow[] {
  const rows = getAppDatabase()
    .select()
    .from(workspaces)
    .orderBy(...inOrder)
    .all();
  return rows.map(toWorkspaceRow);
}

export function listWorkspaceInfoRows(): WorkspaceInfoRow[] {
  const rows = getAppDatabase()
    .select({
      id: workspaces.id,
      name: workspaces.name,
      avatar: workspaces.avatar,
      avatarImageId: workspaces.avatarImageId,
    })
    .from(workspaces)
    .orderBy(...inOrder)
    .all();

  return rows.map(toWorkspaceInfoRow);
}

export function getWorkspaceById(id: string): WorkspaceRow | null {
  const row = getAppDatabase().select().from(workspaces).where(eq(workspaces.id, id)).get();
  return row ? toWorkspaceRow(row) : null;
}

export function getWorkspaceInfoById(id: string): WorkspaceInfoRow | null {
  const row = getAppDatabase()
    .select({
      id: workspaces.id,
      name: workspaces.name,
      avatar: workspaces.avatar,
      avatarImageId: workspaces.avatarImageId,
    })
    .from(workspaces)
    .where(eq(workspaces.id, id))
    .get();

  return row ? toWorkspaceInfoRow(row) : null;
}

export function createWorkspace(input: CreateWorkspaceInput): WorkspaceRow {
  const settings = input.settings ?? {};
  const db = getAppDatabase();
  const last = db
    .select({ position: max(workspaces.position) })
    .from(workspaces)
    .get()?.position;

  db.insert(workspaces)
    .values({
      id: input.id,
      name: input.name,
      settings,
      position: (last ?? -1) + 1,
    })
    .run();

  return requireWorkspaceById(input.id);
}

export function deleteWorkspace(id: string): void {
  getAppDatabase().delete(workspaces).where(eq(workspaces.id, id)).run();
}

export function updateWorkspace(id: string, patch: UpdateWorkspaceInput): WorkspaceInfoRow {
  const nextValues: Partial<typeof workspaces.$inferInsert> = {};

  if (patch.name !== undefined) {
    nextValues.name = patch.name;
  }

  if (patch.avatar !== undefined) {
    nextValues.avatar = patch.avatar;
  }

  if (patch.avatarImageId !== undefined) {
    nextValues.avatarImageId = patch.avatarImageId;
  }

  if (Object.keys(nextValues).length === 0) {
    return requireWorkspaceInfoById(id);
  }

  nextValues.updatedAt = Date.now();

  getAppDatabase().update(workspaces).set(nextValues).where(eq(workspaces.id, id)).run();

  return requireWorkspaceInfoById(id);
}

/** Puts workspaces in this order. Any that aren't listed follow, in the order they had. */
export function reorderWorkspaces(ids: readonly string[]): void {
  const current = listWorkspaceInfoRows().map((workspace) => workspace.id);
  const known = [...new Set(ids)].filter((id) => current.includes(id));
  const next = [...known, ...current.filter((id) => !known.includes(id))];

  getAppDatabase().transaction((tx) => {
    next.forEach((id, position) => {
      tx.update(workspaces).set({ position }).where(eq(workspaces.id, id)).run();
    });
  });
}

export function getWorkspaceSettings(id: string): WorkspaceSettings {
  return requireWorkspaceById(id).settings;
}

export function updateWorkspaceSettings(id: string, patch: WorkspaceSettingsPatch): WorkspaceRow {
  if (!isWorkspaceSettings(patch)) {
    throw new Error("Workspace settings patch must be a JSON object.");
  }

  const currentSettings = getWorkspaceSettings(id);
  const nextSettings: WorkspaceSettings = {
    ...currentSettings,
    ...patch,
  };

  getAppDatabase()
    .update(workspaces)
    .set({
      settings: nextSettings,
      updatedAt: Date.now(),
    })
    .where(eq(workspaces.id, id))
    .run();

  return requireWorkspaceById(id);
}

export function ensureDefaultWorkspace(): WorkspaceRow {
  const existingWorkspace = listWorkspaces()[0];
  if (existingWorkspace) {
    return existingWorkspace;
  }

  return createWorkspace({
    id: DEFAULT_WORKSPACE_ID,
    name: getDefaultWorkspaceName(DEFAULT_WORKSPACE_ID),
    settings: {},
  });
}
