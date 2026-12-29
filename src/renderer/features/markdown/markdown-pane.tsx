import * as React from "react";
import type { Editor } from "@tiptap/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAsyncDebouncer } from "@tanstack/react-pacer";
import { StickyNote03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "cn";
import type { ItemInfo, MarkdownInfo } from "@shared/ipc";
import { DEFAULT_MARKDOWN_TITLE } from "@shared/markdown/title-source";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toastManager } from "@/components/ui/toast";
import { markdownApi } from "@/api/markdown";
import { generateSumiItemTitle } from "@/features/items/sumi-item-title-generation";
import { useFlushMarkdownContent } from "@/mutations/markdown";
import { registerMarkdownSaver } from "./markdown-session";
import { MarkdownEditor } from "./note-editor";
import { SourceFind, useNoteFind } from "./note-find-bar";
import { editNoteMarkdown, getNoteMarkdown } from "./note-markdown";
import { NoteSidebarSlot } from "./note-sidebar";
import { NoteStatusSlot } from "./note-status";
import { useNoteRefine, type NoteWriter } from "./use-note-refine";
import { findChangedRange, replaceTextUndoably } from "@/features/sumi/grammar-fix-text-control";
import { mayTakeFocus, useWorkspaceStore } from "@/features/workspace/store";
import { getItemQueryOptions } from "@/queries/items";
import { queryKeys } from "@/queries/keys";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { selectAiServerPort, useSystemStore } from "@/stores/system-store";

import {
  isMarkdownMode,
  MARKDOWN_MODE_IDS,
  MARKDOWN_MODES,
  MarkdownPaneProvider,
  useMarkdownPane,
  type MarkdownMode,
} from "./markdown-pane-context";

export {
  isMarkdownMode,
  MARKDOWN_MODE_IDS,
  MARKDOWN_MODES,
  MarkdownPaneProvider,
  useMarkdownPane,
  type MarkdownMode,
};

function isMarkdownInfo(item: ItemInfo | undefined): item is MarkdownInfo {
  return item?.type === "markdown";
}

interface LoadedMarkdownDocument {
  itemId: string;
  markdown: string;
}

export function MarkdownPane({ itemId, paneId }: { itemId: string; paneId: string }) {
  const { mode, setMode } = useMarkdownPane();
  const { data: item, error } = useQuery(getItemQueryOptions(itemId));
  const queryClient = useQueryClient();
  const { data: sumiSettings } = useQuery(sumiSettingsQueryOptions);
  const port = useSystemStore(selectAiServerPort);
  const paneRef = React.useRef<HTMLDivElement>(null);
  const sourceRef = React.useRef<HTMLTextAreaElement>(null);
  const editorRef = React.useRef<Editor | null>(null);
  const setEditor = React.useCallback((editor: Editor | null) => {
    editorRef.current = editor;
  }, []);
  const find = useNoteFind(paneId, paneRef);
  const flushContent = useFlushMarkdownContent();
  const [document, setDocument] = React.useState<LoadedMarkdownDocument | null>(null);
  const loadedItemIdRef = React.useRef<string | null>(null);
  const startedEmptyRef = React.useRef(false);
  const autoTitleRequestedRef = React.useRef(false);

  const markdownItem = isMarkdownInfo(item) ? item : null;

  React.useEffect(() => {
    if (!markdownItem || loadedItemIdRef.current === markdownItem.id) return;
    loadedItemIdRef.current = markdownItem.id;
    startedEmptyRef.current = markdownItem.data.markdown.trim().length === 0;
    setDocument({ itemId: markdownItem.id, markdown: markdownItem.data.markdown });
  }, [markdownItem]);

  React.useEffect(
    () => () => {
      void markdownApi.flushContent(itemId).catch((flushError) => {
        console.error(`[markdown] Failed to flush item "${itemId}" during pane close.`, flushError);
      });
    },
    [itemId],
  );

  const saver = useAsyncDebouncer(
    async (nextMarkdown: string) => {
      await markdownApi.queueContent(itemId, nextMarkdown);
      const saved = await flushContent.mutateAsync({ id: itemId });
      const titleGeneration = sumiSettings?.titleGeneration;
      if (
        startedEmptyRef.current &&
        !autoTitleRequestedRef.current &&
        nextMarkdown.trim() &&
        saved.title === DEFAULT_MARKDOWN_TITLE &&
        titleGeneration?.enabled &&
        titleGeneration.autoGenerate &&
        titleGeneration.model &&
        port
      ) {
        autoTitleRequestedRef.current = true;
        void generateSumiItemTitle({
          apiUrl: `http://127.0.0.1:${port}/api/sumi`,
          itemId: saved.id,
          mode: "auto",
        }).catch((titleError) => {
          toastManager.add({
            type: "error",
            title: "Title generation failed",
            description:
              titleError instanceof Error
                ? titleError.message
                : "Sumi could not generate a Markdown title.",
          });
        });
      }
      return saved;
    },
    {
      wait: 500,
      onError: (saveError) => {
        toastManager.add({
          type: "error",
          title: "Markdown save failed",
          description:
            saveError instanceof Error ? saveError.message : "The document could not be saved.",
        });
      },
      onUnmount: (debouncer) => {
        void debouncer.flush();
      },
    },
  );

  const previousModeRef = React.useRef(mode);
  React.useEffect(() => {
    if (previousModeRef.current !== mode) {
      void saver.flush();
      previousModeRef.current = mode;
    }
  }, [mode, saver]);

  const updateMarkdown = React.useCallback(
    (nextMarkdown: string) => {
      setDocument({ itemId, markdown: nextMarkdown });
      useWorkspaceStore.getState().keepItem(itemId);
      queryClient.setQueryData<MarkdownInfo>(queryKeys.items.byId(itemId), (current) =>
        current ? { ...current, data: { ...current.data, markdown: nextMarkdown } } : current,
      );
      void markdownApi.queueContent(itemId, nextMarkdown).catch((queueError) => {
        console.error(`[markdown] Failed to queue content for item "${itemId}".`, queueError);
      });
      void saver.maybeExecute(nextMarkdown);
    },
    [itemId, queryClient, saver],
  );

  const markdown = document?.itemId === itemId ? document.markdown : null;

  React.useEffect(() => {
    return registerMarkdownSaver(itemId, {
      flush: () => saver.flush(),
      cancel: () => {
        saver.cancel();
      },
      adopt: (nextMarkdown) => {
        setDocument({ itemId, markdown: nextMarkdown });
      },
    });
  }, [itemId, saver]);

  const writer = getNoteWriter({
    source: mode === "source" ? sourceRef : null,
    editor: editorRef,
    onReadingChange: updateMarkdown,
  });
  const refine = useNoteRefine(itemId, markdown, writer);

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-sm text-destructive">
        {error instanceof Error ? error.message : "The Markdown document could not be loaded."}
      </div>
    );
  }
  if (!markdownItem || markdown === null) return <div className="flex-1" />;

  return (
    <div ref={paneRef} className="flex min-h-0 flex-1 flex-col">
      {/* Isolated, so what floats over the text stays under the page's head. The source scrolls in
          its own field, which goes under the head instead. */}
      <div
        data-note-scroll
        className={cn(
          "isolate min-h-0 flex-1 overflow-auto",
          mode !== "source" && "hk-under-head scroll-pt-12 pt-(--hk-head-h)",
        )}
      >
        {mode === "source" ? (
          <div className="flex h-full flex-col">
            {find.isOpen ? (
              <div className="px-16 pt-14 -mb-14">
                <SourceFind source={sourceRef} markdown={markdown} find={find} />
              </div>
            ) : null}
            <textarea
              ref={sourceRef}
              autoFocus={mayTakeFocus(itemId)}
              aria-label="Markdown source"
              spellCheck
              value={markdown}
              placeholder="Write Markdown…"
              onChange={(event) => updateMarkdown(event.target.value)}
              onBlur={() => void saver.flush()}
              className="hk-under-head min-h-0 w-full flex-1 resize-none bg-transparent px-6 pt-13 pb-4 font-mono text-[13px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/60"
            />
          </div>
        ) : markdown.trim() || mode === "rich-text" ? (
          <MarkdownEditor
            itemId={itemId}
            workspaceId={markdownItem.workspaceId}
            folderId={markdownItem.folderId}
            markdown={markdown}
            editable={mode === "rich-text"}
            find={find}
            onEditor={setEditor}
            onChange={updateMarkdown}
            onBlur={() => void saver.flush()}
          />
        ) : (
          <Empty className="h-full rounded-none border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={StickyNote03Icon} />
              </EmptyMedia>
              <EmptyTitle>Start this document</EmptyTitle>
              <EmptyDescription>
                Write formatted text or switch to Markdown source when you need exact syntax.
              </EmptyDescription>
            </EmptyHeader>
            <Button size="sm" onClick={() => setMode("rich-text")}>
              Edit document
            </Button>
          </Empty>
        )}
      </div>
      <NoteSidebarSlot itemId={itemId} paneId={paneId} refine={refine} />
      <NoteStatusSlot note={markdownItem} markdown={markdown} paneId={paneId} />
    </div>
  );
}

/** Changes the note in the view that is open, through that view's own undo. */
function getNoteWriter({
  source,
  editor,
  onReadingChange,
}: {
  source: React.RefObject<HTMLTextAreaElement | null> | null;
  editor: React.RefObject<Editor | null>;
  /** The preview's editor doesn't report changes itself. */
  onReadingChange: (markdown: string) => void;
}): NoteWriter {
  if (source) {
    const getField = () => {
      if (!source.current) throw new Error("The note isn't open.");
      return source.current;
    };
    return {
      read: () => getField().value,
      replace: (markdown) => {
        const field = getField();
        const { start, sourceEnd, nextEnd } = findChangedRange(field.value, markdown);
        if (!replaceTextUndoably(field, start, sourceEnd, markdown.slice(start, nextEnd))) {
          throw new Error("The note couldn't be changed.");
        }
      },
      undo: () => {
        getField().focus({ preventScroll: true });
        document.execCommand("undo");
      },
    };
  }

  const change = (edit: (editor: Editor) => void) => {
    if (!editor.current) throw new Error("The note isn't open.");
    edit(editor.current);
    if (!editor.current.isEditable) onReadingChange(getNoteMarkdown(editor.current));
  };
  return {
    read: () => (editor.current ? getNoteMarkdown(editor.current) : ""),
    replace: (markdown) => change((current) => editNoteMarkdown(current, markdown)),
    undo: () => change((current) => current.commands.undo()),
  };
}
