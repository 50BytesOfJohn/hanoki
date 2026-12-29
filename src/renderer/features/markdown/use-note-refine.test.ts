// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/stores/system-store", () => ({
  selectAiServerPort: () => 1,
  useSystemStore: (select: () => number) => select(),
}));

const toasts = vi.hoisted(() => ({ add: vi.fn(() => "toast"), close: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toastManager: toasts }));

const { useNoteRefine } = await import("./use-note-refine");

const preset = { id: "grammar", name: "Fix grammar", instructions: "Fix it." };
const fetchMock = vi.fn();
let answer: (response: Response) => void;

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(
    (_url: string, { signal }: RequestInit) =>
      new Promise((resolve, reject) => {
        answer = resolve;
        signal?.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError")));
      }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** A note whose view has forgotten its undo steps, as after switching views. */
function openNote(start: string) {
  return renderHook(() => {
    const [markdown, setMarkdown] = React.useState(start);
    const text = React.useRef(start);
    const replace = (next: string) => {
      text.current = next;
      setMarkdown(next);
    };
    const refine = useNoteRefine("note", markdown, {
      read: () => text.current,
      replace,
      undo: () => {},
    });
    return { markdown, replace, refine };
  }).result;
}

const reply = (markdown: string) => act(async () => answer(Response.json({ markdown })));

it("replaces the note, keeps how it ended, and undoes until the note changes again", async () => {
  const note = openNote("teh cat\n");
  act(() => void note.current.refine.run(preset));
  expect(note.current.refine.state).toEqual({ status: "running", id: "grammar" });
  await reply("the cat");
  await waitFor(() => expect(note.current.markdown).toBe("the cat\n"));
  expect(note.current.refine.canUndo).toBe(true);
  expect(toasts.add).toHaveBeenCalledWith(expect.objectContaining({ title: "Changes applied" }));
  expect(toasts.close).not.toHaveBeenCalled();

  act(() => note.current.refine.undo());
  expect(toasts.close).toHaveBeenCalledTimes(1);
  expect(note.current.markdown).toBe("teh cat\n");
  expect(note.current.refine.canUndo).toBe(false);

  act(() => void note.current.refine.run(preset));
  await reply("the cat");
  act(() => note.current.replace("the cat sat"));
  expect(toasts.close).toHaveBeenCalledTimes(2);
  expect(note.current.refine.canUndo).toBe(false);
});

it("leaves the note alone when it changed while waiting", async () => {
  const note = openNote("teh cat");
  act(() => void note.current.refine.run(preset));
  act(() => note.current.replace("teh cat sat"));
  await reply("the cat");
  expect(note.current.markdown).toBe("teh cat sat");
  expect(note.current.refine.state.status).toBe("idle");
  expect(toasts.add).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", title: "Fix grammar failed" }),
  );
});

it("says so when there is nothing to change, and shows what went wrong", async () => {
  const note = openNote("the cat\n");
  act(() => void note.current.refine.run(preset));
  await reply("the cat");
  expect(toasts.add).toHaveBeenLastCalledWith(
    expect.objectContaining({ title: "Nothing to change" }),
  );

  act(() => void note.current.refine.run(preset));
  await act(async () => answer(new Response("No credit.", { status: 502 })));
  expect(toasts.add).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: "error", description: "No credit." }),
  );
});

it("stops, and can start again", async () => {
  const note = openNote("teh cat");
  act(() => void note.current.refine.run(preset));
  await act(async () => note.current.refine.stop());
  expect(toasts.add).not.toHaveBeenCalled();
  expect(note.current.refine.state.status).toBe("idle");
  act(() => void note.current.refine.run(preset));
  await reply("the cat");
  expect(note.current.markdown).toBe("the cat");
});
