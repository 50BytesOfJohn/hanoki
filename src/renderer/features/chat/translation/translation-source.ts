import type { HanokiUiMessage, MessageTranslation } from "@shared/chat/message-metadata";
import { getMessageMarkdown } from "@shared/tiptap/extensions";

/** The message's reply text as Markdown, which is what gets translated. */
export function getMessageTranslationSource(message: Pick<HanokiUiMessage, "parts">): string {
  return getMessageMarkdown(message);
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
