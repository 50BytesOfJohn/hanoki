import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useUpdateChatSettings } from "@/mutations/chats";
import { getChatQueryOptions } from "@/queries/chats";

interface PickedWorkflows {
  /** The workflow each chat had picked while it was switched off, so switching on brings it back. */
  byChat: Record<string, string>;
  setPicked: (chatId: string, workflowId: string) => void;
}

const usePickedWorkflows = create<PickedWorkflows>()(
  persist(
    (set) => ({
      byChat: {},
      setPicked: (chatId, workflowId) =>
        set((state) => ({ byChat: { ...state.byChat, [chatId]: workflowId } })),
    }),
    { name: "chat-picked-workflows", version: 1 },
  ),
);

export interface ChatWorkflowChoice {
  /** The workflow shown for the chat: the one it runs, else the one it had while off. */
  pickedId: string | null;
  /** New replies run through `pickedId`. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  /**
   * Shows another workflow. It runs at once if the switch is on, or if `turnOn` is set: picking one
   * from the list says you want it (DECISIONS.md, Switch · round 1). A new, empty workflow doesn't.
   */
  pick: (workflowId: string, options?: { turnOn?: boolean }) => void;
}

/**
 * A chat runs a workflow when its settings name one (`workflowId`). Switching it off clears that and
 * remembers the pick here, so the Workflows sidebar keeps showing it and the switch brings it back.
 */
export function useChatWorkflowChoice(chatId: string): ChatWorkflowChoice {
  const { data: workflowId = null } = useQuery({
    ...getChatQueryOptions(chatId),
    select: (chat) => chat.data.settings.workflowId ?? null,
  });
  const remembered = usePickedWorkflows((state) => state.byChat[chatId] ?? null);
  const setPicked = usePickedWorkflows((state) => state.setPicked);
  const { mutate } = useUpdateChatSettings();
  const pickedId = workflowId ?? remembered;

  const setWorkflowId = React.useCallback(
    (next: string | null) => mutate({ id: chatId, input: { workflowId: next } }),
    [chatId, mutate],
  );

  const setEnabled = React.useCallback(
    (enabled: boolean) => {
      if (!pickedId) return;
      setPicked(chatId, pickedId);
      setWorkflowId(enabled ? pickedId : null);
    },
    [chatId, pickedId, setPicked, setWorkflowId],
  );

  const pick = React.useCallback(
    (next: string, options?: { turnOn?: boolean }) => {
      setPicked(chatId, next);
      if (workflowId || options?.turnOn) setWorkflowId(next);
    },
    [chatId, setPicked, setWorkflowId, workflowId],
  );

  return { pickedId, enabled: workflowId !== null, setEnabled, pick };
}
