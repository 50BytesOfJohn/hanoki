import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUuidV7 } from "@shared/uuidv7";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  createChat,
  createMarkdown,
  deleteItem,
  updateMarkdownContent,
} from "../chat-tree/repository";
import { closeAppDatabase, initializeAppDatabase } from "../db/database";
import { deleteMessageSubtree, upsertMessage } from "../messages/repository";
import { createWorkspace } from "../workspaces/repository";
import { searchWorkspaceText } from "./text-search";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-text-search-"));
let workspaceId: string;

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
  workspaceId = createWorkspace({ id: createUuidV7(), name: "Search" }).id;
});

afterAll(() => {
  closeAppDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
  delete process.env["HANOKI_USER_DATA_DIR"];
});

function say(chatId: string, id: string, ...parts: unknown[]) {
  upsertMessage({
    id,
    chatId,
    parentId: null,
    role: "user",
    parts: parts.map((part) => (typeof part === "string" ? { type: "text", text: part } : part)),
    metadata: {},
  });
}

const find = (query: string, type: "chat" | "markdown" | null = null) =>
  searchWorkspaceText(workspaceId, query, type).map(({ messageId, itemId }) => messageId ?? itemId);

describe("searchWorkspaceText", () => {
  it("finds messages and notes, one match an item, the newest first", () => {
    const chat = createChat({ workspaceId, title: "Chat", folderId: null }).id;
    say(chat, "lantern-1", "A lantern by the door");
    say(chat, "lantern-2", "The lanterns went out");
    const note = createMarkdown({ workspaceId, title: "Note", folderId: null }).id;
    updateMarkdownContent(note, "# Props\n\n- one **lantern**");
    expect(find("lantern")).toEqual([note, "lantern-2"]);
    expect(find("lantern", "chat")).toEqual(["lantern-2"]);
    expect(find("lantern", "markdown")).toEqual([note]);
    expect(searchWorkspaceText(workspaceId, "lantern", "markdown")[0]).toMatchObject({
      excerpt: "Props one lantern",
      ranges: [[10, 17]],
    });
  });

  it("needs every word, and forgives case and accents", () => {
    const chat = createChat({ workspaceId, title: "Chat", folderId: null }).id;
    say(chat, "turtle", "Żółw i łódka na jeziorze");
    expect(find("ZOLW lodk")).toEqual(["turtle"]);
    expect(find("żółw rower")).toEqual([]);
  });

  it("reads formatted messages, and leaves out reasoning", () => {
    const chat = createChat({ workspaceId, title: "Chat", folderId: null }).id;
    const text = { type: "text", text: "marigold", marks: [{ type: "bold" }] };
    say(
      chat,
      "rich",
      { type: "reasoning", text: "ponderous" },
      {
        type: "data-tiptap",
        data: { type: "doc", content: [{ type: "paragraph", content: [text] }] },
      },
    );
    expect(find("marigold")).toEqual(["rich"]);
    expect(find("ponderous")).toEqual([]);
  });

  it("follows edits and deletions", () => {
    const chat = createChat({ workspaceId, title: "Chat", folderId: null }).id;
    say(chat, "edited", "before heron");
    say(chat, "edited", "after kingfisher");
    expect(find("heron")).toEqual([]);
    expect(find("kingfisher")).toEqual(["edited"]);
    deleteMessageSubtree("edited", "message");
    expect(find("kingfisher")).toEqual([]);

    say(chat, "gone", "sandpiper");
    deleteItem(chat);
    expect(find("sandpiper")).toEqual([]);
  });

  it("stays in its workspace, and takes any typed character", () => {
    const other = createWorkspace({ id: createUuidV7(), name: "Other" }).id;
    say(
      createChat({ workspaceId: other, title: "Chat", folderId: null }).id,
      "elsewhere",
      "periwinkle",
    );
    expect(find("periwinkle")).toEqual([]);
    for (const query of ['"', "* OR (", "a:b -c", "'", "  "])
      expect(() => find(query)).not.toThrow();
  });
});
