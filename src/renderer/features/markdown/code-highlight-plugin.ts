import type { HighlightResult } from "@streamdown/code";
import { CodeBlock } from "@tiptap/extension-code-block";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ReactNodeViewRenderer } from "@tiptap/react";

import { codePlugin, type BundledLanguage } from "@/features/chat/code-highlight";
import { CodeBlockView } from "./code-block-view";

const highlightKey = new PluginKey<DecorationSet>("noteCodeHighlight");

/** Longer blocks stay plain: colouring them again on every letter would slow down writing. */
const MAX_HIGHLIGHTED = 20_000;

/** Colours code with decorations, so the text itself stays plain. */
export const HighlightedCodeBlock = CodeBlock.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockView),

  addProseMirrorPlugins() {
    const parent = this.parent?.() ?? [];
    const { name } = this;
    return [
      ...parent,
      new Plugin<DecorationSet>({
        key: highlightKey,
        state: {
          init: (_config, { doc }) => createDecorations(doc, name),
          apply: (tr, decorations) =>
            tr.docChanged || tr.getMeta(highlightKey)
              ? createDecorations(tr.doc, name)
              : decorations,
        },
        props: { decorations: (state) => highlightKey.getState(state) },
        // Grammars load when a language is first used; the page is coloured once they have.
        view: (view) => {
          const refresh = () => {
            if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(highlightKey, true));
          };
          listeners.add(refresh);
          return { destroy: () => listeners.delete(refresh) };
        },
      }),
    ];
  },
});

const listeners = new Set<() => void>();
const results = new WeakMap<ProseMirrorNode, HighlightResult | "waiting">();

function createDecorations(doc: ProseMirrorNode, name: string): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== name) return !node.isTextblock;
    const result = highlight(node);
    if (!result) return false;
    let from = pos + 1;
    for (const line of result.tokens) {
      for (const token of line) {
        const to = from + token.content.length;
        const color = token.htmlStyle?.["color"] ?? token.color;
        if (color && token.content.trim()) {
          decorations.push(Decoration.inline(from, to, { style: `color:${color}` }));
        }
        from = to;
      }
      from += 1;
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

/** ProseMirror keeps the same node until it is edited, so each version is coloured once. */
function highlight(node: ProseMirrorNode): HighlightResult | null {
  const known = results.get(node);
  if (known) return known === "waiting" ? null : known;
  const language = String(node.attrs["language"] ?? "").toLowerCase() as BundledLanguage;
  const code = node.textContent;
  if (!language || code.length > MAX_HIGHLIGHTED || !codePlugin.supportsLanguage(language)) {
    return null;
  }
  results.set(node, "waiting");
  const result = codePlugin.highlight(
    { code, language, themes: codePlugin.getThemes() },
    (loaded) => {
      results.set(node, loaded);
      for (const refresh of listeners) refresh();
    },
  );
  if (!result) return null;
  results.set(node, result);
  return result;
}
