import type { HanokiUiMessage, MessageTranslation } from "@shared/chat/message-metadata";
import { serializeTiptapToMarkdown } from "@shared/tiptap/extensions";

/** The message's reply text as Markdown, which is what gets translated. */
export function getMessageTranslationSource(message: Pick<HanokiUiMessage, "parts">): string {
  const blocks: string[] = [];
  for (const part of message.parts) {
    if (part.type === "text") {
      blocks.push(part.text);
    } else if (part.type === "data-tiptap") {
      blocks.push(serializeTiptapToMarkdown(part.data));
    }
  }
  return blocks
    .filter((block) => block.trim().length > 0)
    .join("\n\n")
    .trim();
}

/** Translations made from the message's current text; ones made before an edit are left out. */
export function getCurrentTranslations(
  message: Pick<HanokiUiMessage, "metadata">,
  sourceHash: string,
): Record<string, MessageTranslation> {
  const current: Record<string, MessageTranslation> = {};
  for (const [language, translation] of Object.entries(message.metadata?.translations ?? {})) {
    if (translation.sourceHash === sourceHash && translation.text.length > 0) {
      current[language] = translation;
    }
  }
  return current;
}
