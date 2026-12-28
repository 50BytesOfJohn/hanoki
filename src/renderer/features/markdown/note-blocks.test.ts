// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";

import {
  BLOCK_TYPES,
  deleteBlock,
  duplicateBlock,
  getActiveBlockType,
  getSelectedBlock,
  insertBlock,
  moveBlock,
  turnInto,
} from "./note-blocks";
import { NoteClipboard } from "./note-clipboard";
import { NOTE_EXTENSIONS } from "./note-extensions";
import { getNoteMarkdown, setNoteMarkdown } from "./note-markdown";
import { Wikilink } from "./wikilink-extension";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

/** A note with the cursor in the first text that contains `at`. */
function openNote(markdown: string, at: string): Editor {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: [...NOTE_EXTENSIONS, Wikilink, NoteClipboard],
    enablePasteRules: ["link"],
  });
  editors.push(editor);
  setNoteMarkdown(editor, markdown);
  let position = 1;
  editor.state.doc.descendants((node, offset) => {
    const index = node.text?.indexOf(at) ?? -1;
    if (index !== -1) position = offset + index;
  });
  editor.commands.setTextSelection(position);
  return editor;
}

const read = (editor: Editor) => getNoteMarkdown(editor).trim();

describe("turning blocks", () => {
  it.each(BLOCK_TYPES.map((type) => type.id))("makes %s out of a line, and back", (id) => {
    const editor = openNote("Before\n\nWords\n\nAfter", "Words");
    turnInto(editor, id);
    expect(getActiveBlockType(editor).id).toBe(id);
    expect(editor.getText()).toContain("Words");
    turnInto(editor, "text");
    expect(read(editor)).toBe("Before\n\nWords\n\nAfter");
  });

  it("changes the callout its words are in", () => {
    const editor = openNote("> [!note] Title\n> Words", "Words");
    turnInto(editor, "toggle");
    expect(read(editor)).toBe("> [!toggle]+ Title\n> Words");
    turnInto(editor, "text");
    expect(read(editor)).toBe("Title\n\nWords");
  });

  it("keeps the list around a to-do", () => {
    const editor = openNote("- one\n- two", "two");
    turnInto(editor, "taskList");
    expect(read(editor)).toContain("[ ] two");
    expect(read(editor)).toContain("one");
  });
});

describe("inserting blocks", () => {
  it("goes under an empty callout title, which has to stay", () => {
    const editor = openNote("> [!toggle]+\n> Words", "Words");
    editor.commands.setTextSelection(2);
    insertBlock(editor, editor.schema.nodes["horizontalRule"]!.create());
    expect(read(editor)).toBe("> [!toggle]+\n> ---\n>\n> Words");
  });
});

describe("moving blocks", () => {
  it("moves, duplicates and deletes the block with the cursor", () => {
    const editor = openNote("A\n\nB\n\nC", "B");
    moveBlock(editor, getSelectedBlock(editor.state), 1);
    expect(read(editor)).toBe("A\n\nC\n\nB");
    moveBlock(editor, getSelectedBlock(editor.state), -1);
    expect(read(editor)).toBe("A\n\nB\n\nC");
    duplicateBlock(editor, getSelectedBlock(editor.state));
    expect(read(editor)).toBe("A\n\nB\n\nB\n\nC");
    deleteBlock(editor, getSelectedBlock(editor.state));
    expect(read(editor)).toBe("A\n\nB\n\nC");
  });

  it("moves a list item among its own", () => {
    const editor = openNote("- one\n- two", "two");
    moveBlock(editor, getSelectedBlock(editor.state), -1);
    expect(read(editor)).toBe("- two\n- one");
  });

  it("leaves the last block a note has as an empty line", () => {
    const editor = openNote("Only", "Only");
    deleteBlock(editor, getSelectedBlock(editor.state));
    expect(read(editor)).toBe("");
  });
});

function paste(editor: Editor, data: Record<string, string>): void {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: {
      getData: (type: string) => data[type] ?? "",
      files: [],
      items: [],
      types: Object.keys(data),
    },
  });
  editor.view.dom.dispatchEvent(event);
}

describe("pasting", () => {
  it("reads Markdown, and leaves sums alone", () => {
    const editor = openNote("", "");
    paste(editor, { "text/plain": "# Title\n\n- [x] done" });
    expect(read(editor)).toBe("# Title\n\n- [x] done");
    const sums = openNote("", "");
    paste(sums, { "text/plain": "2 * 3 * 4" });
    expect(sums.getHTML()).not.toContain("<em>");
  });

  it("makes a table out of tabbed rows", () => {
    const editor = openNote("", "");
    paste(editor, { "text/plain": "a\tb\n1\t2" });
    expect(editor.state.doc.firstChild?.type.name).toBe("table");
  });

  it("keeps the language a code editor names", () => {
    const editor = openNote("", "");
    paste(editor, {
      "text/plain": "const a = 1;\nb();",
      "text/html": `<div style="font-family: Menlo; white-space: pre;"><div>const a = 1;</div></div>`,
      "vscode-editor-data": `{"mode":"typescriptreact"}`,
    });
    expect(read(editor)).toBe("```tsx\nconst a = 1;\nb();\n```");
  });

  it("doesn't take a comment in code for a heading", () => {
    const code = (mode: string) => ({
      "text/plain": "# load it\nrun()",
      "text/html": `<div style="font-family: Menlo; white-space: pre;"><div># load it</div></div>`,
      "vscode-editor-data": `{"mode":"${mode}"}`,
    });
    const python = openNote("", "");
    paste(python, code("python"));
    expect(read(python)).toBe("```python\n# load it\nrun()\n```");
    const markdown = openNote("", "");
    paste(markdown, code("markdown"));
    expect(markdown.state.doc.firstChild?.type.name).toBe("heading");
  });
});
