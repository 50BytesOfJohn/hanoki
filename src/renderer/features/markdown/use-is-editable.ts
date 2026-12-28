import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

/** Whether the note is being written or read, for blocks that look different in each. */
export function useIsEditable(editor: Editor): boolean {
  return useEditorState({ editor, selector: ({ editor: current }) => current.isEditable });
}
