import {
  createChange,
  createReorder,
  definePrimitive,
  elements,
  type ChangeDetails,
  type ReorderDraft,
  type ReorderReason,
} from "@ui-sdk/core";

import { glide } from "../lib/glide";

type ReorderListOptions = {
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[], details: ChangeDetails<ReorderReason>) => void;
};

// A list whose items are controls of their own (a menu's choices, a sidebar's rows). Space and
// Enter stay theirs, so the keyboard moves the focused item with Alt and an arrow.
const reorderList = definePrimitive({
  name: "reorder",
  options: { value: "list", defaultValue: "list", onValueChange: "callback" },
  controlled: ["value"],
  state: (options: ReorderListOptions) => ({
    value: options.value ?? options.defaultValue ?? [],
    moving: null as ReorderDraft | null,
  }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  api: (context) => {
    const change = createChange(context);
    const reorder = createReorder(context, {
      slot: "item",
      key: "value",
      draft: "moving",
      set: (value, details) => change("value", value, details),
      step: (commit) => glide(() => elements(context, "item"), commit),
    });
    return {
      reorder,
      keydown(event: KeyboardEvent, key: string) {
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (!step) return;
        // The list around it (a menu) would move the focus instead.
        event.preventDefault();
        event.stopPropagation();
        const order = reorder.order(context.store.get());
        const index = order.indexOf(key) + step;
        if (index < 0 || index >= order.length || !reorder.grab(key)) return;
        reorder.moveTo(index);
        reorder.drop(event);
      },
    };
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, { api, key }) => ({
        "data-dragging": api.reorder.dragging(state, key) ? "" : undefined,
      }),
      on: {
        keydown: (event, { api, key }) => api.keydown(event, key),
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
  }),
});

export { reorderList, type ReorderListOptions };
