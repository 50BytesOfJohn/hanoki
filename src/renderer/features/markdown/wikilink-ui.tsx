import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { PluginKey } from "@tiptap/pm/state";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import { PlusSignIcon, StickyNote02Icon } from "@hugeicons/core-free-icons";
import {
  CaretMenu,
  CaretMenuGroup,
  CaretMenuItem,
  useCaretMenu,
} from "@hanoki/ui/components/caret-menu";
import { parseChatTitle } from "@shared/chat/chat-title";
import type { MarkdownTitleOption } from "@shared/ipc";
import { normalizeWikilinkTitle, oldestByItemId } from "@shared/markdown/wikilink";

import { markdownApi } from "@/api/markdown";
import { toastManager } from "@/components/ui/toast";
import { subscribeToItemTitleUpdates } from "@/features/items/item-title-events";
import { useWorkspaceStore } from "@/features/workspace/store";
import { queryClient } from "@/lib/query-client";
import { cn } from "cn";
import { queryKeys } from "@/queries/keys";

import { renderCaretMenu, type CaretMenuHandle } from "./caret-suggestion";
import { Wikilink } from "./wikilink-extension";

const wikilinkSuggestionKey = new PluginKey("hanoki-wikilink");
const CREATE_VALUE = "__create";
const MAX_MATCHES = 50;

interface EditorNoteContext {
  workspaceId: string;
  folderId: string | null;
}

const editorNoteContext = new WeakMap<Editor, EditorNoteContext>();

export function setWikilinkEditorContext(
  editor: Editor,
  workspaceId: string,
  folderId: string | null,
): void {
  editorNoteContext.set(editor, { workspaceId, folderId });
}

interface WikilinkCommand {
  id: string;
  title: string;
}

export const WikilinkEditor = Wikilink.extend({
  addNodeView() {
    return ReactNodeViewRenderer(WikilinkNodeView, {
      as: "span",
      className: "tiptap-wikilink",
      stopEvent: ({ event }) =>
        event.target instanceof HTMLElement && Boolean(event.target.closest("button")),
    });
  },

  addProseMirrorPlugins() {
    const parent = this.parent?.() ?? [];
    return [
      ...parent,
      Suggestion<WikilinkCommand, WikilinkCommand>({
        editor: this.editor,
        char: "[[",
        allowSpaces: true,
        allowedPrefixes: null,
        pluginKey: wikilinkSuggestionKey,
        items: ({ query }) => [{ id: "wikilink", title: query }],
        command: ({ editor, range, props }) => {
          insertWikilink(editor, range, props.title);
        },
        allow: ({ editor }) => editor.isEditable,
        render: renderCaretMenu(WikilinkMenu as Parameters<typeof renderCaretMenu>[0]),
      }),
    ];
  },
});

function WikilinkNodeView({ node }: ReactNodeViewProps) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: titles } = useQuery({
    queryKey: queryKeys.notes.titles(workspaceId ?? ""),
    queryFn: () => markdownApi.listTitles(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
  });
  const targetText = typeof node.attrs.targetText === "string" ? node.attrs.targetText : "";
  const alias =
    typeof node.attrs.alias === "string" && node.attrs.alias.length > 0 ? node.attrs.alias : null;
  const [renamedTitle, setRenamedTitle] = React.useState<string | null>(null);

  React.useEffect(() => {
    setRenamedTitle(null);
  }, [targetText]);

  const resolved = resolveTitle(titles, targetText);
  React.useEffect(() => {
    return subscribeToItemTitleUpdates((event) => {
      if (event.itemType !== "markdown" || event.itemId !== resolved?.id) return;
      setRenamedTitle(event.title);
    });
  }, [resolved?.id]);

  const broken = Boolean(titles) && !resolved && renamedTitle === null;
  const label = alias ?? renamedTitle ?? resolved?.title ?? targetText;

  return (
    <NodeViewWrapper as="span">
      <button
        type="button"
        className={cn(broken && "wikilink-broken")}
        disabled={broken || !resolved}
        aria-label={broken ? `Unresolved link ${label}` : `Open ${label}`}
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={() => {
          if (resolved) openNoteBeside(resolved.id);
        }}
      >
        {label}
      </button>
    </NodeViewWrapper>
  );
}

function WikilinkMenu({
  query,
  editor,
  range,
  ref,
}: SuggestionProps<WikilinkCommand> & { ref?: React.Ref<CaretMenuHandle> }) {
  const [notes, setNotes] = React.useState<MarkdownTitleOption[] | null>(null);

  React.useEffect(() => {
    const workspaceId = editorNoteContext.get(editor)?.workspaceId ?? null;
    if (!workspaceId) {
      setNotes([]);
      return;
    }
    let cancelled = false;
    void markdownApi
      .listTitles(workspaceId)
      .then((rows) => {
        if (!cancelled) setNotes(rows);
      })
      .catch(() => {
        if (!cancelled) setNotes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [editor]);

  const createTitle = query.trim();
  const canCreate = createTitle.length > 0 && parseChatTitle(createTitle).ok;
  const matches = React.useMemo(
    () => filterNotes(notes ?? [], query).slice(0, MAX_MATCHES),
    [notes, query],
  );
  const menu = useCaretMenu({
    values: [...matches.map((note) => note.id), ...(canCreate ? [CREATE_VALUE] : [])],
    onChoose: (value) => {
      if (value === CREATE_VALUE) {
        void createLinkedNote(editor, range, createTitle);
        return;
      }
      const note = matches.find((candidate) => candidate.id === value);
      if (note) insertWikilink(editor, range, note.title);
    },
  });
  React.useImperativeHandle(ref, () => ({ onKeyDown: menu.onKeyDown }));
  if (notes === null) return null;

  return (
    <CaretMenu
      aria-label="Link to a note"
      {...menu.props}
      empty={matches.length === 0 ? "No matching notes" : null}
    >
      {matches.length > 0 ? (
        <CaretMenuGroup label="Link to a note">
          {matches.map((note) => (
            <CaretMenuItem
              key={note.id}
              value={note.id}
              icon={StickyNote02Icon}
              hint={note.folderPath || undefined}
            >
              {note.title}
            </CaretMenuItem>
          ))}
        </CaretMenuGroup>
      ) : null}
      {canCreate ? (
        <CaretMenuItem
          value={CREATE_VALUE}
          icon={PlusSignIcon}
          name={`Create ${createTitle}`}
        >{`Create “${createTitle}”`}</CaretMenuItem>
      ) : null}
    </CaretMenu>
  );
}

function filterNotes(notes: readonly MarkdownTitleOption[], query: string): MarkdownTitleOption[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...notes];
  return notes.filter(
    (note) =>
      note.title.toLowerCase().includes(needle) || note.folderPath.toLowerCase().includes(needle),
  );
}

function resolveTitle(
  titles: readonly MarkdownTitleOption[] | undefined,
  target: string,
): MarkdownTitleOption | null {
  if (!titles) return null;
  const key = normalizeWikilinkTitle(target);
  return oldestByItemId(titles.filter((title) => normalizeWikilinkTitle(title.title) === key));
}

function insertWikilink(editor: Editor, range: { from: number; to: number }, title: string): void {
  const target = title.trim();
  if (target.length === 0) return;
  editor
    .chain()
    .focus()
    .insertContentAt(range, [
      { type: "wikilink", attrs: { targetText: target, alias: null } },
      { type: "text", text: " " },
    ])
    .run();
}

async function createLinkedNote(
  editor: Editor,
  range: { from: number; to: number },
  title: string,
): Promise<void> {
  const context = editorNoteContext.get(editor);
  const parsed = parseChatTitle(title);
  if (!context?.workspaceId || !parsed.ok) return;
  try {
    const created = await markdownApi.create(context.workspaceId, parsed.value, context.folderId);
    void queryClient.invalidateQueries({ queryKey: queryKeys.chatTree.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
    insertWikilink(editor, range, created.title);
  } catch (error) {
    toastManager.add({
      type: "error",
      title: "Note could not be created",
      description: error instanceof Error ? error.message : "The note could not be created.",
    });
  }
}

export function openNoteBeside(itemId: string): void {
  const { tabs, activeTabId, openTab, splitPane } = useWorkspaceStore.getState();
  const tab = tabs.find((candidate) => candidate.id === activeTabId);
  if (!tab) {
    openTab({ type: "markdown", itemId });
    return;
  }
  splitPane(tab.id, tab.focusedPaneId, itemId, "markdown", "right");
}
