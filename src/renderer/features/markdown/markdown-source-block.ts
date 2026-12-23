import { Node, mergeAttributes } from "@tiptap/core";

export const MARKDOWN_SOURCE_NODE = "markdownSource";

/** Markdown the rich text editor has no way to show, kept and edited as its source. */
export const MarkdownSourceBlock = Node.create({
  name: MARKDOWN_SOURCE_NODE,
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,

  parseHTML() {
    // Ahead of the code block, which claims every <pre>.
    return [{ tag: "pre[data-markdown-source]", preserveWhitespace: "full", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["pre", mergeAttributes(HTMLAttributes, { "data-markdown-source": "" }), 0];
  },
});
