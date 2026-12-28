import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";

import { messagesApi } from "@/api/messages";
import { queryKeys } from "@/queries/keys";
import { useChatStore } from "@/stores/chat-store";
import type {
  ChatMessageMetadata,
  HanokiUiMessage,
  MessageTranslation,
} from "@shared/chat/message-metadata";
import type { ReasoningEffort } from "@shared/models/reasoning";

export interface TranslationJob {
  language: string;
  text: string;
  status: "running" | "error";
  error: string | null;
  /** The model picked for this one translation, if any. */
  modelId: string | null;
  /** The thinking effort picked with `modelId`; null is the model's default. */
  reasoningEffort: ReasoningEffort | null;
  controller: AbortController;
}

interface TranslationState {
  /** The language each message is shown in. Missing or null shows the original. */
  views: Record<string, string | null>;
  /** At most one translation runs per message. */
  jobs: Record<string, TranslationJob>;
  setView: (messageId: string, language: string | null) => void;
  dismissJob: (messageId: string) => void;
}

export const useTranslationStore = create<TranslationState>((set) => ({
  views: {},
  jobs: {},
  setView: (messageId, language) =>
    set((state) => ({ views: { ...state.views, [messageId]: language } })),
  dismissJob: (messageId) =>
    set((state) => {
      const { [messageId]: job, ...jobs } = state.jobs;
      job?.controller.abort();
      return { jobs };
    }),
}));

export interface StartTranslationInput {
  apiUrl: string;
  chatId: string;
  messageId: string;
  language: string;
  source: string;
  sourceHash: string;
  /** "providerId:providerModelId" for a one-off model; null uses the default. */
  modelId: string | null;
  /** Goes with `modelId`; the default model has its own in settings. */
  reasoningEffort: ReasoningEffort | null;
  /** Recorded with the translation, so it can say which model made it. */
  modelLabel: string | null;
  /** The language to go back to when the translation is stopped. */
  previousView: string | null;
  queryClient: QueryClient;
}

export async function startTranslation(input: StartTranslationInput): Promise<void> {
  const { messageId, language } = input;
  const store = useTranslationStore;
  store.getState().jobs[messageId]?.controller.abort();

  const controller = new AbortController();
  const updateJob = (patch: Partial<TranslationJob>) =>
    store.setState((state) => {
      const job = state.jobs[messageId];
      // A newer translation of the same message has taken over.
      if (!job || job.controller !== controller) return state;
      return { jobs: { ...state.jobs, [messageId]: { ...job, ...patch } } };
    });

  store.setState((state) => ({
    views: { ...state.views, [messageId]: language },
    jobs: {
      ...state.jobs,
      [messageId]: {
        language,
        text: "",
        status: "running",
        error: null,
        modelId: input.modelId,
        reasoningEffort: input.reasoningEffort,
        controller,
      },
    },
  }));

  try {
    const response = await fetch(input.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: input.source,
        language,
        ...(input.modelId
          ? { modelId: input.modelId, reasoningEffort: input.reasoningEffort }
          : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      const message = await response.text().catch(() => "");
      throw new Error(message.trim() || `Translation failed (${response.status}).`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const STREAM_UPDATE_THROTTLE_MS = 50;
    let text = "";
    let lastPublishedAt = 0;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    const clearFlushTimer = () => {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    };
    const publishText = () => {
      clearFlushTimer();
      lastPublishedAt = Date.now();
      updateJob({ text });
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        const elapsed = Date.now() - lastPublishedAt;
        if (elapsed >= STREAM_UPDATE_THROTTLE_MS) {
          publishText();
        } else if (flushTimer === null) {
          flushTimer = setTimeout(publishText, STREAM_UPDATE_THROTTLE_MS - elapsed);
        }
      }
    } finally {
      clearFlushTimer();
    }
    text = (text + decoder.decode()).trim();
    if (text.length === 0) {
      throw new Error("The model returned no translation.");
    }

    const translation: MessageTranslation = {
      text,
      sourceHash: input.sourceHash,
      ...(input.modelLabel ? { model: input.modelLabel } : {}),
      createdAt: Date.now(),
    };
    await messagesApi.setMessageTranslation(messageId, language, translation);
    applyTranslationToCaches(input.queryClient, input.chatId, messageId, language, translation);

    store.setState((state) => {
      if (state.jobs[messageId]?.controller !== controller) return state;
      const { [messageId]: _finished, ...jobs } = state.jobs;
      return { jobs };
    });
  } catch (error) {
    if (controller.signal.aborted) {
      // Stopped by the user, or replaced by a newer translation.
      store.setState((state) => {
        if (state.jobs[messageId]?.controller !== controller) return state;
        const { [messageId]: _stopped, ...jobs } = state.jobs;
        return { jobs, views: { ...state.views, [messageId]: input.previousView } };
      });
      return;
    }
    updateJob({
      status: "error",
      error: error instanceof Error ? error.message : "Translation failed.",
    });
  }
}

/** Puts a saved translation on the message everywhere it's cached, so it shows without a refetch. */
function applyTranslationToCaches(
  queryClient: QueryClient,
  chatId: string,
  messageId: string,
  language: string,
  translation: MessageTranslation,
): void {
  const withTranslation = (message: HanokiUiMessage): HanokiUiMessage => {
    if (message.id !== messageId) return message;
    const metadata: ChatMessageMetadata = {
      ...message.metadata,
      parentId: message.metadata?.parentId ?? null,
      translations: { ...message.metadata?.translations, [language]: translation },
    };
    return { ...message, metadata };
  };

  const chatSession = useChatStore.getState().chatEntries.get(chatId);
  if (chatSession?.messages.some((message) => message.id === messageId)) {
    chatSession.messages = chatSession.messages.map(withTranslation);
  }

  const update = (messages: HanokiUiMessage[] | undefined) => messages?.map(withTranslation);
  queryClient.setQueriesData<HanokiUiMessage[]>(
    { queryKey: [...queryKeys.chats.all, "messages", chatId] },
    update,
  );
  queryClient.setQueryData<HanokiUiMessage[]>(queryKeys.chats.allMessages(chatId), update);
}
