import { mergeAttributes } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";

const WIDTH_IN_ALT = /^([\s\S]*)\|(\d{2,4})$/;

/**
 * A picture in a note. Its width is kept the way Obsidian writes it, `![alt|320](src)`, so the
 * note stays plain Markdown; its title is shown as a caption.
 */
export const NoteImage = Image.extend({
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: {
        default: null,
        parseHTML: (element) => toWidth(element.getAttribute("width")),
      },
    };
  },

  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)];
  },

  parseMarkdown: (token, helpers) => {
    const text = typeof token.text === "string" ? token.text : "";
    const [, alt = text, width = null] = WIDTH_IN_ALT.exec(text) ?? [];
    return helpers.createNode("image", {
      src: token.href,
      title: token.title || null,
      alt,
      width: toWidth(width),
    });
  },

  renderMarkdown: (node) => {
    const { src, alt, title, width } = node.attrs ?? {};
    const label = `${escapeLabel(String(alt ?? ""))}${width ? `|${width}` : ""}`;
    const caption = title ? ` "${String(title).replace(/["\\]/g, "\\$&")}"` : "";
    return `![${label}](${toMarkdownUrl(String(src ?? ""))}${caption})`;
  },
}).configure({ inline: true, allowBase64: true });

function toWidth(value: string | null): number | null {
  const width = Number.parseInt(value ?? "", 10);
  return width >= 10 && width <= 9999 ? width : null;
}

export function escapeLabel(text: string): string {
  return text.replace(/\s+/g, " ").replace(/[[\]\\]/g, "\\$&");
}

function toMarkdownUrl(url: string): string {
  return /[\s()]/.test(url) ? `<${url.replace(/[<>\n]/g, encodeURIComponent)}>` : url;
}
