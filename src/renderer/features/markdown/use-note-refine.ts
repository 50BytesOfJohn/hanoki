import * as React from "react";
import type { RefinePreset, RefineRequest, RefineResponse } from "@shared/sumi/refine";

import { toastManager } from "@/components/ui/toast";
import { modShortcut } from "@/lib/platform";
import { selectAiServerPort, useSystemStore } from "@/stores/system-store";

/** How the open view, rich text or source, changes the note so that its own undo knows of it. */
export interface NoteWriter {
  read: () => string;
  replace: (markdown: string) => void;
  undo: () => void;
}

type RefineState =
  | { status: "idle" }
  | { status: "running"; id: string }
  | { status: "done"; before: string; after: string };

export interface NoteRefine {
  state: RefineState;
  isReady: boolean;
  /** While the note is still as the last preset left it. */
  canUndo: boolean;
  run: (preset: RefinePreset) => Promise<void>;
  stop: () => void;
  undo: () => void;
}

const TOAST_TIMEOUT_MS = 5_000;
/** Longer, to read the note before deciding. */
const UNDO_TOAST_TIMEOUT_MS = 10_000;

const IDLE: RefineState = { status: "idle" };

/**
 * Runs one preset at a time on a note, and says what came of it in a notification. Kept by its
 * pane, so it goes on with the sidebar closed.
 */
export function useNoteRefine(
  itemId: string,
  markdown: string | null,
  writer: NoteWriter,
): NoteRefine {
  const port = useSystemStore(selectAiServerPort);
  const [state, setState] = React.useState<RefineState>(IDLE);
  const controller = React.useRef<AbortController | null>(null);
  // The note and its view as they are when the reply arrives, not when it was asked for.
  const latest = React.useRef({ markdown, writer });
  React.useLayoutEffect(() => {
    latest.current = { markdown, writer };
  });

  React.useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
      setState(IDLE);
    },
    [itemId],
  );

  const undoToast = React.useRef<string | null>(null);

  const run = async ({ id, name }: RefinePreset) => {
    if (controller.current || !port || !markdown?.trim()) return;
    const own = new AbortController();
    controller.current = own;
    const finish = (next: RefineState) => {
      if (controller.current !== own) return;
      controller.current = null;
      setState(next);
    };
    setState({ status: "running", id });

    try {
      const refined = await requestRefine(port, { markdown, presetId: id }, own.signal);
      if (own.signal.aborted) return;
      const { writer: view, markdown: current } = latest.current;
      if (current !== markdown) {
        throw new Error("The note changed in the meantime, so nothing was replaced.");
      }
      if (refined.trim() === markdown.trim()) {
        finish(IDLE);
        toastManager.add({ type: "info", title: "Nothing to change", timeout: TOAST_TIMEOUT_MS });
        return;
      }

      const ending = /\s*$/.exec(markdown)?.[0] ?? "";
      view.replace(refined.trim() + ending);
      finish({ status: "done", before: markdown, after: view.read() });
      undoToast.current = toastManager.add({
        type: "success",
        title: "Changes applied",
        description: `Press ${modShortcut("Z")} to undo.`,
        timeout: UNDO_TOAST_TIMEOUT_MS,
        actionProps: { children: "Undo", onClick: () => latestUndo.current() },
      });
    } catch (error) {
      finish(IDLE);
      if (own.signal.aborted) return;
      toastManager.add({
        type: "error",
        title: `${name} failed`,
        description: error instanceof Error ? error.message : "That didn't work.",
        timeout: TOAST_TIMEOUT_MS,
      });
    }
  };

  const canUndo = state.status === "done" && state.after === markdown;
  const undo = () => {
    if (state.status !== "done" || !canUndo) return;
    writer.undo();
    // Switching between rich text and source forgets the steps; the text is still known.
    if (writer.read() !== state.before) writer.replace(state.before);
    setState(IDLE);
  };

  const latestUndo = React.useRef(undo);
  React.useLayoutEffect(() => {
    latestUndo.current = undo;
  });

  // The offer goes as soon as it no longer holds: undone, edited, run again or closed.
  React.useEffect(() => {
    if (!canUndo) return;
    return () => {
      if (undoToast.current) toastManager.close(undoToast.current);
      undoToast.current = null;
    };
  }, [canUndo]);

  return {
    state,
    isReady: Boolean(port && markdown?.trim()),
    canUndo,
    run,
    stop: () => {
      controller.current?.abort();
      controller.current = null;
      setState(IDLE);
    },
    undo,
  };
}

async function requestRefine(
  port: number,
  request: RefineRequest,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch(`http://127.0.0.1:${port}/api/sumi/refine`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok) throw new Error((await response.text()).trim() || "That didn't work.");
  const { markdown }: RefineResponse = await response.json();
  return markdown;
}
