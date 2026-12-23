import * as React from "react";
import { MAX_ATTACHMENTS_PER_MESSAGE, type ChatAttachment } from "@shared/chat/attachments";
import { MAX_ATTACHMENT_BYTES } from "@shared/chat/attachments";

import { attachmentsApi } from "@/api/attachments";
import { toastManager } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/features/workspace/store";
import { readFileForAttachment } from "./read-file";

const NO_ATTACHMENTS: ChatAttachment[] = [];

interface PendingFile {
  key: string;
  name: string;
}

/**
 * The files on a message being written. They are saved with the draft of `ownerId` (a chat or a new
 * tab), except while `edit` holds those of a queued message open in the composer.
 */
export function useComposerAttachments(ownerId: string) {
  const saved = useWorkspaceStore((state) => state.chatDraftAttachments[ownerId]) ?? NO_ATTACHMENTS;
  const [edited, setEdited] = React.useState<ChatAttachment[] | null>(null);
  const editedRef = React.useRef(edited);
  const [pending, setPending] = React.useState<PendingFile[]>([]);
  const pendingCountRef = React.useRef(0);

  const setEdit = React.useCallback((attachments: ChatAttachment[] | null) => {
    editedRef.current = attachments;
    setEdited(attachments);
  }, []);

  const get = React.useCallback(
    () =>
      editedRef.current ??
      useWorkspaceStore.getState().chatDraftAttachments[ownerId] ??
      NO_ATTACHMENTS,
    [ownerId],
  );

  const set = React.useCallback(
    (attachments: ChatAttachment[]) => {
      if (editedRef.current) setEdit(attachments);
      else useWorkspaceStore.getState().setChatDraftAttachments(ownerId, attachments);
    },
    [ownerId, setEdit],
  );

  const add = React.useCallback(
    async (files: readonly File[]) => {
      const room = MAX_ATTACHMENTS_PER_MESSAGE - get().length - pendingCountRef.current;
      const accepted = files.slice(0, Math.max(0, room));
      if (accepted.length < files.length) {
        toastManager.add({
          type: "error",
          title: `A message can have up to ${MAX_ATTACHMENTS_PER_MESSAGE} files`,
        });
      }
      if (accepted.length === 0) return;

      const batch = accepted.map((file) => ({ key: crypto.randomUUID(), name: file.name }));
      pendingCountRef.current += batch.length;
      setPending((current) => [...current, ...batch]);
      useWorkspaceStore.getState().keepItem(ownerId);
      // One at a time, so they stay in order and a pile of big files doesn't fill the memory.
      for (const [index, file] of accepted.entries()) {
        try {
          if (file.size > MAX_ATTACHMENT_BYTES) {
            throw new Error(
              `“${file.name}” is larger than ${MAX_ATTACHMENT_BYTES / 1024 ** 2} MB.`,
            );
          }
          const attachment = await attachmentsApi.importAttachment(
            file.name,
            await readFileForAttachment(file),
          );
          const current = get();
          if (!current.some(({ url }) => url === attachment.url)) set([...current, attachment]);
        } catch (error) {
          toastManager.add({
            type: "error",
            title: "The file wasn't added",
            description: getMessage(error),
          });
        } finally {
          pendingCountRef.current -= 1;
          setPending((current) => current.filter(({ key }) => key !== batch[index]!.key));
        }
      }
    },
    [get, ownerId, set],
  );

  const remove = React.useCallback(
    (url: string) => set(get().filter((attachment) => attachment.url !== url)),
    [get, set],
  );

  return {
    attachments: edited ?? saved,
    /** Files still being read. A message waits for them. */
    pending,
    add,
    remove,
    clear: React.useCallback(() => set([]), [set]),
    /** Shows a queued message's files instead of the draft's; null goes back to the draft. */
    setEdit,
  };
}

export type ComposerAttachments = ReturnType<typeof useComposerAttachments>;

/** Electron puts the channel and the error's name before what the main process said. */
function getMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/^Error invoking remote method '[^']*': (\w*Error: )?/, "");
}
