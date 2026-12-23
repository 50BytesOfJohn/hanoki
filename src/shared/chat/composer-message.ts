import {
  createTiptapMessageParts,
  parseTiptapDocument,
  type TiptapDocument,
} from "../tiptap/document";
import { toFileParts, type ChatAttachment } from "./attachments";
import type { HanokiUiMessage } from "./message-metadata";

/** The parts of a message as sent: files first, so a model reads them before what is asked. */
export function createComposerMessageParts(
  document: TiptapDocument,
  attachments: readonly ChatAttachment[] = [],
): HanokiUiMessage["parts"] {
  const parsed = parseTiptapDocument(document);
  const hasText = parsed.ok && parsed.value.displayText.trim().length > 0;
  return [
    ...toFileParts(attachments),
    ...(hasText || attachments.length === 0 ? createTiptapMessageParts(document) : []),
  ];
}
