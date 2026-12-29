import * as React from "react";
import type { Editor } from "@tiptap/core";
import { BubbleMenu, type BubbleMenuProps } from "@tiptap/react/menus";

/** Room kept around what floats over a note. The page's head covers the top 36 px. */
export const FLOATING_PADDING = { top: 48, right: 12, bottom: 12, left: 12 };

/** Tools that float over the page. Tiptap places them before their buttons are drawn, so they are
    placed again whenever they, or the page, change size. Without that they run off its edge. */
export function NoteMenu({
  editor,
  pluginKey,
  ...props
}: BubbleMenuProps & { editor: Editor; pluginKey: string }) {
  const menu = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (editor.isDestroyed || !element.isConnected) return;
      editor.view.dispatch(editor.state.tr.setMeta(pluginKey, "updatePosition"));
    });
    observer.observe(element);
    observer.observe(editor.view.dom);
    return () => observer.disconnect();
  }, [editor, pluginKey]);

  return <BubbleMenu ref={menu} editor={editor} pluginKey={pluginKey} {...props} />;
}
