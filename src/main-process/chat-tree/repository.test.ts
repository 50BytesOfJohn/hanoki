import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { HANOKI_READ_CHAR_CEILING } from "@shared/chat/attached-items";
import { MAX_MARKDOWN_LENGTH } from "@shared/markdown/content";

import { isStepCount, ToolLoopAgent } from "ai";
import { MockLanguageModelV3 } from "ai/test";

import { closeAppDatabase, getAppDatabase } from "../db/database";
import { items, noteLinks } from "../db/schema";
import { beginChatGeneration, endChatGeneration } from "../server/chat-generation-gate";
import {
  listAllMessagesByChatId,
  listMessagesByChatId,
  upsertMessage,
} from "../messages/repository";
import {
  collectDiscoveredHanokiTools,
  collectDiscoveredHanokiToolsFromMessages,
  createHanokiTools,
  hanokiSendKickNeedsApproval,
  HANOKI_CORE_TOOL_NAMES,
  HANOKI_TOOL_NAMES,
  resolveAttachedItemPointers,
  searchHanokiToolCatalog,
  type HanokiTerminalPort,
} from "../server/assistant/hanoki-tools";
import { isApprovalToolName } from "@shared/chat/tool-approval";
import { createChatTreeService } from "../services/chat-tree-service";
import { createWorkspace, updateWorkspaceSettings } from "../workspaces/repository";
import {
  cloneChat,
  createChat,
  createFolder,
  createMarkdown,
  createTerminal,
  updateMarkdownContent,
  getChatById,
  getChatCurrentBranchId,
  getChatTreeChildren,
  getFolderById,
  deleteItem,
  getItemById,
  listEmptyChats,
  moveChatTreeItems,
  searchWorkspaceChats,
  updateChatSettings,
  updateItemTitle,
} from "./repository";
import {
  listMarkdownTitleOptions,
  listNoteBacklinks,
  rebuildWorkspaceNoteLinks,
} from "./note-links";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-move-items-"));

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  const db = getAppDatabase();
  db.run(
    sql.raw(`
    create table workspaces (
      id text primary key,
      name text not null,
      color text,
      avatar text,
      avatar_image_id text,
      position integer not null default 0,
      settings text not null default '{}',
      data text not null default '{}',
      metadata text not null default '{}',
      extensions text not null default '{}',
      created_at integer not null,
      updated_at integer not null
    )
  `),
  );
  db.run(
    sql.raw(`
    create table folders (
      id text primary key,
      workspace_id text not null references workspaces(id) on delete cascade,
      parent_id text references folders(id) on delete set null,
      name text not null,
      data text not null default '{}',
      metadata text not null default '{}',
      extensions text not null default '{}',
      created_at integer not null,
      updated_at integer not null
    )
  `),
  );
  db.run(
    sql.raw(`
    create table items (
      id text primary key,
      workspace_id text not null references workspaces(id) on delete cascade,
      folder_id text references folders(id) on delete set null,
      type text not null,
      title text not null,
      data text not null default '{}',
      metadata text not null default '{}',
      extensions text not null default '{}',
      created_at integer not null,
      updated_at integer not null
    )
  `),
  );
  db.run(
    sql.raw(`
    create table note_links (
      workspace_id text not null references workspaces(id) on delete cascade,
      from_item_id text not null references items(id) on delete cascade,
      to_item_id text references items(id) on delete set null,
      target_text text not null,
      alias text not null default '',
      primary key (from_item_id, target_text, alias)
    )
  `),
  );
  db.run(
    sql.raw(`
    create table messages (
      id text primary key,
      item_id text not null references items(id) on delete cascade,
      parent_id text references messages(id) on delete set null,
      role text not null,
      parts text not null default '[]',
      data text not null default '{}',
      metadata text not null default '{}',
      extensions text not null default '{}',
      created_at integer not null,
      updated_at integer not null
    )
  `),
  );
  db.run(
    sql.raw(`
    create table models (
      id text primary key,
      provider_id text not null,
      provider_model_id text not null,
      canonical_model_id text not null,
      display_name text,
      is_enabled integer not null default 1,
      pinned_at integer,
      reasoning_effort text,
      data text not null default '{}',
      metadata text not null default '{}',
      extensions text not null default '{}',
      lifecycle_status text not null default 'active',
      created_at integer not null,
      updated_at integer not null
    )
  `),
  );
});

afterAll(() => {
  closeAppDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
  delete process.env["HANOKI_USER_DATA_DIR"];
});

describe("moveChatTreeItems", () => {
  it("moves mixed items once and preserves selected folder subtrees", () => {
    createWorkspace({ id: "workspace", name: "Workspace" });
    const destination = createFolder({ workspaceId: "workspace", name: "Done", parentId: null });
    const parent = createFolder({ workspaceId: "workspace", name: "Parent", parentId: null });
    const child = createFolder({ workspaceId: "workspace", name: "Child", parentId: parent.id });
    const nestedChat = createChat({
      workspaceId: "workspace",
      title: "Nested",
      folderId: child.id,
    });
    const rootChat = createChat({ workspaceId: "workspace", title: "Root", folderId: null });

    const result = moveChatTreeItems(
      "workspace",
      [
        { kind: "folder", id: parent.id },
        { kind: "folder", id: child.id },
        { kind: "item", id: nestedChat.id },
        { kind: "item", id: rootChat.id },
        { kind: "item", id: rootChat.id },
      ],
      destination.id,
    );

    expect(result.movedItems).toEqual([
      { kind: "folder", id: parent.id },
      { kind: "item", id: rootChat.id },
    ]);
    expect(result.skippedItems.map(({ kind, id }) => ({ kind, id }))).toEqual([
      { kind: "folder", id: child.id },
      { kind: "item", id: nestedChat.id },
    ]);
    expect(getFolderById(parent.id)?.parentId).toBe(destination.id);
    expect(getFolderById(child.id)?.parentId).toBe(parent.id);
    expect(getChatById(nestedChat.id)?.folderId).toBe(child.id);
    expect(getChatById(rootChat.id)?.folderId).toBe(destination.id);
  });
});

describe("createFolder", () => {
  it("creates a folder inside another workspace folder", () => {
    createWorkspace({ id: "folder-workspace", name: "Folders" });
    const parent = createFolder({
      workspaceId: "folder-workspace",
      name: "Archive",
      parentId: null,
    });

    const folder = createFolder({
      workspaceId: "folder-workspace",
      name: "2026",
      parentId: parent.id,
    });

    expect(getFolderById(folder.id)).toEqual(expect.objectContaining({ parentId: parent.id }));
  });
});

describe("createMarkdown", () => {
  it("stores Markdown content in the item data object", () => {
    createWorkspace({ id: "markdown-workspace", name: "Markdown" });

    const item = createMarkdown({
      workspaceId: "markdown-workspace",
      title: "New markdown",
      folderId: null,
    });

    expect(item).toEqual(
      expect.objectContaining({
        type: "markdown",
        title: "New markdown",
        data: { markdown: "" },
      }),
    );
  });

  it("persists queued content after the debounce and during an explicit flush", async () => {
    createWorkspace({ id: "markdown-autosave-workspace", name: "Markdown autosave" });
    const service = createChatTreeService();
    const item = service.createMarkdown({
      workspaceId: "markdown-autosave-workspace",
      title: "Autosave",
      folderId: null,
    });

    service.queueMarkdownContent(item.id, "Debounced content");
    await new Promise((resolve) => setTimeout(resolve, 550));
    expect(service.getItem(item.id)).toEqual(
      expect.objectContaining({ data: { markdown: "Debounced content" } }),
    );

    service.queueMarkdownContent(item.id, "Flushed content");
    service.flushAllMarkdownContent();
    expect(service.getItem(item.id)).toEqual(
      expect.objectContaining({ data: { markdown: "Flushed content" } }),
    );
  });
});

describe("updateChatSettings", () => {
  it.each([0, 1.6, 2])(
    "round-trips temperature %s without losing reasoning settings",
    (temperature) => {
      const workspace = createWorkspace({
        id: `temperature-workspace-${temperature}`,
        name: `Temperature ${temperature}`,
      });
      const chat = createChat({ workspaceId: workspace.id, title: "Temperature", folderId: null });
      updateChatSettings(chat.id, { modelConfig: { reasoningEffort: "high", temperature } });
      expect(getChatById(chat.id)?.data.settings.modelConfig).toEqual({
        temperature,
        reasoningEffort: "high",
      });
      updateChatSettings(chat.id, { modelConfig: { temperature: null } });
      expect(getChatById(chat.id)?.data.settings.modelConfig).toEqual({ reasoningEffort: "high" });
    },
  );

  it("stores a temperature override and removes the empty model config when reset", () => {
    createWorkspace({ id: "settings-workspace", name: "Settings" });
    const chat = createChat({
      workspaceId: "settings-workspace",
      title: "Configured chat",
      folderId: null,
    });

    expect(
      updateChatSettings(chat.id, {
        modelId: "selected-model",
        systemPrompt: "Be concise.",
        modelConfig: { temperature: 0.4 },
      }).data.settings,
    ).toEqual({
      modelId: "selected-model",
      systemPrompt: "Be concise.",
      modelConfig: { temperature: 0.4 },
    });

    expect(
      updateChatSettings(chat.id, { modelConfig: { temperature: null } }).data.settings,
    ).toEqual({
      modelId: "selected-model",
      systemPrompt: "Be concise.",
    });

    expect(getChatById(chat.id)?.data.settings.modelId).toBe("selected-model");
  });

  it("stores approval choices and clears them back to the defaults", () => {
    createWorkspace({ id: "approval-workspace", name: "Approvals" });
    const chat = createChat({ workspaceId: "approval-workspace", title: "Chat", folderId: null });

    expect(
      updateChatSettings(chat.id, {
        toolApprovalMode: "allow-all",
        allowedTools: ["hanokiDeleteItems", "hanokiRenameItem", "hanokiRenameItem"],
      }).data.settings,
    ).toEqual({
      toolApprovalMode: "allow-all",
      allowedTools: ["hanokiRenameItem", "hanokiDeleteItems"],
    });

    expect(
      updateChatSettings(chat.id, { toolApprovalMode: "ask", allowedTools: [] }).data.settings,
    ).toEqual({});
  });

  it("keeps a chat's files switch, and leaves it unset until chosen", () => {
    createWorkspace({ id: "files-switch-workspace", name: "Files" });
    const chat = createChat({
      workspaceId: "files-switch-workspace",
      title: "Files",
      folderId: null,
    });
    expect(getChatById(chat.id)?.data.settings).not.toHaveProperty("filesEnabled");
    updateChatSettings(chat.id, { filesEnabled: false });
    expect(getChatById(chat.id)?.data.settings.filesEnabled).toBe(false);
  });

  it("reads the legacy terminal flag as terminal allowances and drops it on write", () => {
    createWorkspace({ id: "legacy-approval-workspace", name: "Legacy" });
    const chat = createChat({
      workspaceId: "legacy-approval-workspace",
      title: "Legacy",
      folderId: null,
    });
    // Written raw: the flag is no longer part of the ChatSettings type.
    getAppDatabase().run(
      sql`update items set data = ${JSON.stringify({ settings: { terminalAutoApprove: true } })} where id = ${chat.id}`,
    );

    expect(getChatById(chat.id)?.data.settings).toEqual({
      allowedTools: ["terminalRun", "terminalReadFile", "terminalWriteFile"],
    });
    const stored = updateChatSettings(chat.id, { webEnabled: true }).data.settings;
    expect(stored).not.toHaveProperty("terminalAutoApprove");
    expect(stored.allowedTools).toEqual(["terminalRun", "terminalReadFile", "terminalWriteFile"]);
  });
});

describe("Hanoki tool nullable inputs", () => {
  it("treats empty IDs and cursors as null and allows omitted pagination", async () => {
    createWorkspace({ id: "tool-input-workspace", name: "Tool inputs" });
    const parent = createFolder({
      workspaceId: "tool-input-workspace",
      name: "Parent",
      parentId: null,
    });
    const chat = createChat({
      workspaceId: "tool-input-workspace",
      title: "Chat",
      folderId: parent.id,
    });
    upsertMessage({
      id: "tool-input-message",
      chatId: chat.id,
      parentId: null,
      role: "user",
      parts: [{ type: "text", text: "Search me" }],
      metadata: { parentId: null },
    });
    const tools = createHanokiTools({ workspaceId: "tool-input-workspace", chatId: chat.id });
    const options = { toolCallId: "test", messages: [], context: undefined as never };

    await tools.hanokiBrowseItems.execute!({ parentFolderId: "", kind: "all", limit: 10 }, options);
    await tools.hanokiSearchChats.execute!({ query: "Search me", limit: 10, cursor: "" }, options);
    await tools.hanokiGetChatContent.execute!({ chatId: chat.id, limit: 10 }, options);
    await tools.hanokiGetChatContent.execute!(
      { chatId: chat.id, limit: 10, beforeMessageId: "" },
      options,
    );
    await tools.hanokiCreateFolder.execute!(
      { name: "Created at root", parentFolderId: "" },
      options,
    );
    await tools.hanokiCreateChat.execute!({ title: "Created chat at root", folderId: "" }, options);
    await tools.hanokiCreateMarkdown.execute!(
      { title: "Created note at root", folderId: "", body: "" },
      options,
    );
    await tools.hanokiMoveItems.execute!(
      { items: [{ kind: "chat", id: chat.id }], destinationFolderId: "" },
      options,
    );

    expect(getChatById(chat.id)?.folderId).toBeNull();
    expect(
      getChatTreeChildren("tool-input-workspace", null).folders.some(
        (folder) => folder.name === "Created at root",
      ),
    ).toBe(true);
    expect(
      getChatTreeChildren("tool-input-workspace", null).items.some(
        (item) => item.type === "chat" && item.title === "Created chat at root",
      ),
    ).toBe(true);
    expect(
      getChatTreeChildren("tool-input-workspace", null).items.some(
        (item) => item.type === "markdown" && item.title === "Created note at root",
      ),
    ).toBe(true);
  });
});

const toolExecuteOptions = {
  toolCallId: "test",
  messages: [],
  // SAFETY: Tool execute() types context as never; tests do not use it.
  context: undefined as never,
};

function insertModel(id: string, isEnabled: boolean, lifecycleStatus: string) {
  getAppDatabase().run(
    sql`insert into models (
      id, provider_id, provider_model_id, canonical_model_id, display_name,
      is_enabled, lifecycle_status, created_at, updated_at
    ) values (
      ${id}, 'provider', ${id}, ${id}, ${id},
      ${isEnabled ? 1 : 0}, ${lifecycleStatus}, ${Date.now()}, ${Date.now()}
    )`,
  );
}

function unwrapToolResult<T>(value: T): Exclude<T, AsyncIterable<unknown>> {
  if (typeof value === "object" && value !== null && Symbol.asyncIterator in value) {
    throw new Error("Expected a Hanoki tool result object.");
  }
  // SAFETY: Hanoki tools execute as one-shot objects; they never stream.
  return value as Exclude<T, AsyncIterable<unknown>>;
}

describe("Hanoki create and browse kinds", () => {
  it("registers the slice-1 tools on the agent tool map", () => {
    expect(
      Object.keys(createHanokiTools({ workspaceId: "unused-workspace", chatId: "unused-chat" })),
    ).toEqual([...HANOKI_TOOL_NAMES]);
  });

  it("returns the workspace root when the hosting chat is at root", async () => {
    createWorkspace({ id: "current-folder-root", name: "Root" });
    const chat = createChat({
      workspaceId: "current-folder-root",
      title: "Host",
      folderId: null,
    });
    const tools = createHanokiTools({ workspaceId: "current-folder-root", chatId: chat.id });

    expect(
      unwrapToolResult(await tools.hanokiGetCurrentFolder.execute!({}, toolExecuteOptions)),
    ).toEqual({
      workspaceId: "current-folder-root",
      chatId: chat.id,
      folderId: null,
      path: [],
      pathString: "",
    });
  });

  it("returns the nested folder path of the hosting chat", async () => {
    createWorkspace({ id: "current-folder-nested", name: "Nested" });
    const notes = createFolder({
      workspaceId: "current-folder-nested",
      name: "Notes",
      parentId: null,
    });
    const planning = createFolder({
      workspaceId: "current-folder-nested",
      name: "Planning",
      parentId: notes.id,
    });
    const chat = createChat({
      workspaceId: "current-folder-nested",
      title: "Host",
      folderId: planning.id,
    });
    const tools = createHanokiTools({ workspaceId: "current-folder-nested", chatId: chat.id });

    expect(
      unwrapToolResult(await tools.hanokiGetCurrentFolder.execute!({}, toolExecuteOptions)),
    ).toEqual({
      workspaceId: "current-folder-nested",
      chatId: chat.id,
      folderId: planning.id,
      path: [
        { id: notes.id, name: "Notes" },
        { id: planning.id, name: "Planning" },
      ],
      pathString: "Notes/Planning",
    });
  });

  it("fails when the calling chat is missing or in another workspace", async () => {
    createWorkspace({ id: "location-a", name: "A" });
    createWorkspace({ id: "location-b", name: "B" });
    const chatB = createChat({
      workspaceId: "location-b",
      title: "B",
      folderId: null,
    });
    const missing = createHanokiTools({ workspaceId: "location-a", chatId: "no-such-chat" });
    const wrongWorkspace = createHanokiTools({ workspaceId: "location-a", chatId: chatB.id });

    await expect(async () => {
      await missing.hanokiGetCurrentFolder.execute!({}, toolExecuteOptions);
    }).rejects.toThrow('Chat "no-such-chat" does not exist in this workspace.');
    await expect(async () => {
      await wrongWorkspace.hanokiGetCurrentFolder.execute!({}, toolExecuteOptions);
    }).rejects.toThrow(`Chat "${chatB.id}" does not exist in this workspace.`);
  });

  it("caps this chat's folder breadcrumb at 32 folders", async () => {
    createWorkspace({ id: "deep-folder-workspace", name: "Deep" });
    let parentId: string | null = null;
    let deepestId = "";
    for (let index = 0; index < 33; index += 1) {
      const folder = createFolder({
        workspaceId: "deep-folder-workspace",
        name: `L${index}`,
        parentId,
      });
      parentId = folder.id;
      deepestId = folder.id;
    }
    const chat = createChat({
      workspaceId: "deep-folder-workspace",
      title: "Host",
      folderId: deepestId,
    });
    const tools = createHanokiTools({ workspaceId: "deep-folder-workspace", chatId: chat.id });
    const location = unwrapToolResult(
      await tools.hanokiGetCurrentFolder.execute!({}, toolExecuteOptions),
    );

    expect(location.folderId).toBe(deepestId);
    expect(location.path).toHaveLength(32);
    expect(location.path[0]).toEqual(expect.objectContaining({ name: "L1" }));
    expect(location.path[31]).toEqual(expect.objectContaining({ name: "L32" }));
  });

  it("returns the folder location of an explicit chat, note, or terminal", async () => {
    createWorkspace({ id: "item-location-workspace", name: "Item location" });
    const notes = createFolder({
      workspaceId: "item-location-workspace",
      name: "Notes",
      parentId: null,
    });
    const host = createChat({
      workspaceId: "item-location-workspace",
      title: "Host",
      folderId: null,
    });
    const chat = createChat({
      workspaceId: "item-location-workspace",
      title: "Nested chat",
      folderId: notes.id,
    });
    const note = createMarkdown({
      workspaceId: "item-location-workspace",
      title: "Note",
      folderId: notes.id,
    });
    const terminal = createTerminal({
      workspaceId: "item-location-workspace",
      title: "Term",
      folderId: null,
      data: {
        workingDirectory: "/tmp",
        shell: "/bin/sh",
        columns: 80,
        rows: 24,
        scrollback: "",
        scrollbackVersion: 0,
      },
    });
    const tools = createHanokiTools({ workspaceId: "item-location-workspace", chatId: host.id });
    const notesPath = [{ id: notes.id, name: "Notes" }];

    expect(
      unwrapToolResult(
        await tools.hanokiGetItemLocation.execute!({ itemId: chat.id }, toolExecuteOptions),
      ),
    ).toEqual({
      workspaceId: "item-location-workspace",
      itemId: chat.id,
      kind: "chat",
      folderId: notes.id,
      path: notesPath,
      pathString: "Notes",
    });
    expect(
      unwrapToolResult(
        await tools.hanokiGetItemLocation.execute!({ itemId: note.id }, toolExecuteOptions),
      ),
    ).toEqual({
      workspaceId: "item-location-workspace",
      itemId: note.id,
      kind: "markdown",
      folderId: notes.id,
      path: notesPath,
      pathString: "Notes",
    });
    expect(
      unwrapToolResult(
        await tools.hanokiGetItemLocation.execute!({ itemId: terminal.id }, toolExecuteOptions),
      ),
    ).toEqual({
      workspaceId: "item-location-workspace",
      itemId: terminal.id,
      kind: "terminal",
      folderId: null,
      path: [],
      pathString: "",
    });
  });

  it("creates chats and markdown notes, including an optional note body", async () => {
    createWorkspace({ id: "create-tools-workspace", name: "Create tools" });
    const folder = createFolder({
      workspaceId: "create-tools-workspace",
      name: "Notes",
      parentId: null,
    });
    const onTreeChanged = vi.fn();
    const tools = createHanokiTools({
      workspaceId: "create-tools-workspace",
      chatId: "unused-chat",
      onTreeChanged,
    });

    const chat = unwrapToolResult(
      await tools.hanokiCreateChat.execute!(
        { title: "  Planning  ", folderId: folder.id },
        toolExecuteOptions,
      ),
    );
    const emptyNote = unwrapToolResult(
      await tools.hanokiCreateMarkdown.execute!(
        { title: "Empty", folderId: null },
        toolExecuteOptions,
      ),
    );
    const filledNote = unwrapToolResult(
      await tools.hanokiCreateMarkdown.execute!(
        { title: "Filled", folderId: folder.id, body: "# Hello" },
        toolExecuteOptions,
      ),
    );

    expect(chat).toEqual(
      expect.objectContaining({
        kind: "chat",
        name: "Planning",
        parentFolderId: folder.id,
        path: "Notes/Planning",
      }),
    );
    expect(getChatById(chat.id)?.title).toBe("Planning");
    expect(getItemById(emptyNote.id)).toEqual(
      expect.objectContaining({ type: "markdown", folderId: null, data: { markdown: "" } }),
    );
    expect(getItemById(filledNote.id)).toEqual(
      expect.objectContaining({
        type: "markdown",
        folderId: folder.id,
        data: { markdown: "# Hello" },
      }),
    );
    expect(onTreeChanged).toHaveBeenCalledTimes(3);
  });

  it("appends a draft user message to an explicit chat and does not start a reply", async () => {
    createWorkspace({ id: "send-draft-workspace", name: "Send draft" });
    const chat = createChat({
      workspaceId: "send-draft-workspace",
      title: "Target",
      folderId: null,
    });
    upsertMessage({
      id: "send-draft-existing",
      chatId: chat.id,
      parentId: null,
      role: "user",
      parts: [{ type: "text", text: "Already here" }],
      metadata: { parentId: null },
    });
    const note = createMarkdown({
      workspaceId: "send-draft-workspace",
      title: "Not a chat",
      folderId: null,
    });
    const onTreeChanged = vi.fn();
    const onMessagesChanged = vi.fn();
    const onGenerationRequested = vi.fn();
    const tools = createHanokiTools({
      workspaceId: "send-draft-workspace",
      chatId: "host-chat",
      onTreeChanged,
      onMessagesChanged,
      onGenerationRequested,
    });

    await expect(async () => {
      await tools.hanokiSendMessage.execute!({ chatId: "", text: "Nope" }, toolExecuteOptions);
    }).rejects.toThrow("Chat ID is required.");
    await expect(async () => {
      await tools.hanokiSendMessage.execute!({ chatId: note.id, text: "Nope" }, toolExecuteOptions);
    }).rejects.toThrow(`Chat "${note.id}" does not exist in this workspace.`);

    const result = unwrapToolResult(
      await tools.hanokiSendMessage.execute!(
        { chatId: chat.id, text: "  Draft hello  " },
        toolExecuteOptions,
      ),
    );

    expect(result).toEqual({
      chatId: chat.id,
      title: "Target",
      messageId: expect.any(String),
      role: "user",
      content: "Draft hello",
      startedGeneration: false,
      modelId: null,
    });
    expect(onGenerationRequested).not.toHaveBeenCalled();
    expect(hanokiSendKickNeedsApproval("host-chat", { chatId: chat.id })).toBe(false);
    expect(onTreeChanged).not.toHaveBeenCalled();
    expect(onMessagesChanged).toHaveBeenCalledTimes(1);
    expect(onMessagesChanged).toHaveBeenCalledWith(chat.id);
    const branch = listMessagesByChatId(chat.id, getChatCurrentBranchId(chat.id));
    expect(branch.map((message) => message.role)).toEqual(["user", "user"]);
    expect(branch.at(-1)).toEqual(
      expect.objectContaining({
        id: result.messageId,
        role: "user",
        parentId: "send-draft-existing",
      }),
    );
    expect(listAllMessagesByChatId(chat.id).some((message) => message.role === "assistant")).toBe(
      false,
    );
  });

  it("starts one cross-chat reply with an enabled model and rejects self, busy, and missing models", async () => {
    createWorkspace({ id: "send-kick-workspace", name: "Send kick" });
    insertModel("kick-active", true, "active");
    insertModel("kick-disabled", false, "active");
    insertModel("kick-removed", true, "removed");
    const host = createChat({
      workspaceId: "send-kick-workspace",
      title: "Host",
      folderId: null,
    });
    const target = createChat({
      workspaceId: "send-kick-workspace",
      title: "Other",
      folderId: null,
    });
    updateChatSettings(target.id, { modelId: "kick-active" });
    const onGenerationRequested = vi.fn();
    const tools = createHanokiTools({
      workspaceId: "send-kick-workspace",
      chatId: host.id,
      onGenerationRequested,
    });

    await expect(async () => {
      await tools.hanokiSendMessage.execute!(
        { chatId: host.id, text: "Self", kick: true },
        toolExecuteOptions,
      );
    }).rejects.toThrow("Cannot start a reply in the chat that is running this turn.");

    const noModel = createChat({
      workspaceId: "send-kick-workspace",
      title: "No model",
      folderId: null,
    });
    await expect(async () => {
      await tools.hanokiSendMessage.execute!(
        { chatId: noModel.id, text: "Go", kick: true, modelId: "kick-disabled" },
        toolExecuteOptions,
      );
    }).rejects.toThrow("No enabled model is available to start a reply in this chat.");
    expect(listAllMessagesByChatId(noModel.id)).toEqual([]);

    beginChatGeneration(target.id);
    await expect(async () => {
      await tools.hanokiSendMessage.execute!(
        { chatId: target.id, text: "Busy", kick: true },
        toolExecuteOptions,
      );
    }).rejects.toThrow(`Chat "${target.id}" is already generating a reply.`);
    endChatGeneration(target.id);
    expect(listAllMessagesByChatId(target.id)).toEqual([]);

    const result = unwrapToolResult(
      await tools.hanokiSendMessage.execute!(
        { chatId: target.id, text: "Please reply", kick: true, modelId: "kick-removed" },
        toolExecuteOptions,
      ),
    );
    expect(result).toEqual(
      expect.objectContaining({
        chatId: target.id,
        startedGeneration: true,
        modelId: "kick-active",
        role: "user",
      }),
    );
    expect(hanokiSendKickNeedsApproval(host.id, { chatId: host.id, kick: true })).toBe(false);
    expect(hanokiSendKickNeedsApproval(host.id, { chatId: target.id, kick: false })).toBe(false);
    beginChatGeneration(target.id);
    expect(hanokiSendKickNeedsApproval(host.id, { chatId: target.id, kick: true })).toBe(false);
    endChatGeneration(target.id);
    expect(hanokiSendKickNeedsApproval(host.id, { chatId: target.id, kick: true })).toBe(true);
    expect(onGenerationRequested).toHaveBeenCalledTimes(1);
    expect(onGenerationRequested).toHaveBeenCalledWith(target.id, "kick-active");
    expect(listAllMessagesByChatId(target.id).map((message) => message.role)).toEqual(["user"]);

    const listed = unwrapToolResult(await tools.hanokiListModels.execute!({}, toolExecuteOptions));
    expect(listed.models.map((model) => model.id)).toEqual(["kick-active"]);
  });

  it("rejects an oversized markdown body without creating a note", async () => {
    createWorkspace({ id: "oversized-markdown-workspace", name: "Oversized" });
    const onTreeChanged = vi.fn();
    const tools = createHanokiTools({
      workspaceId: "oversized-markdown-workspace",
      chatId: "unused-chat",
      onTreeChanged,
    });

    await expect(async () => {
      await tools.hanokiCreateMarkdown.execute!(
        {
          title: "Too big",
          folderId: null,
          body: "x".repeat(MAX_MARKDOWN_LENGTH + 1),
        },
        toolExecuteOptions,
      );
    }).rejects.toThrow("Markdown content must be a string no larger than 5 MiB.");

    expect(getChatTreeChildren("oversized-markdown-workspace", null).items).toEqual([]);
    expect(onTreeChanged).not.toHaveBeenCalled();
  });

  it("rejects a move when the claimed kind does not match the item", async () => {
    createWorkspace({ id: "move-kind-workspace", name: "Move kind" });
    const destination = createFolder({
      workspaceId: "move-kind-workspace",
      name: "Archive",
      parentId: null,
    });
    const chat = createChat({
      workspaceId: "move-kind-workspace",
      title: "Chat",
      folderId: null,
    });
    const tools = createHanokiTools({ workspaceId: "move-kind-workspace", chatId: chat.id });

    await expect(async () => {
      await tools.hanokiMoveItems.execute!(
        {
          items: [{ kind: "markdown", id: chat.id }],
          destinationFolderId: destination.id,
        },
        toolExecuteOptions,
      );
    }).rejects.toThrow(`Item "${chat.id}" is not a markdown.`);

    expect(getChatById(chat.id)?.folderId).toBeNull();
  });

  it("browses, renames, and moves markdown and terminal items with chats", async () => {
    createWorkspace({ id: "browse-kinds-workspace", name: "Browse kinds" });
    createFolder({
      workspaceId: "browse-kinds-workspace",
      name: "Inbox",
      parentId: null,
    });
    const destination = createFolder({
      workspaceId: "browse-kinds-workspace",
      name: "Archive",
      parentId: null,
    });
    const chat = createChat({
      workspaceId: "browse-kinds-workspace",
      title: "Chat",
      folderId: null,
    });
    const note = createMarkdown({
      workspaceId: "browse-kinds-workspace",
      title: "Note",
      folderId: null,
    });
    const terminal = createTerminal({
      workspaceId: "browse-kinds-workspace",
      title: "Shell",
      folderId: null,
      data: {
        workingDirectory: "/tmp",
        shell: "/bin/sh",
        columns: 80,
        rows: 24,
        scrollback: "",
        scrollbackVersion: 0,
      },
    });
    const tools = createHanokiTools({
      workspaceId: "browse-kinds-workspace",
      chatId: "unused-chat",
    });

    const allRoot = unwrapToolResult(
      await tools.hanokiBrowseItems.execute!(
        { parentFolderId: null, kind: "all", limit: 20 },
        toolExecuteOptions,
      ),
    );
    expect(allRoot.items.map((item) => ({ kind: item.kind, name: item.name }))).toEqual(
      expect.arrayContaining([
        { kind: "folder", name: "Inbox" },
        { kind: "folder", name: "Archive" },
        { kind: "chat", name: "Chat" },
        { kind: "markdown", name: "Note" },
        { kind: "terminal", name: "Shell" },
      ]),
    );

    const notesOnly = unwrapToolResult(
      await tools.hanokiBrowseItems.execute!(
        { parentFolderId: null, kind: "markdown", limit: 20 },
        toolExecuteOptions,
      ),
    );
    expect(notesOnly.items).toEqual([expect.objectContaining({ kind: "markdown", id: note.id })]);

    const terminalsOnly = unwrapToolResult(
      await tools.hanokiBrowseItems.execute!(
        { parentFolderId: null, kind: "terminal", limit: 20 },
        toolExecuteOptions,
      ),
    );
    expect(terminalsOnly.items).toEqual([
      expect.objectContaining({ kind: "terminal", id: terminal.id }),
    ]);

    const renamedNote = unwrapToolResult(
      await tools.hanokiRenameItem.execute!(
        { kind: "markdown", id: note.id, newName: "Renamed note" },
        toolExecuteOptions,
      ),
    );
    expect(renamedNote.after).toEqual(
      expect.objectContaining({ kind: "markdown", id: note.id, name: "Renamed note" }),
    );

    const renamedTerminal = unwrapToolResult(
      await tools.hanokiRenameItem.execute!(
        { kind: "terminal", id: terminal.id, newName: "Renamed shell" },
        toolExecuteOptions,
      ),
    );
    expect(renamedTerminal.after).toEqual(
      expect.objectContaining({ kind: "terminal", id: terminal.id, name: "Renamed shell" }),
    );

    const moved = unwrapToolResult(
      await tools.hanokiMoveItems.execute!(
        {
          items: [
            { kind: "chat", id: chat.id },
            { kind: "markdown", id: note.id },
            { kind: "terminal", id: terminal.id },
          ],
          destinationFolderId: destination.id,
        },
        toolExecuteOptions,
      ),
    );
    expect(moved.moved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "chat", id: chat.id, parentFolderId: destination.id }),
        expect.objectContaining({ kind: "markdown", id: note.id, parentFolderId: destination.id }),
        expect.objectContaining({
          kind: "terminal",
          id: terminal.id,
          parentFolderId: destination.id,
        }),
      ]),
    );

    const archived = unwrapToolResult(
      await tools.hanokiBrowseItems.execute!(
        { parentFolderId: destination.id, kind: "all", limit: 20 },
        toolExecuteOptions,
      ),
    );
    expect(archived.items.map((item) => item.kind).sort()).toEqual([
      "chat",
      "markdown",
      "terminal",
    ]);
    expect(getItemById(note.id)?.folderId).toBe(destination.id);
    expect(getItemById(terminal.id)?.folderId).toBe(destination.id);
  });
});

describe("searchWorkspaceChats", () => {
  it("finds chat message content in SQLite", () => {
    createWorkspace({ id: "search-workspace", name: "Search" });
    const chat = createChat({
      workspaceId: "search-workspace",
      title: "Unrelated title",
      folderId: null,
    });
    upsertMessage({
      id: "search-message",
      chatId: chat.id,
      parentId: null,
      role: "user",
      parts: [{ type: "text", text: "A uniquely searchable phrase" }],
      metadata: { parentId: null },
    });

    expect(searchWorkspaceChats("search-workspace", "searchable phrase", 10, 0)).toEqual([
      expect.objectContaining({ id: chat.id }),
    ]);
  });
});

describe("Hanoki context reads", () => {
  it("flushes a note before reading and truncates past the ceiling", async () => {
    createWorkspace({ id: "read-note-workspace", name: "Notes" });
    const host = createChat({
      workspaceId: "read-note-workspace",
      title: "Host",
      folderId: null,
    });
    const note = createMarkdown({
      workspaceId: "read-note-workspace",
      title: "Plan",
      folderId: null,
    });
    updateMarkdownContent(note.id, "stale");
    const chat = createChat({
      workspaceId: "read-note-workspace",
      title: "Other",
      folderId: null,
    });
    let flushedOnce = false;
    const tools = createHanokiTools({
      workspaceId: "read-note-workspace",
      chatId: host.id,
      flushMarkdownContent: (id) => {
        if (!flushedOnce) {
          flushedOnce = true;
          updateMarkdownContent(id, "fresh from editor");
        }
        const saved = getItemById(id);
        if (!saved || saved.type !== "markdown") throw new Error("missing note");
        return saved;
      },
    });

    const read = unwrapToolResult(
      await tools.hanokiReadNote.execute!({ noteId: note.id }, toolExecuteOptions),
    );
    expect(read).toEqual({
      kind: "note",
      itemId: note.id,
      title: "Plan",
      content: "fresh from editor",
      truncated: false,
    });
    expect(getItemById(note.id)?.data).toEqual({ markdown: "fresh from editor" });

    const long = "x".repeat(HANOKI_READ_CHAR_CEILING + 20);
    updateMarkdownContent(note.id, long);
    const truncated = unwrapToolResult(
      await tools.hanokiReadNote.execute!({ noteId: note.id }, toolExecuteOptions),
    );
    expect(truncated.truncated).toBe(true);
    expect(truncated.content.startsWith("x".repeat(HANOKI_READ_CHAR_CEILING))).toBe(true);
    expect(truncated.content).toContain(
      `[truncated: this read stopped at ${HANOKI_READ_CHAR_CEILING} characters]`,
    );

    await expect(async () => {
      await tools.hanokiReadNote.execute!({ noteId: chat.id }, toolExecuteOptions);
    }).rejects.toThrow(/not a note/);
    await expect(async () => {
      await tools.hanokiReadNote.execute!({ noteId: "missing-note" }, toolExecuteOptions);
    }).rejects.toThrow(/does not exist/);
  });

  it("pages chats with a character ceiling and refuses the hosting chat", async () => {
    createWorkspace({ id: "read-chat-workspace", name: "Chats" });
    const host = createChat({
      workspaceId: "read-chat-workspace",
      title: "Host",
      folderId: null,
    });
    const other = createChat({
      workspaceId: "read-chat-workspace",
      title: "Source",
      folderId: null,
    });
    upsertMessage({
      id: "read-chat-old",
      chatId: other.id,
      parentId: null,
      role: "user",
      parts: [{ type: "text", text: "older page" }],
      metadata: { parentId: null },
    });
    upsertMessage({
      id: "read-chat-new",
      chatId: other.id,
      parentId: "read-chat-old",
      role: "assistant",
      parts: [{ type: "text", text: "y".repeat(HANOKI_READ_CHAR_CEILING + 5) }],
      metadata: { parentId: "read-chat-old" },
    });
    const tools = createHanokiTools({ workspaceId: "read-chat-workspace", chatId: host.id });

    await expect(async () => {
      await tools.hanokiReadChat.execute!({ chatId: host.id, limit: 10 }, toolExecuteOptions);
    }).rejects.toThrow(/hosting this turn/);

    const latest = unwrapToolResult(
      await tools.hanokiReadChat.execute!({ chatId: other.id, limit: 100 }, toolExecuteOptions),
    );
    expect(latest.truncated).toBe(true);
    expect(latest.messages).toHaveLength(1);
    expect(latest.messages[0]?.id).toBe("read-chat-new");
    expect(latest.messages[0]?.content).toContain("[truncated:");
    expect(latest.nextBeforeMessageId).toBe("read-chat-new");

    const older = unwrapToolResult(
      await tools.hanokiReadChat.execute!(
        { chatId: other.id, limit: 100, beforeMessageId: latest.nextBeforeMessageId },
        toolExecuteOptions,
      ),
    );
    expect(older.truncated).toBe(false);
    expect(older.messages.map((message) => message.content)).toEqual(["older page"]);
    expect(older.nextBeforeMessageId).toBeNull();

    const hostRead = unwrapToolResult(
      await tools.hanokiGetChatContent.execute!({ chatId: host.id, limit: 10 }, toolExecuteOptions),
    );
    expect(hostRead.messages).toEqual([]);

    expect(
      resolveAttachedItemPointers("read-chat-workspace", [
        { kind: "note", itemId: "missing" },
        { kind: "chat", itemId: other.id },
      ]),
    ).toEqual([
      { kind: "note", itemId: "missing", title: null },
      { kind: "chat", itemId: other.id, title: "Source" },
    ]);
  });
});

describe("Hanoki getItem, edit, delete, terminals, and tool search", () => {
  function fakeTerminals(): HanokiTerminalPort & { disposed: string[]; created: string[] } {
    const disposed: string[] = [];
    const created: string[] = [];
    return {
      disposed,
      created,
      create(input) {
        const row = createTerminal({
          workspaceId: input.workspaceId,
          title: input.title,
          folderId: input.folderId,
          data: {
            workingDirectory: "/tmp",
            shell: "/bin/sh",
            columns: 80,
            rows: 24,
            scrollback: "",
            scrollbackVersion: 2,
          },
        });
        created.push(row.id);
        return row;
      },
      async getOutput(id) {
        return { status: "running", exitCode: null, output: `output-of-${id}`, truncated: false };
      },
      async runCommand(id, command) {
        return {
          status: "running",
          exitCode: null,
          output: `ran:${command}`,
          truncated: false,
          timedOut: false,
          commandExitCode: 0,
        };
      },
      async writeInput(id) {
        return { status: "running", exitCode: null, output: `output-of-${id}`, truncated: false };
      },
      async interrupt(id) {
        return { status: "running", exitCode: null, output: `output-of-${id}`, truncated: false };
      },
      async disposeItem(id) {
        disposed.push(id);
      },
    };
  }

  it("returns kind-specific detail from hanokiGetItem", async () => {
    createWorkspace({ id: "get-item-workspace", name: "GetItem" });
    const host = createChat({ workspaceId: "get-item-workspace", title: "Host", folderId: null });
    const note = createMarkdown({
      workspaceId: "get-item-workspace",
      title: "Spec",
      folderId: null,
    });
    updateMarkdownContent(note.id, "# Hello");
    const folder = createFolder({
      workspaceId: "get-item-workspace",
      name: "Docs",
      parentId: null,
    });
    const tools = createHanokiTools({ workspaceId: "get-item-workspace", chatId: host.id });

    const noteDetail = unwrapToolResult(
      await tools.hanokiGetItem.execute!({ id: note.id }, toolExecuteOptions),
    );
    expect(noteDetail).toMatchObject({
      kind: "markdown",
      title: "Spec",
      content: "# Hello",
      contentLength: 7,
    });
    const folderDetail = unwrapToolResult(
      await tools.hanokiGetItem.execute!({ id: folder.id }, toolExecuteOptions),
    );
    expect(folderDetail).toMatchObject({ kind: "folder", name: "Docs" });
    await expect(async () => {
      await tools.hanokiGetItem.execute!({ id: "missing" }, toolExecuteOptions);
    }).rejects.toThrow(/does not exist/);
  });

  it("edits notes with replace and append", async () => {
    createWorkspace({ id: "edit-note-workspace", name: "Edit" });
    const host = createChat({ workspaceId: "edit-note-workspace", title: "Host", folderId: null });
    const note = createMarkdown({
      workspaceId: "edit-note-workspace",
      title: "Draft",
      folderId: null,
    });
    updateMarkdownContent(note.id, "old");
    const onTreeChanged = vi.fn();
    const tools = createHanokiTools({
      workspaceId: "edit-note-workspace",
      chatId: host.id,
      onTreeChanged,
      flushMarkdownEditors: async () => undefined,
    });
    const replaced = unwrapToolResult(
      await tools.hanokiEditNote.execute!(
        { noteId: note.id, content: "new body" },
        toolExecuteOptions,
      ),
    );
    expect(replaced).toMatchObject({ beforeLength: 3, afterLength: 8 });
    expect(markdownOf(note.id)).toBe("new body");
    await tools.hanokiEditNote.execute!(
      { noteId: note.id, content: " +more", mode: "append" },
      toolExecuteOptions,
    );
    expect(markdownOf(note.id)).toBe("new body +more");
    expect(onTreeChanged).toHaveBeenCalledTimes(2);
    expect(isApprovalToolName("hanokiEditNote")).toBe(true);
  });

  it("deletes items recursively, disposes terminals, and refuses the host chat", async () => {
    createWorkspace({ id: "delete-workspace", name: "Delete" });
    const host = createChat({ workspaceId: "delete-workspace", title: "Host", folderId: null });
    const folder = createFolder({ workspaceId: "delete-workspace", name: "Trash", parentId: null });
    const note = createMarkdown({
      workspaceId: "delete-workspace",
      title: "Bye",
      folderId: folder.id,
    });
    const terminals = fakeTerminals();
    const tools = createHanokiTools({
      workspaceId: "delete-workspace",
      chatId: host.id,
      terminals,
      flushMarkdownEditors: async () => undefined,
    });
    const created = unwrapToolResult(
      await tools.hanokiCreateTerminal.execute!(
        { title: "Shell", folderId: null },
        toolExecuteOptions,
      ),
    );
    const run = unwrapToolResult(
      await tools.hanokiTerminalRun.execute!(
        { terminalId: created.id, command: "echo hi" },
        toolExecuteOptions,
      ),
    );
    expect(run.output).toBe("ran:echo hi");
    const fetched = unwrapToolResult(
      await tools.hanokiTerminalGet.execute!({ terminalId: created.id }, toolExecuteOptions),
    );
    expect(fetched.output).toContain("output-of-");

    await expect(async () => {
      await tools.hanokiDeleteItems.execute!(
        { items: [{ kind: "chat", id: host.id }] },
        toolExecuteOptions,
      );
    }).rejects.toThrow(/hosting this turn/);

    const deleted = unwrapToolResult(
      await tools.hanokiDeleteItems.execute!(
        {
          items: [
            { kind: "folder", id: folder.id },
            { kind: "terminal", id: created.id },
          ],
        },
        toolExecuteOptions,
      ),
    );
    expect(deleted.deletedItemIds).toContain(note.id);
    expect(getItemById(note.id)).toBeNull();
    expect(getItemById(created.id)).toBeNull();
    expect(terminals.disposed).toContain(created.id);
    expect(isApprovalToolName("hanokiDeleteItems")).toBe(true);
  });

  it("activates a deferred tool on the next step after hanokiFindTools", async () => {
    createWorkspace({ id: "tool-search-agent-workspace", name: "SearchAgent" });
    const host = createChat({
      workspaceId: "tool-search-agent-workspace",
      title: "Host",
      folderId: null,
    });
    const note = createMarkdown({
      workspaceId: "tool-search-agent-workspace",
      title: "Doomed",
      folderId: null,
    });
    const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
    let call = 0;
    const doGenerate = (async () => {
      call += 1;
      if (call === 1) {
        return {
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage,
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "hanokiFindTools",
              input: JSON.stringify({ query: "delete a note" }),
            },
          ],
          warnings: [],
        };
      }
      if (call === 2) {
        return {
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage,
          content: [
            {
              type: "tool-call",
              toolCallId: "call-2",
              toolName: "hanokiDeleteItems",
              input: JSON.stringify({ items: [{ kind: "markdown", id: note.id }] }),
            },
          ],
          warnings: [],
        };
      }
      return {
        finishReason: { unified: "stop", raw: "stop" },
        usage,
        content: [{ type: "text", text: "done" }],
        warnings: [],
      };
      // SAFETY: Mock model result literals are validated by the agent at runtime.
    }) as never;
    const agent = new ToolLoopAgent({
      model: new MockLanguageModelV3({ doGenerate }),
      tools: createHanokiTools({ workspaceId: "tool-search-agent-workspace", chatId: host.id }),
      activeTools: [...HANOKI_CORE_TOOL_NAMES] as never,
      prepareStep: ({ steps }) => ({
        activeTools: [
          ...HANOKI_CORE_TOOL_NAMES,
          ...collectDiscoveredHanokiTools(steps as readonly unknown[]),
        ] as never,
      }),
      stopWhen: isStepCount(5),
    });
    await agent.generate({ messages: [{ role: "user", content: "Delete the Doomed note" }] });
    expect(getItemById(note.id)).toBeNull();
  });

  it("keeps discovered tools loaded on a resumed request via message history", async () => {
    createWorkspace({ id: "tool-search-resume-workspace", name: "SearchResume" });
    const host = createChat({
      workspaceId: "tool-search-resume-workspace",
      title: "Host",
      folderId: null,
    });
    const note = createMarkdown({
      workspaceId: "tool-search-resume-workspace",
      title: "Doomed Again",
      folderId: null,
    });
    const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
    let call = 0;
    const doGenerate = (async () => {
      call += 1;
      if (call === 1) {
        return {
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage,
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "hanokiDeleteItems",
              input: JSON.stringify({ items: [{ kind: "markdown", id: note.id }] }),
            },
          ],
          warnings: [],
        };
      }
      return {
        finishReason: { unified: "stop", raw: "stop" },
        usage,
        content: [{ type: "text", text: "done" }],
        warnings: [],
      };
      // SAFETY: Mock model result literals are validated by the agent at runtime.
    }) as never;
    // Simulates the chat route seeding a fresh (resumed) request from history.
    const history = [
      {
        id: "assistant-1",
        role: "assistant" as const,
        parts: [
          {
            type: "tool-hanokiFindTools" as const,
            toolCallId: "find-1",
            state: "output-available" as const,
            input: { query: "delete a note" },
            output: {
              query: "delete a note",
              tools: [{ name: "hanokiDeleteItems", group: "write", summary: "Delete items." }],
            },
          },
        ],
      },
    ];
    const agent = new ToolLoopAgent({
      model: new MockLanguageModelV3({ doGenerate }),
      tools: createHanokiTools({ workspaceId: "tool-search-resume-workspace", chatId: host.id }),
      activeTools: [
        ...HANOKI_CORE_TOOL_NAMES,
        ...collectDiscoveredHanokiToolsFromMessages(history),
      ] as never,
      stopWhen: isStepCount(5),
    });
    // The route converts UI history to model messages separately; here the
    // history only seeds activeTools, as it does in the route.
    await agent.generate({
      messages: [{ role: "user", content: "Delete the Doomed Again note" }],
    });
    expect(getItemById(note.id)).toBeNull();
  });

  it("searches the catalog and collects discovered tools for prepareStep", async () => {
    expect(searchHanokiToolCatalog("delete a note").map((e) => e.name)).toContain(
      "hanokiDeleteItems",
    );
    expect(searchHanokiToolCatalog("run command terminal").map((e) => e.name)).toContain(
      "hanokiTerminalRun",
    );
    createWorkspace({ id: "find-tools-workspace", name: "Find" });
    const host = createChat({ workspaceId: "find-tools-workspace", title: "Host", folderId: null });
    const tools = createHanokiTools({ workspaceId: "find-tools-workspace", chatId: host.id });
    const found = unwrapToolResult(
      await tools.hanokiFindTools.execute!({ query: "edit a note" }, toolExecuteOptions),
    );
    expect(found.tools.map((t: { name: string }) => t.name)).toContain("hanokiEditNote");
    expect(
      collectDiscoveredHanokiTools([
        { toolResults: [{ toolName: "hanokiFindTools", output: found }] },
      ]),
    ).toContain("hanokiEditNote");
    // Discovery from a previous request (approval resume / follow-up turn)
    // is recovered from the tool part stored in the message history.
    expect(
      collectDiscoveredHanokiToolsFromMessages([
        {
          parts: [
            { type: "text", text: "hi" },
            { type: "tool-hanokiFindTools", state: "output-available", output: found },
          ],
        },
      ]),
    ).toContain("hanokiEditNote");
  });
});

function markdownOf(itemId: string): string {
  const item = getItemById(itemId);
  if (item?.type !== "markdown") throw new Error(`Item "${itemId}" is not markdown.`);
  return item.data.markdown;
}

describe("note links", () => {
  it("indexes title links, keeps aliases, and ignores code", () => {
    const workspace = createWorkspace({ id: "links-workspace", name: "Links" });
    const folder = createFolder({
      workspaceId: workspace.id,
      name: "Garden",
      parentId: null,
    });
    const target = createMarkdown({
      workspaceId: workspace.id,
      title: "Alpha",
      folderId: folder.id,
    });
    const source = createMarkdown({
      workspaceId: workspace.id,
      title: "Source",
      folderId: null,
    });
    updateMarkdownContent(
      source.id,
      "See [[Alpha|the plant]] today.\n\n```\n[[Alpha]]\n```\n\n`[[Alpha]]`",
    );

    expect(
      listMarkdownTitleOptions(workspace.id).find((note) => note.id === target.id),
    ).toMatchObject({
      title: "Alpha",
      folderPath: "Garden",
    });
    expect(listNoteBacklinks(target.id)).toEqual([
      {
        itemId: source.id,
        title: "Source",
        snippet: "See the plant today.",
      },
    ]);
    expect(getItemById(source.id)?.type === "markdown" && getItemById(source.id)).toBeTruthy();
    const saved = getItemById(source.id);
    expect(saved?.type).toBe("markdown");
    if (saved?.type === "markdown") {
      expect(saved.data.markdown).toContain("[[Alpha|the plant]]");
      expect(saved.data.markdown).not.toContain(target.id);
    }
  });

  it("resolves duplicate titles to the oldest item id and leaves misses unresolved", () => {
    const workspace = createWorkspace({ id: "links-dupes", name: "Dupes" });
    const older = createMarkdown({ workspaceId: workspace.id, title: "Twin", folderId: null });
    const newer = createMarkdown({ workspaceId: workspace.id, title: "Twin", folderId: null });
    getAppDatabase().update(items).set({ createdAt: 0 }).where(eq(items.id, newer.id)).run();
    const source = createMarkdown({ workspaceId: workspace.id, title: "Source", folderId: null });
    updateMarkdownContent(source.id, "[[Twin]]\n[[Missing]]");

    expect(older.id < newer.id).toBe(true);
    expect(listNoteBacklinks(older.id).map((link) => link.itemId)).toEqual([source.id]);
    expect(listNoteBacklinks(newer.id)).toEqual([]);
    expect(
      getAppDatabase().select().from(noteLinks).where(eq(noteLinks.fromItemId, source.id)).all(),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ targetText: "Twin", toItemId: older.id }),
        expect.objectContaining({ targetText: "Missing", toItemId: null }),
      ]),
    );

    deleteItem(older.id);
    expect(listNoteBacklinks(newer.id).map((link) => link.itemId)).toEqual([source.id]);
  });

  it("rewrites linking markdown when the target note is renamed", () => {
    const workspace = createWorkspace({ id: "links-rename", name: "Rename" });
    const target = createMarkdown({ workspaceId: workspace.id, title: "Old", folderId: null });
    const source = createMarkdown({ workspaceId: workspace.id, title: "Source", folderId: null });
    updateMarkdownContent(source.id, "[[Old|pet]]");

    updateItemTitle(target.id, "New");
    const saved = getItemById(source.id);
    expect(saved?.type).toBe("markdown");
    if (saved?.type === "markdown") expect(saved.data.markdown).toBe("[[New|pet]]");
    expect(listNoteBacklinks(target.id)).toEqual([
      { itemId: source.id, title: "Source", snippet: "pet" },
    ]);

    rebuildWorkspaceNoteLinks(workspace.id);
    expect(listNoteBacklinks(target.id).map((link) => link.itemId)).toEqual([source.id]);
  });

  it("rewrites only notes whose link resolved to the renamed item", () => {
    const workspace = createWorkspace({ id: "links-rename-scope", name: "Rename scope" });
    const older = createMarkdown({ workspaceId: workspace.id, title: "Twin", folderId: null });
    const newer = createMarkdown({ workspaceId: workspace.id, title: "Twin", folderId: null });
    const source = createMarkdown({ workspaceId: workspace.id, title: "Source", folderId: null });
    const bystander = createMarkdown({
      workspaceId: workspace.id,
      title: "Bystander",
      folderId: null,
    });
    const solo = createMarkdown({ workspaceId: workspace.id, title: "Solo", folderId: null });
    updateMarkdownContent(source.id, "[[Twin]]");
    updateMarkdownContent(bystander.id, "```\n[[Twin]]\n```\n\n[[Solo]]");

    updateItemTitle(newer.id, "Renamed");
    expect(markdownOf(source.id)).toBe("[[Twin]]");
    expect(markdownOf(bystander.id)).toBe("```\n[[Twin]]\n```\n\n[[Solo]]");
    expect(listNoteBacklinks(older.id).map((link) => link.itemId)).toEqual([source.id]);

    updateItemTitle(older.id, "Winner");
    expect(markdownOf(source.id)).toBe("[[Winner]]");
    expect(markdownOf(source.id)).not.toContain(older.id);
    expect(markdownOf(bystander.id)).toBe("```\n[[Twin]]\n```\n\n[[Solo]]");
    expect(listNoteBacklinks(older.id).map((link) => link.itemId)).toEqual([source.id]);
    expect(listNoteBacklinks(solo.id).map((link) => link.itemId)).toEqual([bystander.id]);
  });

  it("resolves a link when the target note is created later", () => {
    const workspace = createWorkspace({ id: "links-later", name: "Later" });
    const source = createMarkdown({ workspaceId: workspace.id, title: "Source", folderId: null });
    updateMarkdownContent(source.id, "[[Future]] and [[Source]]");
    const future = createMarkdown({ workspaceId: workspace.id, title: "Future", folderId: null });

    expect(listNoteBacklinks(future.id).map((link) => link.itemId)).toEqual([source.id]);
    expect(listNoteBacklinks(source.id).map((link) => link.itemId)).toEqual([source.id]);
    expect(listNoteBacklinks(source.id)[0]?.snippet).toBe("Future and Source");
  });
});

describe("cloneChat", () => {
  it("points a cloned revision at the clone of its source", () => {
    const workspace = createWorkspace({ id: "clone-revision-workspace", name: "Clone" });
    const chat = createChat({ workspaceId: workspace.id, title: "Revised", folderId: null });
    const revision = (sourceMessageId: string) => ({
      sourceMessageId,
      note: "Shorter.",
      sourceText: "Long answer.",
    });
    upsertMessage({
      id: "a-user",
      chatId: chat.id,
      parentId: null,
      role: "user",
      parts: [],
      metadata: { parentId: null },
    });
    for (const [id, metadata] of [
      ["b-original", {}],
      ["c-revision", { revision: revision("b-original") }],
      ["d-orphan", { revision: revision("deleted-original") }],
    ] as const) {
      upsertMessage({
        id,
        chatId: chat.id,
        parentId: "a-user",
        role: "assistant",
        parts: [],
        metadata: { parentId: "a-user", ...metadata },
      });
    }

    const clone = cloneChat(chat.id);
    const cloned = listAllMessagesByChatId(clone.id);
    const clonedOriginal = cloned.find(
      (message) => message.role === "assistant" && !message.metadata.revision,
    );
    const revisions = cloned.map((message) => message.metadata.revision).filter(Boolean);

    expect(revisions).toEqual(
      expect.arrayContaining([revision(clonedOriginal!.id), revision("deleted-original")]),
    );
    expect(revisions).toHaveLength(2);
  });

  it("persists the preview flag of a tab in workspace settings", () => {
    createWorkspace({ id: "preview-tab-workspace", name: "Preview tabs" });
    const tab = {
      id: "tab",
      type: "item" as const,
      layout: {
        id: "pane",
        type: "pane" as const,
        itemId: "chat",
        itemType: "chat" as const,
        view: "/chat" as const,
      },
      focusedPaneId: "pane",
      preview: true,
    };

    const workspace = updateWorkspaceSettings("preview-tab-workspace", { tabs: [tab] });

    expect(workspace.settings?.tabs?.[0]?.preview).toBe(true);
  });
});

describe("listEmptyChats", () => {
  it("lists only chats nothing was ever done with", () => {
    createWorkspace({ id: "empty-chats", name: "Empty chats" });
    createWorkspace({ id: "empty-chats-other", name: "Other" });
    const make = (title: string, workspaceId = "empty-chats") =>
      createChat({ workspaceId, title, folderId: null });

    const empty = make("New chat");
    make("Named by hand");
    make("New chat", "empty-chats-other");
    const prompted = make("New chat");
    updateChatSettings(prompted.id, { systemPrompt: "You are a pirate." });
    const written = make("New chat");
    upsertMessage({
      id: "empty-chats-message",
      chatId: written.id,
      parentId: null,
      role: "user",
      parts: [{ type: "text", text: "Hello" }],
      metadata: { parentId: null },
    });
    createMarkdown({ workspaceId: "empty-chats", title: "New chat", folderId: null });

    expect(listEmptyChats("empty-chats").map((chat) => chat.id)).toEqual([empty.id]);
  });
});

describe("new tabs", () => {
  it("survive saving and loading, though they have no item", () => {
    createWorkspace({ id: "new-tab-workspace", name: "New tabs" });
    const pane = {
      id: "pane",
      type: "pane" as const,
      itemId: "new:1",
      itemType: "new" as const,
      view: "/new" as const,
      folderId: "folder",
    };
    const tab = { id: "tab", type: "item" as const, layout: pane, focusedPaneId: "pane" };
    updateWorkspaceSettings("new-tab-workspace", { tabs: [tab] });

    const service = createChatTreeService();
    expect(service.getTabsUiState("new-tab-workspace").tabs).toEqual([tab]);
    expect(service.setTabsUiState("new-tab-workspace", [tab]).tabs).toEqual([tab]);
  });
});
