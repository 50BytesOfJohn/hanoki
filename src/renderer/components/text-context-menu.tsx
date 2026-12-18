import * as React from "react";

import { Copy01Icon } from "@hugeicons/core-free-icons";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from "@hanoki/ui/components/menu";

import { contextMenuApi } from "@/api/context-menu";
import {
  createTextControlGrammarTarget,
  isGrammarFixableTextControl,
  type TextControlElement,
} from "@/features/sumi/grammar-fix-text-control";
import {
  createTiptapGrammarTarget,
  getTiptapEditorFromElement,
} from "@/features/sumi/grammar-fix-tiptap";
import { useGrammarFix } from "@/features/sumi/use-grammar-fix";
import { isMac } from "@/lib/platform";
import type { ContextMenuCommand } from "@shared/ipc";

const TEXT_INPUT_TYPES = new Set([
  "",
  "email",
  "number",
  "password",
  "search",
  "tel",
  "text",
  "url",
]);

type GrammarFixElement = TextControlElement | HTMLElement;

interface GrammarFixScope {
  element: GrammarFixElement;
  hasText: boolean;
  selectionOnly: boolean;
}

export interface TextContextMenuState {
  grammarFix: GrammarFixScope | null;
  hasSelection: boolean;
  isEditable: boolean;
  selectionText: string;
}

interface SelectionSnapshot {
  editingHost: HTMLElement | null;
  restore: () => void;
}

const EMPTY_MENU_STATE: TextContextMenuState = {
  grammarFix: null,
  hasSelection: false,
  isEditable: false,
  selectionText: "",
};

function isTextInputElement(target: Element): target is HTMLInputElement {
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type.toLowerCase());
}

function findTextControlElement(target: EventTarget | null): TextControlElement | null {
  if (!(target instanceof Element)) {
    return null;
  }

  const input = target.closest("input");
  if (input && isTextInputElement(input)) {
    return input;
  }

  const textarea = target.closest("textarea");
  return textarea instanceof HTMLTextAreaElement ? textarea : null;
}

/** The outermost editable element, which is the one an editor listens on and can focus. */
function findContentEditableElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }

  let editingHost: HTMLElement | null = null;
  let node: Element | null = target;
  while (node) {
    if (node instanceof HTMLElement && node.isContentEditable) {
      editingHost = node;
    }

    node = node.parentElement;
  }

  return editingHost;
}

function getTextControlSelection(textControl: TextControlElement | null): string {
  if (!textControl) {
    return "";
  }

  const selectionStart = textControl.selectionStart;
  const selectionEnd = textControl.selectionEnd;
  if (selectionStart === null || selectionEnd === null || selectionEnd <= selectionStart) {
    return "";
  }

  return textControl.value.slice(selectionStart, selectionEnd);
}

function getWindowSelectionWithin(boundary: HTMLElement): string {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return "";
  }

  const anchorNode = selection.anchorNode;
  const focusNode = selection.focusNode;
  if (!anchorNode || !focusNode) {
    return "";
  }

  if (!boundary.contains(anchorNode) || !boundary.contains(focusNode)) {
    return "";
  }

  return selection.toString();
}

/** Identifies the current selection, without regard to which element it's in. */
function readSelectionMarker(target: EventTarget | null): readonly unknown[] {
  const textControl = findTextControlElement(target);
  if (textControl) {
    return [textControl.selectionStart, textControl.selectionEnd];
  }

  const selection = window.getSelection();
  return [
    selection?.anchorNode,
    selection?.anchorOffset,
    selection?.focusNode,
    selection?.focusOffset,
  ];
}

/**
 * A right-click can select a word by itself, like a misspelled one, and that
 * shouldn't shrink the fix to one word. Only a selection that was already there
 * before the click, and still is, counts as the user's choice.
 */
function getGrammarFixScope(
  target: EventTarget | null,
  selectionBeforeClick: readonly unknown[] | null,
  hasSelection: boolean,
): GrammarFixScope | null {
  const selectionOnly =
    hasSelection &&
    (selectionBeforeClick === null ||
      readSelectionMarker(target).every((value, index) => value === selectionBeforeClick[index]));

  const textControl = findTextControlElement(target);
  if (textControl) {
    return isGrammarFixableTextControl(textControl)
      ? { element: textControl, hasText: textControl.value.trim().length > 0, selectionOnly }
      : null;
  }

  const editingHost = findContentEditableElement(target);
  return editingHost && getTiptapEditorFromElement(editingHost)
    ? {
        element: editingHost,
        hasText: (editingHost.textContent ?? "").trim().length > 0,
        selectionOnly,
      }
    : null;
}

function getTextContextMenuState(
  target: EventTarget | null,
  boundary: HTMLElement,
  selectionBeforeClick: readonly unknown[] | null,
): TextContextMenuState | null {
  const textControl = findTextControlElement(target);
  const contentEditable = findContentEditableElement(target);
  const isEditable = textControl
    ? !textControl.readOnly && !textControl.disabled
    : contentEditable !== null;
  const selectionText = getTextControlSelection(textControl) || getWindowSelectionWithin(boundary);
  const hasSelection = selectionText.trim().length > 0;

  if (!isEditable && !hasSelection) {
    return null;
  }

  return {
    grammarFix: getGrammarFixScope(target, selectionBeforeClick, hasSelection),
    hasSelection,
    isEditable,
    selectionText,
  };
}

function captureSelection(target: EventTarget | null): SelectionSnapshot | null {
  const textControl = findTextControlElement(target);
  if (textControl) {
    const start = textControl.selectionStart;
    const end = textControl.selectionEnd;
    const direction = textControl.selectionDirection;

    return {
      editingHost: null,
      restore: () => {
        textControl.focus({ preventScroll: true });
        if (start !== null && end !== null) {
          textControl.setSelectionRange(start, end, direction ?? undefined);
        }
      },
    };
  }

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }

  const ranges = Array.from({ length: selection.rangeCount }, (_, index) =>
    selection.getRangeAt(index).cloneRange(),
  );
  const contentEditable = findContentEditableElement(target);

  return {
    editingHost: contentEditable,
    restore: () => {
      contentEditable?.focus({ preventScroll: true });
      const currentSelection = window.getSelection();
      currentSelection?.removeAllRanges();
      for (const range of ranges) {
        currentSelection?.addRange(range);
      }
    },
  };
}

function createGrammarFixTarget({ element, selectionOnly }: GrammarFixScope) {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return createTextControlGrammarTarget(element, selectionOnly);
  }
  const editor = getTiptapEditorFromElement(element);
  return editor ? createTiptapGrammarTarget(editor, selectionOnly) : null;
}

/**
 * Rich editors keep undo history themselves, and Chromium ignores its undo
 * command while its own stack is empty, as it is after a programmatic change.
 * Sending the input event an editor already listens for reaches its history
 * either way. Returns whether anything handled it.
 */
function dispatchHistoryInput(editingHost: HTMLElement, command: "undo" | "redo"): boolean {
  return !editingHost.dispatchEvent(
    new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      inputType: command === "undo" ? "historyUndo" : "historyRedo",
    }),
  );
}

type FixGrammar = NonNullable<ReturnType<typeof useGrammarFix>>;

/**
 * What a right-click on text needs: what was clicked (editable, selected), and the commands,
 * run once the menu has closed, on the selection as it was. Shared by the app's text menu and
 * the message menu, which shows these items when its text is selected or edited.
 */
export function useTextContextMenu() {
  const triggerRef = React.useRef<HTMLDivElement>(null);
  const selectionSnapshotRef = React.useRef<SelectionSnapshot | null>(null);
  const selectionBeforeClickRef = React.useRef<readonly unknown[] | null>(null);
  const [menuState, setMenuState] = React.useState(EMPTY_MENU_STATE);

  /** Reads what was right-clicked as the menu opens; null when there's no text to act on. */
  const prepare = React.useCallback((target: EventTarget | null) => {
    const boundary = triggerRef.current;
    if (!boundary) return null;
    const nextState = getTextContextMenuState(target, boundary, selectionBeforeClickRef.current);
    selectionSnapshotRef.current = captureSelection(target);
    setMenuState(nextState ?? EMPTY_MENU_STATE);
    return nextState;
  }, []);

  const onPointerDownCapture = React.useCallback((event: React.PointerEvent) => {
    // Right button, or Control-click on a Mac. Keyboard-opened menus skip this.
    selectionBeforeClickRef.current =
      event.button === 2 || event.ctrlKey ? readSelectionMarker(event.target) : null;
  }, []);

  const execute = React.useCallback(
    (command: ContextMenuCommand) => {
      const selectionText = menuState.selectionText;
      window.setTimeout(() => {
        const snapshot = selectionSnapshotRef.current;
        snapshot?.restore();
        if (
          (command === "undo" || command === "redo") &&
          snapshot?.editingHost &&
          dispatchHistoryInput(snapshot.editingHost, command)
        ) {
          return;
        }
        void contextMenuApi.execute({ command, selectionText });
      }, 0);
    },
    [menuState.selectionText],
  );

  const fixGrammar = React.useCallback(
    (fix: FixGrammar) => {
      const scope = menuState.grammarFix;
      if (!scope) return;
      window.setTimeout(() => {
        selectionSnapshotRef.current?.restore();
        const target = createGrammarFixTarget(scope);
        if (target) void fix(scope.element, target);
      }, 0);
    },
    [menuState.grammarFix],
  );

  return { triggerRef, menuState, prepare, onPointerDownCapture, execute, fixGrammar };
}

type TextContextMenuController = ReturnType<typeof useTextContextMenu>;

function GrammarFixMenuItem({
  scope,
  onFix,
}: {
  scope: GrammarFixScope;
  onFix: (fix: FixGrammar) => void;
}) {
  const fixGrammar = useGrammarFix();
  if (!fixGrammar) return null;

  return (
    <>
      <MenuSeparator />
      <MenuItem disabled={!scope.hasText} onSelect={() => onFix(fixGrammar)}>
        {scope.selectionOnly ? "Fix Grammar in Selection" : "Fix Grammar"}
      </MenuItem>
    </>
  );
}

/** Text that can be edited: undo, the clipboard, select all, and fixing grammar. */
export function TextEditingMenuItems({ menu }: { menu: TextContextMenuController }) {
  const { menuState, execute, fixGrammar } = menu;
  return (
    <>
      <MenuItem shortcut="mod+z" onSelect={() => execute("undo")}>
        Undo
      </MenuItem>
      <MenuItem shortcut={isMac ? "shift+mod+z" : "ctrl+y"} onSelect={() => execute("redo")}>
        Redo
      </MenuItem>
      <MenuSeparator />
      <MenuItem shortcut="mod+x" disabled={!menuState.hasSelection} onSelect={() => execute("cut")}>
        Cut
      </MenuItem>
      <MenuItem
        icon={Copy01Icon}
        shortcut="mod+c"
        disabled={!menuState.hasSelection}
        onSelect={() => execute("copy")}
      >
        Copy
      </MenuItem>
      <MenuItem shortcut="mod+v" onSelect={() => execute("paste")}>
        Paste
      </MenuItem>
      {isMac ? (
        <MenuItem shortcut="alt+shift+mod+v" onSelect={() => execute("paste-and-match-style")}>
          Paste and Match Style
        </MenuItem>
      ) : null}
      <MenuItem disabled={!menuState.hasSelection} onSelect={() => execute("delete")}>
        Delete
      </MenuItem>
      <MenuSeparator />
      <MenuItem shortcut="mod+a" onSelect={() => execute("select-all")}>
        Select All
      </MenuItem>
      {menuState.grammarFix ? (
        <GrammarFixMenuItem scope={menuState.grammarFix} onFix={fixGrammar} />
      ) : null}
    </>
  );
}

/** Selected text that can't be edited: copy it, look it up. `children` ends the menu. */
export function SelectionMenuItems({
  menu,
  children,
}: {
  menu: TextContextMenuController;
  children?: React.ReactNode;
}) {
  const { execute } = menu;
  return (
    <>
      <MenuItem icon={Copy01Icon} shortcut="mod+c" onSelect={() => execute("copy")}>
        Copy
      </MenuItem>
      <MenuSeparator />
      {isMac ? <MenuItem onSelect={() => execute("look-up")}>Look Up</MenuItem> : null}
      <MenuItem onSelect={() => execute("search-web")}>
        {isMac ? "Search with Google" : "Search the Web"}
      </MenuItem>
      {children ? (
        <>
          <MenuSeparator />
          {children}
        </>
      ) : null}
    </>
  );
}

/** The menu of an area that holds a context menu of its own, which handles its right-clicks. */
function isInOtherContextArea(target: EventTarget | null, area: HTMLElement | null): boolean {
  return target instanceof Element && target.closest('[data-slot="menu-context-trigger"]') !== area;
}

/**
 * The app's right-click menu for text: editing commands in fields and editors, Copy and Look Up
 * on a selection. Elsewhere the native menu stays away and nothing opens.
 */
export function TextContextMenu({ children }: { children: React.ReactElement }) {
  const menu = useTextContextMenu();
  const { menuState } = menu;

  return (
    <Menu
      onOpenChange={(open, details) => {
        if (!open) return;
        const target = details.event?.target ?? null;
        if (isInOtherContextArea(target, menu.triggerRef.current) || !menu.prepare(target)) {
          details.cancel();
        }
      }}
    >
      <MenuContextTrigger
        ref={menu.triggerRef}
        render={children}
        onPointerDownCapture={menu.onPointerDownCapture}
      />
      <MenuContent aria-label={menuState.isEditable ? "Edit" : "Selection"} finalFocus="none">
        {menuState.isEditable ? (
          <TextEditingMenuItems menu={menu} />
        ) : (
          <SelectionMenuItems menu={menu} />
        )}
      </MenuContent>
    </Menu>
  );
}
