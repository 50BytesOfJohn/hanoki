import {
  getAttachmentName,
  getAttachmentParts,
  type ChatAttachment,
} from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";

export interface ChatFile extends ChatAttachment {
  /** The newest message with the file, one on your branch before any other. */
  messageId: string;
  onBranch: boolean;
}

/**
 * The files on a chat's messages, newest first, each once however often it was sent. `branch` is
 * live and can be ahead of `all`, which is read from the database and spans every branch.
 */
export function collectChatFiles(
  branch: readonly HanokiUiMessage[],
  all: readonly HanokiUiMessage[] = [],
): ChatFile[] {
  const branchIds = new Set(branch.map((message) => message.id));
  const savedIds = new Set(all.map((message) => message.id));
  const messages = [...all, ...branch.filter((message) => !savedIds.has(message.id))];
  const files = new Map<string, ChatFile>();

  for (const message of messages.reverse()) {
    const onBranch = branchIds.has(message.id);
    for (const part of getAttachmentParts(message)) {
      const known = files.get(part.url);
      if (known && (known.onBranch || !onBranch)) continue;
      // Setting a known file again keeps its place in the list.
      files.set(part.url, {
        url: part.url,
        mediaType: part.mediaType,
        filename: getAttachmentName(part),
        messageId: message.id,
        onBranch,
      });
    }
  }
  return [...files.values()];
}
