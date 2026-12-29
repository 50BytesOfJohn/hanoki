import * as React from "react";
import { TextSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { Input } from "@hanoki/ui/components/input";
import { Toolbar, ToolbarButton } from "@hanoki/ui/components/toolbar";

import { useWorkspaceStore } from "@/features/workspace/store";
import { getFocusedPane } from "@/features/workspace/store/layout-tree";
import { findInText, getFindState, setFindQuery, stepFind } from "./note-find";

const MAX_SELECTED_LENGTH = 200;

export interface NoteFindControl {
  isOpen: boolean;
  query: string;
  setQuery: (query: string) => void;
  close: () => void;
  /** Goes up each time find is asked for, so a bar that is open takes the focus again. */
  request: number;
}

/** ⌘F for the note in this pane. What was looked for stays for the next time. */
export function useNoteFind(
  paneId: string,
  pane: React.RefObject<HTMLElement | null>,
): NoteFindControl {
  const [isOpen, setIsOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [request, setRequest] = React.useState(0);
  const isFocusedPane = useWorkspaceStore((state) => {
    const tab = state.tabs.find((candidate) => candidate.id === state.activeTabId);
    return tab !== undefined && getFocusedPane(tab).id === paneId;
  });
  useHotkey(
    "Mod+F",
    (event) => {
      // Settings and Search have a ⌘F of their own.
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[role='dialog']")) return;
      event.preventDefault();
      const selected = getSelectedWords(pane.current);
      if (selected) setQuery(selected);
      setIsOpen(true);
      setRequest((current) => current + 1);
    },
    {
      enabled: isFocusedPane,
      conflictBehavior: "allow",
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
    },
  );
  const close = React.useCallback(() => setIsOpen(false), []);
  return { isOpen, query, setQuery, close, request };
}

function getSelectedWords(pane: HTMLElement | null): string {
  const active = document.activeElement;
  let text = "";
  if (active instanceof HTMLTextAreaElement && pane?.contains(active)) {
    text = active.value.slice(active.selectionStart, active.selectionEnd);
  } else {
    const selection = window.getSelection();
    if (selection?.anchorNode && pane?.contains(selection.anchorNode)) text = selection.toString();
  }
  text = text.trim();
  return text.length <= MAX_SELECTED_LENGTH && !text.includes("\n") ? text : "";
}

/** Find over the page, written or read. */
export function EditorFind({ editor, find }: { editor: Editor; find: NoteFindControl }) {
  const { query, close } = find;
  const { count, current } = useEditorState({
    editor,
    selector: ({ editor: shown }) => {
      const state = getFindState(shown.state);
      return { count: state.matches.length, current: state.current };
    },
  });

  React.useEffect(() => setFindQuery(editor, query), [editor, query]);
  React.useEffect(() => () => setFindQuery(editor, ""), [editor]);

  const closeAtMatch = () => {
    const state = getFindState(editor.state);
    const match = state.matches[state.current];
    close();
    if (!editor.isEditable) return;
    if (match) {
      const { doc, tr } = editor.state;
      const selection = TextSelection.between(doc.resolve(match.from), doc.resolve(match.to));
      // What the match is in stays open, or the cursor would be in hidden text.
      const { $from } = selection;
      for (let depth = $from.depth; depth > 0; depth -= 1) {
        if ($from.node(depth).attrs["fold"] !== "-") continue;
        tr.setNodeAttribute($from.before(depth), "fold", "+").setMeta("addToHistory", false);
      }
      editor.view.dispatch(
        tr.setSelection(TextSelection.create(tr.doc, selection.from, selection.to)),
      );
    }
    editor.view.focus();
  };

  return (
    <FindBar
      find={find}
      count={count}
      current={current}
      onStep={(step) => stepFind(editor, step)}
      onClose={closeAtMatch}
    />
  );
}

/** Find over the Markdown source, which shows its match as the selection. */
export function SourceFind({
  source,
  markdown,
  find,
}: {
  source: React.RefObject<HTMLTextAreaElement | null>;
  markdown: string;
  find: NoteFindControl;
}) {
  const matches = React.useMemo(() => findInText(markdown, find.query), [markdown, find.query]);
  const [index, setIndex] = React.useState(0);
  const current = matches.length === 0 ? -1 : Math.min(index, matches.length - 1);

  const show = (next: number, list = matches) => {
    setIndex(next);
    const match = list[next];
    const field = source.current;
    if (!match || !field) return;
    field.setSelectionRange(match.from, match.to);
    const bottom = getTextHeight(field, match.to);
    const isInView =
      bottom > field.scrollTop + 108 && bottom < field.scrollTop + field.clientHeight;
    if (!isInView) field.scrollTop = bottom - field.clientHeight / 2;
  };

  return (
    <FindBar
      find={{
        ...find,
        setQuery: (query) => {
          find.setQuery(query);
          const list = findInText(markdown, query);
          const from = matches[current]?.from ?? source.current?.selectionStart ?? 0;
          show(
            Math.max(
              0,
              list.findIndex((match) => match.to > from),
            ),
            list,
          );
        },
      }}
      count={matches.length}
      current={current}
      onStep={(step) => {
        if (matches.length > 0) show((current + step + matches.length) % matches.length);
      }}
      onClose={() => {
        find.close();
        source.current?.focus();
      }}
    />
  );
}

/** How far down the text up to `end` reaches: a text field doesn't say where its words are. */
function getTextHeight(field: HTMLTextAreaElement, end: number): number {
  const twin = field.cloneNode() as HTMLTextAreaElement;
  twin.value = field.value.slice(0, end);
  Object.assign(twin.style, {
    position: "absolute",
    visibility: "hidden",
    flex: "none",
    height: "0",
    width: `${field.offsetWidth}px`,
  });
  field.after(twin);
  const height = twin.scrollHeight;
  twin.remove();
  return height;
}

function FindBar({
  find,
  count,
  current,
  onStep,
  onClose,
}: {
  find: NoteFindControl;
  count: number;
  current: number;
  onStep: (step: 1 | -1) => void;
  onClose: () => void;
}) {
  const bar = React.useRef<HTMLDivElement>(null);
  const { request } = find;

  React.useEffect(() => {
    const input = bar.current?.querySelector("input");
    input?.focus({ preventScroll: true });
    input?.select();
  }, [request]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    const isInField = event.target instanceof HTMLInputElement;
    const isNext =
      (event.key === "Enter" && isInField) ||
      (event.key.toLowerCase() === "g" && (event.metaKey || event.ctrlKey));
    if (!isNext && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (isNext) onStep(event.shiftKey ? -1 : 1);
    else onClose();
  };

  return (
    // No height of its own: it floats over the page's corner and stays there while it scrolls.
    <div
      ref={bar}
      role="search"
      aria-label="Find in note"
      className="sticky top-2 z-40 -me-12 -mt-2 mb-2 flex h-0 justify-end"
      onKeyDown={onKeyDown}
    >
      <Toolbar aria-label="Find in note" className="h-8">
        <Input
          size="s"
          aria-label="Find in note"
          icon={Search01Icon}
          placeholder="Find"
          className="w-52"
          value={find.query}
          onChange={(event) => find.setQuery(event.currentTarget.value)}
          end={
            <span aria-live="polite" className="pe-2 text-hk-label text-hk-muted tabular-nums">
              {!find.query ? "" : count === 0 ? "None" : `${current + 1} of ${count}`}
            </span>
          }
        />
        <ToolbarButton
          icon={ArrowUp01Icon}
          label="Previous"
          aria-disabled={count === 0 || undefined}
          onClick={() => onStep(-1)}
        />
        <ToolbarButton
          icon={ArrowDown01Icon}
          label="Next"
          aria-disabled={count === 0 || undefined}
          onClick={() => onStep(1)}
        />
        <ToolbarButton icon={Cancel01Icon} label="Close" onClick={onClose} />
      </Toolbar>
    </div>
  );
}
