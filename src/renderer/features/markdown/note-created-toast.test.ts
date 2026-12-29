import type { MarkdownInfo } from "@shared/ipc";
import { beforeEach, expect, it, vi } from "vitest";

const toast = vi.hoisted(() =>
  Object.assign(
    vi.fn(() => "toast"),
    { dismiss: vi.fn() },
  ),
);
vi.mock("@hanoki/ui/components/toast", () => ({ toast }));
vi.mock("./markdown-session", () => ({ flushOpenMarkdownEditors: async () => {} }));
const { get, getTree } = vi.hoisted(() => ({ get: vi.fn(), getTree: vi.fn() }));
vi.mock("@/api/items", () => ({ itemsApi: { get } }));
vi.mock("@/api/chat-tree", () => ({ chatTreeApi: { getTree } }));

const { showNoteCreated } = await import("./note-created-toast");
const { queryClient } = await import("@/lib/query-client");
const { queryKeys } = await import("@/queries/keys");

const note = {
  id: "note",
  type: "markdown",
  workspaceId: "workspace",
  folderId: "letters",
  title: "New markdown",
  data: { markdown: "" },
} as MarkdownInfo;
const written = { ...note, data: { ...note.data, markdown: "Dear Ada" } };
const setCached = (item: MarkdownInfo) =>
  queryClient.setQueryData(queryKeys.items.byId(item.id), item);
const lastToast = () => (toast.mock.lastCall as unknown[])[0] as Record<string, any>;

beforeEach(() => {
  vi.clearAllMocks();
  queryClient.clear();
  setCached(note);
  get.mockResolvedValue(note);
  getTree.mockResolvedValue({
    rootFolders: [
      { id: "a", name: "A", folders: [{ id: "letters", name: "Letters", folders: [] }] },
    ],
  });
});

it("says where the note is, and removes it on Undo", async () => {
  const remove = vi.fn(async () => {});
  await showNoteCreated(note, remove);
  expect(lastToast()).toMatchObject({
    title: "Note created",
    description: "In Letters",
    action: { label: "Undo", done: "Note removed" },
  });
  await lastToast().action.onAction();
  expect(remove).toHaveBeenCalledTimes(1);
});

it("takes the offer back once something is written or the note is named", async () => {
  await showNoteCreated(note, vi.fn());
  setCached({ ...note });
  expect(toast.dismiss).not.toHaveBeenCalled();
  setCached(written);
  expect(toast.dismiss).toHaveBeenCalledWith("toast");

  setCached(note);
  toast.dismiss.mockClear();
  await showNoteCreated(note, vi.fn());
  setCached({ ...note, title: "Ada" });
  expect(toast.dismiss).toHaveBeenCalledWith("toast");
});

it("never removes a note that has text by the time Undo is pressed", async () => {
  const remove = vi.fn();
  await showNoteCreated(note, remove);
  const { action } = lastToast();
  get.mockResolvedValue(written);
  await expect(action.onAction()).rejects.toThrow();
  expect(remove).not.toHaveBeenCalled();
  expect(lastToast()).toMatchObject({ type: "error", title: "The note wasn't removed" });
});
