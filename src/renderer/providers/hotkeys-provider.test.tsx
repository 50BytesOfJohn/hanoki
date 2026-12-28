// @vitest-environment jsdom
import "../../../packages/ui/src/lib/jsdom.test-setup";

import { useHotkey } from "@tanstack/react-hotkeys";
import { type Editor, EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { HotkeysProvider, WORKS_IN_EDITOR } from "./hotkeys-provider";

const toggleSidebar = vi.fn();
const openSearch = vi.fn();
const continueReply = vi.fn();

let currentEditor: Editor | null = null;

function App() {
  const editor = useEditor({
    extensions: [StarterKit],
    content: "<p>Hello</p>",
    editorProps: { attributes: { "aria-label": "Message" } },
  });
  useHotkey("Mod+B", toggleSidebar, { ignoreInputs: false });
  useHotkey("Mod+K", openSearch, { ignoreInputs: false });
  useHotkey("Alt+Enter", continueReply, { ...WORKS_IN_EDITOR, ignoreInputs: false });
  currentEditor = editor;
  return <EditorContent editor={editor} />;
}

/** Presses the platform's Mod key, as both libraries detect it. */
function pressMod(target: Element, key: string) {
  const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);
  fireEvent.keyDown(target, {
    key,
    code: `Key${key.toUpperCase()}`,
    keyCode: key.toUpperCase().charCodeAt(0),
    ctrlKey: !isMac,
    metaKey: isMac,
  });
}

beforeEach(() => {
  render(
    <HotkeysProvider>
      <App />
    </HotkeysProvider>,
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("leaves a shortcut the editor handled to the editor", () => {
  const editor = screen.getByLabelText("Message");
  act(() => void currentEditor?.commands.selectAll());
  pressMod(editor, "b");
  expect(editor.querySelector("strong")?.textContent).toBe("Hello");
  expect(toggleSidebar).not.toHaveBeenCalled();
});

it("runs the same shortcut outside the editor", () => {
  pressMod(document.body, "b");
  expect(toggleSidebar).toHaveBeenCalledOnce();
});

it("keeps shortcuts the editor has no use for", () => {
  pressMod(screen.getByLabelText("Message"), "k");
  expect(openSearch).toHaveBeenCalledOnce();
});

it("lets a shortcut on Enter opt in to working from the editor", () => {
  fireEvent.keyDown(screen.getByLabelText("Message"), {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    altKey: true,
  });
  expect(continueReply).toHaveBeenCalledOnce();
});
