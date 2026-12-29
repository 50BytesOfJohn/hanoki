// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NOTE_EXTENSIONS } from "./note-extensions";
import { editNoteMarkdown, getNoteMarkdown, setNoteMarkdown } from "./note-markdown";
import { Wikilink } from "./wikilink-extension";

const editors: Editor[] = [];

function openNote(markdown: string, onUpdate: () => void = () => {}): Editor {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: [...NOTE_EXTENSIONS, Wikilink],
    onUpdate,
  });
  editors.push(editor);
  setNoteMarkdown(editor, markdown);
  return editor;
}

/** Types right after the first text that contains `after`. */
function typeAfter(editor: Editor, after: string, text: string): void {
  let position: number | null = null;
  editor.state.doc.descendants((node, offset) => {
    const index = node.text?.indexOf(after) ?? -1;
    if (position === null && index !== -1) position = offset + index + after.length;
  });
  if (position === null) throw new Error(`No text "${after}" in the note.`);
  editor.view.dispatch(editor.state.tr.insertText(text, position));
}

function nodeNames(editor: Editor): string[] {
  const names: string[] = [];
  editor.state.doc.forEach((node) => void names.push(node.type.name));
  return names;
}

const FILE = `hanoki-file://attachment/${"a1".repeat(32)}`;

const BLOCKS: Record<string, string> = {
  frontmatter: "---\ntitle: X\ntags: [a]\n---",
  table: "| a | b |\n|---|:-:|\n| 1 | **2** |",
  tasks: "- [ ] todo\n- [x] done\n    - [ ] nested",
  "mixed list": "- [ ] todo\n- plain",
  "star list": "* a\n* b\n    * c",
  "indented list": "  - a\n  - b",
  "ordered list": "3. three\n4. four",
  image: 'See ![alt](pic.png "Title") here',
  footnote: "Text[^1]",
  "footnote text": "[^1]: note",
  "reference link": "A [link][ref] here",
  "reference target": "[ref]: https://example.com",
  comment: "<!-- keep me -->",
  html: "press <kbd>K</kbd> now",
  placeholder: "use <pod-name> here",
  symbols: "snake_case & R&D < 5, \\$5",
  "nested fence": "````md\n```js\nx\n```\n````",
  "code in list": "1. step\n\n   ```sh\n   ls\n   ```\n\n2. next",
  callout: "> [!note]\n> body",
  "callout with a title": "> [!WARNING] Mind the **gap**\n>\n> body\n>\n> - a\n> - b",
  "folded callout": "> [!faq]- Why?\n> Because",
  "bare callout": "> [!tip]",
  toggle: "> [!toggle]- More\n> Hidden\n>\n> > [!note] Inside\n> > text",
  highlight: "Some ==important== words",
  file: `[Plan \\[v2\\].pdf](${FILE})`,
  "file in text": `See [the plan](${FILE}) today`,
  "sized image": `![A river|320](${FILE} "By the river")`,
  "picture in a callout": `> [!note] Look\n> ![A](${FILE})\n>\n> ![B](${FILE})`,
  "image with spaces": "![a](<my pic (1).png>)",
  "image in a table": `| a | b |\n| --- | --- |\n| ![x\\|120](${FILE}) | 2 |`,
  "code block": "```ts\nconst a = 1;\n```",
  "table with breaks": "| a |\n| --- |\n| one<br>two |",
  math: "$a_1 * b_1 * c$",
  wikilink: "See [[Some Note|alias]] and [[Other]]",
  "bare link": "Go to https://example.com/?a=1&b=2 or www.example.com",
  "hard break": "one  \ntwo",
  setext: "Heading\n=======",
};
const EVERYTHING = `${Object.values(BLOCKS).join("\n\n")}\n\nIntro line.\n`;

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("note markdown", () => {
  it.each(Object.entries(BLOCKS))("keeps a %s when another line is edited", (_name, block) => {
    const markdown = `Intro line.\n\n${block}\n\nLast line.\n`;
    const editor = openNote(markdown);
    expect(getNoteMarkdown(editor)).toBe(markdown);

    typeAfter(editor, "Last line.", " More.");
    expect(getNoteMarkdown(editor)).toBe(markdown.replace("Last line.", "Last line. More."));
  });

  it("changes only the edited line in a note with everything", () => {
    const editor = openNote(EVERYTHING);
    typeAfter(editor, "Intro line.", " More.");
    expect(getNoteMarkdown(editor)).toBe(EVERYTHING.replace("Intro line.", "Intro line. More."));
  });

  it.each([
    ["no blank line after a heading", "# Title\nText\n\nLast"],
    ["extra blank lines", "One\n\n\n\nTwo\n\n\n\n\n\nLast"],
    ["Windows line endings", "One\r\n\r\n- a\r\n- b\r\n\r\nLast\r\n"],
    ["blank lines around the note", "\n\nOne\n\nLast\n\n\n"],
  ])("keeps %s", (_name, markdown) => {
    const editor = openNote(markdown);
    expect(getNoteMarkdown(editor)).toBe(markdown);
    typeAfter(editor, "Last", "!");
    expect(getNoteMarkdown(editor)).toBe(markdown.replace("Last", "Last!"));
  });

  it("shows tables, tasks and images as rich text", () => {
    const editor = openNote([BLOCKS["table"], BLOCKS["tasks"], BLOCKS["image"]].join("\n\n"));
    expect(nodeNames(editor)).toEqual(["table", "taskList", "paragraph"]);
    expect(editor.getHTML()).toContain('src="pic.png"');
  });

  it.each([
    ["callout", ["callout"]],
    ["callout with a title", ["callout"]],
    ["folded callout", ["callout"]],
    ["bare callout", ["callout"]],
    ["toggle", ["callout"]],
    ["highlight", ["paragraph"]],
    ["file", ["noteFile"]],
    ["file in text", ["paragraph"]],
    ["sized image", ["paragraph"]],
    ["picture in a callout", ["callout"]],
    ["image with spaces", ["paragraph"]],
    ["image in a table", ["table"]],
    ["code block", ["codeBlock"]],
    ["table with breaks", ["table"]],
  ])("shows a %s as rich text", (name, expected) => {
    const editor = openNote(BLOCKS[name]!);
    // The editor may keep an empty line at the end to write in.
    expect(nodeNames(editor).filter((_node, index) => index < expected.length)).toEqual(expected);
  });

  it("saves edits inside callouts, and keeps a picture's size", () => {
    const callout = openNote("> [!FAQ]- Why?\n> Because\n>\n> - a");
    typeAfter(callout, "Because", " so");
    expect(getNoteMarkdown(callout)).toBe("> [!FAQ]- Why?\n> Because so\n>\n> - a");

    const image = openNote(`Look ![A river|320](${FILE} "By the river")`);
    typeAfter(image, "Look", " here");
    expect(getNoteMarkdown(image)).toBe(`Look here ![A river|320](${FILE} "By the river")`);
  });

  it("saves edits inside tables and tasks", () => {
    const table = openNote("| a | b |\n|---|---|\n| 1 | 2 |");
    typeAfter(table, "1", "0");
    expect(getNoteMarkdown(table)).toMatch(/\|\s*10\s*\|\s*2\s*\|/);

    const tasks = openNote("- [ ] todo\n- [x] done");
    typeAfter(tasks, "todo", " now");
    expect(getNoteMarkdown(tasks)).toBe("- [ ] todo now\n- [x] done");
  });

  it("edits what it can't show as Markdown source", () => {
    const editor = openNote("Text[^1]\n\n[^1]: note");
    expect(nodeNames(editor).slice(0, 2)).toEqual(["markdownSource", "markdownSource"]);
    typeAfter(editor, "Text[^1]", " and <b>more</b>");
    expect(getNoteMarkdown(editor)).toBe("Text[^1] and <b>more</b>\n\n[^1]: note");
  });

  it("follows blocks that are added, moved and removed", () => {
    const editor = openNote("# One\nTwo\n\n* three\n");
    const [one, two, three] = [0, 1, 2].map((index) => editor.state.doc.child(index));
    const { tr, schema } = editor.state;
    const added = schema.nodes["paragraph"]!.create(null, schema.text("New"));
    editor.view.dispatch(tr.replaceWith(0, tr.doc.content.size, [three!, one!, added, two!]));
    expect(getNoteMarkdown(editor)).toBe("* three\n\n# One\n\nNew\n\nTwo\n");

    editor.commands.clearContent(true);
    expect(getNoteMarkdown(editor)).toBe("");
  });

  it("keeps an empty line the user adds, and shows it again", () => {
    const editor = openNote("One\n\nTwo");
    const { tr, schema, doc } = editor.state;
    editor.view.dispatch(tr.insert(doc.child(0).nodeSize, schema.nodes["paragraph"]!.create()));
    const saved = getNoteMarkdown(editor);
    expect(nodeNames(openNote(saved))).toEqual(["paragraph", "paragraph", "paragraph"]);
  });

  it("loads without an update event or an undo step", () => {
    const onUpdate = vi.fn();
    const editor = openNote(EVERYTHING, onUpdate);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(editor.can().undo()).toBe(false);
  });

  it("handles an empty note", () => {
    const editor = openNote("");
    expect(getNoteMarkdown(editor)).toBe("");
    editor.commands.insertContent("Hello");
    expect(getNoteMarkdown(editor)).toBe("Hello");
  });
});

describe("editing the whole note at once", () => {
  const before = "# Title\ntext\n\n* a\n* b\n\nmiddel\n\n| a |\n|:-|\n| 1 |\n";
  const after = "# Title\ntext\n\n- a\n- b\n\nmiddle\n\n| a |\n|:-|\n| 1 |";

  it("keeps the Markdown it was given, tells of the change, and is undone in one step", () => {
    const heard: string[] = [];
    const editor: Editor = openNote(before, () => heard.push(getNoteMarkdown(editor)));
    typeAfter(editor, "text", "!");
    const typed = getNoteMarkdown(editor);
    editNoteMarkdown(editor, after);
    expect(heard.at(-1)).toBe(`${after}\n`);

    editor.commands.undo();
    expect(heard.at(-1)).toBe(typed);
    editor.commands.redo();
    expect(getNoteMarkdown(editor)).toBe(`${after}\n`);
  });

  it("leaves the blocks around a change alone, also in a note written just now", () => {
    const editor = openNote("");
    editor.commands.insertContent("<p>one</p><p>tow</p><p>three</p><p></p>");
    const { doc } = editor.state;
    editNoteMarkdown(editor, "one\n\ntwo\n\nthree");
    expect(getNoteMarkdown(editor)).toBe("one\n\ntwo\n\nthree");
    expect(editor.state.doc.child(0)).toBe(doc.child(0));
    expect(editor.state.doc.child(2)).toBe(doc.child(2));
  });

  it("can make a note shorter", () => {
    const editor = openNote("one\n\ntwo\n\nthree");
    editNoteMarkdown(editor, "one\n\nthree");
    expect(getNoteMarkdown(editor)).toBe("one\n\nthree");
  });
});
