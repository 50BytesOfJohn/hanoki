import * as React from "react";
import type { Editor } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { HardBreak } from "@tiptap/extension-hard-break";
import type { MentionNodeAttrs } from "@tiptap/extension-mention";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import { UndoRedo } from "@tiptap/extensions";
import { PluginKey } from "@tiptap/pm/state";
import { EditorContent, ReactRenderer, useEditor } from "@tiptap/react";
import type { SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";

import { cn } from "cn";
import { parseTiptapDocument, type TiptapDocument } from "@shared/tiptap/document";
import { createMessageTiptapExtensions } from "@shared/tiptap/extensions";
import { TIPTAP_MESSAGE_PROSE_CLASS } from "./tiptap-message-content";
import {
  AtMentionList,
  itemMentionContent,
  mentionBridge,
  type MentionPickerHandle,
} from "./mention-context";
import { useIsActiveChatPane } from "./chat-pane-context";
import { createEditorMention } from "./mention-node";
import type { ChatFormSubmitBehavior } from "@shared/ipc";

const toolSuggestionPluginKey = new PluginKey("hanoki-tool-mention");

const toolSuggestion: Omit<SuggestionOptions<{ id: string }, MentionNodeAttrs>, "editor"> = {
  char: "@",
  pluginKey: toolSuggestionPluginKey,
  placement: "top-start",
  offset: { mainAxis: 8 },
  items: () => [{ id: "mention" }],
  render: () => {
    let component: ReactRenderer<
      MentionPickerHandle,
      SuggestionProps<{ id: string }, MentionNodeAttrs>
    > | null = null;
    let unmount: (() => void) | null = null;

    return {
      onStart(props) {
        component = new ReactRenderer(AtMentionList, {
          editor: props.editor,
          props,
        });
        unmount = props.mount(component.element);
      },
      onUpdate(props) {
        component?.updateProps(props);
      },
      onKeyDown(props) {
        if (props.event.key === "Escape") {
          return false;
        }
        return component?.ref?.onKeyDown(props) ?? false;
      },
      onExit() {
        unmount?.();
        component?.destroy();
        unmount = null;
        component = null;
      },
    };
  },
};

const composerExtensions = [
  Document,
  Paragraph,
  Text,
  HardBreak,
  UndoRedo,
  createEditorMention(toolSuggestion),
];

interface ChatComposerEditorProps {
  document: TiptapDocument;
  disabled: boolean;
  submitBehavior: ChatFormSubmitBehavior;
  workspaceId: string | null;
  onChange: (document: TiptapDocument) => void;
  onSubmit: () => boolean;
  /** Keys the composer leaves alone; return true to claim one. Not called while a picker is open. */
  onKeyDown?: (event: KeyboardEvent, editor: { isEmpty: boolean }) => boolean;
  placeholder?: string;
  ref?: React.Ref<Editor | null>;
}

export function ChatComposerEditor({
  document,
  disabled,
  submitBehavior,
  workspaceId,
  onChange,
  onSubmit,
  onKeyDown,
  placeholder = "Ask anything…",
  ref,
}: ChatComposerEditorProps) {
  const submitBehaviorRef = React.useRef(submitBehavior);
  const onSubmitRef = React.useRef(onSubmit);
  const onKeyDownRef = React.useRef(onKeyDown);
  submitBehaviorRef.current = submitBehavior;
  onSubmitRef.current = onSubmit;
  onKeyDownRef.current = onKeyDown;
  mentionBridge.workspaceId = workspaceId;

  const editor = useEditor({
    extensions: composerExtensions,
    content: document,
    editable: !disabled,
    autofocus: "end",
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        "aria-label": "Chat message",
        "data-slot": "input-group-control",
        class:
          "min-h-[1.75rem] max-h-[24rem] overflow-y-auto whitespace-pre-wrap px-3 py-1 text-[0.9375rem] leading-7 outline-none",
      },
      handleKeyDown: (_view, event) => {
        if (event.isComposing) {
          return false;
        }
        const suggestionState = toolSuggestionPluginKey.getState(_view.state) as
          | { active?: boolean }
          | undefined;
        if (suggestionState?.active) {
          return false;
        }
        const { doc } = _view.state;
        const isEmpty = doc.childCount === 1 && doc.firstChild?.childCount === 0;
        if (onKeyDownRef.current?.(event, { isEmpty })) {
          event.preventDefault();
          return true;
        }
        if (event.key !== "Enter" || event.shiftKey) {
          return false;
        }

        const isModEnter = event.metaKey || event.ctrlKey;
        const shouldSubmit =
          (submitBehaviorRef.current === "enter" && !isModEnter) ||
          (submitBehaviorRef.current === "mod-enter" && isModEnter);

        if (!shouldSubmit) {
          return false;
        }
        return onSubmitRef.current();
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const parsed = parseTiptapDocument(currentEditor.getJSON());
      if (parsed.ok) {
        onChange(parsed.value.document);
      }
    },
  });

  React.useImperativeHandle<Editor | null, Editor | null>(ref, () => editor, [editor]);

  React.useEffect(() => {
    editor?.setEditable(!disabled);
  }, [disabled, editor]);

  // Every tab keeps its composer mounted, so only the one in front may take what a picker inserts.
  const isActivePane = useIsActiveChatPane();
  React.useEffect(() => {
    if (!isActivePane) return;
    mentionBridge.insertItemMention = (item) => {
      editor?.chain().focus().insertContent(itemMentionContent(item)).run();
    };
    mentionBridge.insertToolMention = (tool) => {
      editor
        ?.chain()
        .focus()
        .insertContent([
          { type: "mention", attrs: { id: tool.id, label: tool.label } },
          { type: "text", text: " " },
        ])
        .run();
    };
  }, [editor, isActivePane]);

  React.useEffect(() => {
    if (!editor || JSON.stringify(editor.getJSON()) === JSON.stringify(document)) {
      return;
    }
    editor.commands.setContent(document);
    if (parseTiptapDocument(document).ok && document.content.length === 1) {
      editor.commands.focus("end");
    }
  }, [document, editor]);

  const parsedDocument = parseTiptapDocument(document);
  const isEmpty = !parsedDocument.ok || parsedDocument.value.displayText.length === 0;

  return (
    <div className="relative w-full" data-chat-composer-input="true">
      {isEmpty ? (
        <span className="pointer-events-none absolute inset-x-3 top-1 truncate text-[0.9375rem] leading-7 text-muted-foreground">
          {placeholder}
        </span>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}

interface MessageTiptapEditorProps {
  className?: string;
  document: TiptapDocument;
  onChange: (document: TiptapDocument) => void;
}

export function MessageTiptapEditor({ className, document, onChange }: MessageTiptapEditorProps) {
  const extensions = React.useMemo(
    () =>
      createMessageTiptapExtensions({
        mention: createEditorMention(toolSuggestion),
      }),
    [],
  );
  const editor = useEditor({
    extensions,
    content: document,
    autofocus: "end",
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        "aria-label": "Edit message",
        class: cn(
          TIPTAP_MESSAGE_PROSE_CLASS,
          "min-h-10 whitespace-pre-wrap outline-none",
          className,
        ),
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const parsed = parseTiptapDocument(currentEditor.getJSON());
      if (parsed.ok) {
        onChange(parsed.value.document);
      }
    },
  });

  React.useEffect(() => {
    if (editor && JSON.stringify(editor.getJSON()) !== JSON.stringify(document)) {
      editor.commands.setContent(document);
    }
  }, [document, editor]);

  return <EditorContent editor={editor} />;
}
