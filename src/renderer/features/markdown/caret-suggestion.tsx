import * as React from "react";
import { ReactRenderer } from "@tiptap/react";
import type { SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";

export interface CaretMenuHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

export type CaretMenuComponent = React.ComponentType<
  SuggestionProps & { ref?: React.Ref<CaretMenuHandle> }
>;

/** Shows a menu at the cursor for as long as Tiptap's suggestion lasts. */
export function renderCaretMenu(
  Menu: CaretMenuComponent,
): NonNullable<SuggestionOptions["render"]> {
  return () => {
    let renderer: ReactRenderer<CaretMenuHandle, SuggestionProps> | null = null;
    let unmount: (() => void) | null = null;
    return {
      onStart(props) {
        renderer = new ReactRenderer(Menu, { editor: props.editor, props });
        const element = renderer.element as HTMLElement;
        // It mounts outside the app's frame, and above the page's own bars.
        element.classList.add("font-hk-ui", "text-hk-ui");
        element.style.zIndex = "40";
        unmount = props.mount(element);
      },
      onUpdate: (props) => renderer?.updateProps(props),
      onKeyDown: ({ event }) => renderer?.ref?.onKeyDown(event) ?? false,
      onExit() {
        unmount?.();
        renderer?.destroy();
        unmount = null;
        renderer = null;
      },
    };
  };
}
