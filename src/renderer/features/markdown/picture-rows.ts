import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const rowsKey = new PluginKey<DecorationSet>("notePictureRows");

/** Marks lines that hold only pictures, which sit side by side instead of running with text. */
export const PictureRows = Extension.create({
  name: "notePictureRows",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: rowsKey,
        state: {
          init: (_config, { doc }) => findRows(doc),
          apply: (tr, previous) => (tr.docChanged ? findRows(tr.doc) : previous),
        },
        props: { decorations: (state) => rowsKey.getState(state) },
      }),
    ];
  },
});

function findRows(doc: ProseMirrorNode): DecorationSet {
  const rows: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "paragraph") return !node.isTextblock;
    let pictures = 0;
    let hasOther = false;
    node.forEach((child) => {
      if (child.type.name === "image") pictures += 1;
      else if (child.type.name !== "hardBreak" && child.text?.trim() !== "") hasOther = true;
    });
    if (pictures > 0 && !hasOther) {
      rows.push(
        Decoration.node(pos, pos + node.nodeSize, {
          "data-pictures": pictures > 1 ? "many" : "one",
        }),
      );
    }
    return false;
  });
  return DecorationSet.create(doc, rows);
}
