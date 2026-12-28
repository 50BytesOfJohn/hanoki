// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { NOTE_EXTENSIONS } from "./note-extensions";
import { findInText, getFindState, NoteFind, setFindQuery, stepFind } from "./note-find";
import { setNoteMarkdown } from "./note-markdown";
import { Wikilink } from "./wikilink-extension";

const words = (text: string, query: string) =>
  findInText(text, query).map(({ from, to }) => text.slice(from, to));

describe("findInText", () => {
  it("forgives case and accents and gives back the text as written", () => {
    expect(words("Żółw i ŻÓŁW", "zolw")).toEqual(["Żółw", "ŻÓŁW"]);
    expect(words("İstanbul, cafe\u0301!", "cafe")).toEqual(["cafe\u0301"]);
    expect(words("a\u00a0b", "a b")).toEqual(["a\u00a0b"]);
    expect(words("🐢 aaa", "aa")).toEqual(["aa"]);
    expect(words("anything", "")).toEqual([]);
  });
});

describe("find in a note", () => {
  function openNote(markdown: string) {
    Element.prototype.scrollIntoView = () => {};
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [...NOTE_EXTENSIONS, Wikilink, NoteFind],
    });
    setNoteMarkdown(editor, markdown);
    editor.commands.setTextSelection(1);
    return editor;
  }

  it("finds words through styles, and names of note links", () => {
    const editor = openNote("A li**sb**on trip\n\n[[Lisbon ideas]]\n\n> [!toggle]- T\n> Lisbon");
    setFindQuery(editor, "lisbon");
    expect(getFindState(editor.state)).toMatchObject({ current: 0 });
    expect(getFindState(editor.state).matches).toHaveLength(3);
    editor.destroy();
  });

  it("goes round, follows edits and never changes the note", () => {
    const editor = openNote("one\n\none\n\none");
    const before = editor.state.doc;
    setFindQuery(editor, "one");
    stepFind(editor, -1);
    expect(getFindState(editor.state).current).toBe(2);
    stepFind(editor, 1);
    expect(getFindState(editor.state).current).toBe(0);
    stepFind(editor, 1);
    expect(editor.state.doc).toBe(before);
    editor.view.dispatch(editor.state.tr.insertText("one ", 1));
    expect(getFindState(editor.state)).toMatchObject({ current: 2 });
    setFindQuery(editor, "");
    expect(getFindState(editor.state).matches).toHaveLength(0);
    editor.destroy();
  });
});
