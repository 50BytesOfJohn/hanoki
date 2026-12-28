import {
  ArrowUp02Icon,
  Attachment01Icon,
  Cancel01Icon,
  PencilEdit01Icon,
} from "@hugeicons/core-free-icons";

import { Button } from "@hanoki/ui/components/button";
import { SheetQueue, SheetQueueItem } from "@hanoki/ui/components/sheet";
import type { ChatQueue } from "@/stores/chat-queue";

interface ChatMessageQueueProps {
  queue: ChatQueue;
  isBusy: boolean;
  /** Why the queue can't send yet even though nothing is generating. */
  blockReason: string | null;
  onSendNow: (id: string) => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  onResume: () => void;
}

const PAUSE_LABELS = {
  stopped: "Paused because you stopped the reply",
  error: "Paused because the reply failed",
} as const;

/**
 * Messages waiting for the current reply, inside the composer at the top (DECISIONS.md,
 * Composer): “Next” and “Then”, with Send now, Edit and Remove on hover.
 */
export function ChatMessageQueue({
  queue,
  isBusy,
  blockReason,
  onSendNow,
  onEdit,
  onRemove,
  onResume,
}: ChatMessageQueueProps) {
  if (queue.items.length === 0) {
    return null;
  }

  const status = queue.pausedBy ? PAUSE_LABELS[queue.pausedBy] : !isBusy ? blockReason : null;

  return (
    <SheetQueue
      aria-label="Queued messages"
      status={status}
      action={
        queue.pausedBy ? (
          <Button type="button" variant="ghost" size="s" onClick={onResume}>
            Resume
          </Button>
        ) : null
      }
    >
      {queue.items.map((item, index) => {
        const isEditing = queue.editingId === item.id;
        return (
          <SheetQueueItem
            key={item.id}
            label={index === 0 ? "Next" : "Then"}
            icon={item.attachments.length > 0 ? Attachment01Icon : undefined}
            iconLabel="Has files"
            current={isEditing}
            actions={
              isEditing ? (
                <span className="pe-2 text-hk-label text-hk-muted">Editing</span>
              ) : (
                <>
                  <Button
                    size="s"
                    icon={ArrowUp02Icon}
                    label={isBusy ? "Send now (stops the current reply)" : "Send now"}
                    onClick={() => onSendNow(item.id)}
                  />
                  <Button
                    size="s"
                    icon={PencilEdit01Icon}
                    label="Edit"
                    onClick={() => onEdit(item.id)}
                  />
                  <Button
                    size="s"
                    icon={Cancel01Icon}
                    label="Remove"
                    onClick={() => onRemove(item.id)}
                  />
                </>
              )
            }
          >
            {item.preview}
          </SheetQueueItem>
        );
      })}
    </SheetQueue>
  );
}
