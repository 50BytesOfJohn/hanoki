// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NOTE_EXTENSIONS } from "./note-extensions";
import { getNoteMarkdown, setNoteMarkdown } from "./note-markdown";
import { insertFiles, PendingFiles } from "./note-upload";
import { Wikilink } from "./wikilink-extension";

const url = `hanoki-file://attachment/${"a".repeat(64)}`;
let finish = () => {};

vi.mock("@/api/attachments", () => ({
  attachmentsApi: {
    importNoteFile: (filename: string) =>
      new Promise((resolve) => {
        finish = () => resolve({ url, mediaType: "application/pdf", filename });
      }),
  },
}));

let editor: Editor;
afterEach(() => editor.destroy());

function startUpload(markdown: string) {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [...NOTE_EXTENSIONS, Wikilink, PendingFiles],
  });
  setNoteMarkdown(editor, markdown);
  editor.commands.setTextSelection(4);
  const file = { name: "a.pdf", arrayBuffer: async () => new ArrayBuffer(1) } as File;
  const done = insertFiles(editor, [file]);
  return async () => {
    await vi.waitFor(() => expect(finish).not.toBe(idle));
    await Promise.resolve();
    finish();
    await done;
  };
}
const idle = finish;

describe("insertFiles", () => {
  it("puts the file under the line and goes on after it", async () => {
    const complete = startUpload("One\n\nTwo");
    await complete();
    expect(getNoteMarkdown(editor).trim()).toBe(`One\n\n[a.pdf](${url})\n\nTwo`);
    expect(editor.state.selection.$from.parent.textContent).toBe("Two");
  });

  it("leaves the cursor of someone who writes on", async () => {
    const complete = startUpload("One\n\nTwo");
    editor.commands.insertContent("!");
    await complete();
    expect(getNoteMarkdown(editor).trim()).toBe(`One!\n\n[a.pdf](${url})\n\nTwo`);
    expect(editor.state.selection.$from.parent.textContent).toBe("One!");
  });

  it("still adds the file when its place is gone", async () => {
    const complete = startUpload("One\n\nTwo");
    setNoteMarkdown(editor, "Other");
    await complete();
    expect(getNoteMarkdown(editor)).toContain(url);
  });
});
