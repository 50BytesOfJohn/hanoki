import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ChatInfo, ChatSettings, ChatSettingsUpdateInput } from "@shared/ipc";

import { DEFAULT_CHAT_TITLE } from "@shared/markdown/title-source";

import { chatsApi } from "../api/chats";
import { toastManager } from "../components/ui/toast";
import { notifyChatTreeChanged } from "../features/items/item-title-events";
import { seedItemCache } from "../queries/items";
import { queryKeys } from "../queries/keys";

/** Makes a chat. Showing it is the caller's, which knows the tab it belongs in. */
export function useCreateChat() {
  return useMutation({
    mutationFn: async ({
      workspaceId,
      folderId,
      settings,
    }: {
      workspaceId: string;
      folderId: string | null;
      settings: ChatSettingsUpdateInput;
    }) => {
      const chat = await chatsApi.create(workspaceId, DEFAULT_CHAT_TITLE, folderId);
      try {
        return await chatsApi.updateSettings(chat.id, settings);
      } catch (error) {
        // Without what was chosen for it, it would only be one more empty chat.
        await chatsApi.delete(chat.id).catch(() => {});
        throw error;
      }
    },
    onSuccess: (chat) => {
      seedItemCache(chat);
      notifyChatTreeChanged(chat.workspaceId);
    },
    onError: (error) => {
      toastManager.add({
        type: "error",
        title: "The chat could not be created",
        description: error.message,
      });
    },
  });
}

export function useCloneChat() {
  return useMutation({
    mutationFn: ({ id }: { id: string }) => chatsApi.clone(id),
  });
}

export function useUpdateChatTitle() {
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => chatsApi.updateTitle(id, title),
  });
}

export function useMoveChat() {
  return useMutation({
    mutationFn: ({ id, folderId }: { id: string; folderId: string | null }) =>
      chatsApi.move(id, folderId),
  });
}

export function useUpdateChatSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ChatSettingsUpdateInput }) =>
      chatsApi.updateSettings(id, input),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.chats.byId(id), exact: true });

      const previous = queryClient.getQueryData<ChatInfo>(queryKeys.chats.byId(id));
      if (previous) {
        const { modelConfig: modelConfigPatch, workflowModelOverride, ...settingsPatch } = input;
        const settings = { ...previous.data.settings, ...settingsPatch };

        if (workflowModelOverride) {
          settings.workflowModelOverrides = applyWorkflowModelOverride(
            settings.workflowModelOverrides,
            workflowModelOverride,
          );
        }

        if (modelConfigPatch) {
          const modelConfig = { ...previous.data.settings.modelConfig };
          if (modelConfigPatch.temperature === null) {
            delete modelConfig.temperature;
          } else if (modelConfigPatch.temperature !== undefined) {
            modelConfig.temperature = modelConfigPatch.temperature;
          }

          if (modelConfigPatch.reasoningEffort === null) {
            delete modelConfig.reasoningEffort;
          } else if (modelConfigPatch.reasoningEffort !== undefined) {
            modelConfig.reasoningEffort = modelConfigPatch.reasoningEffort;
          }

          if (Object.keys(modelConfig).length === 0) {
            delete settings.modelConfig;
          } else {
            settings.modelConfig = modelConfig;
          }
        }

        queryClient.setQueryData<ChatInfo>(queryKeys.chats.byId(id), {
          ...previous,
          data: { ...previous.data, settings },
        });
      }

      return { previous, id };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.chats.byId(context.id), context.previous);
      }
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.chats.byId(next.id), next);
    },
    onSettled: (_data, _error, variables) => {
      if (!variables) {
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: queryKeys.chats.byId(variables.id),
        exact: true,
      });
    },
  });
}

export function useDeleteChat() {
  return useMutation({
    mutationFn: ({ id }: { id: string }) => chatsApi.delete(id),
  });
}

function applyWorkflowModelOverride(
  overrides: ChatSettings["workflowModelOverrides"],
  { workflowId, nodeId, model }: NonNullable<ChatSettingsUpdateInput["workflowModelOverride"]>,
): ChatSettings["workflowModelOverrides"] {
  const steps = { ...overrides?.[workflowId] };
  if (model) steps[nodeId] = model;
  else delete steps[nodeId];
  const next = { ...overrides, [workflowId]: steps };
  if (Object.keys(steps).length === 0) delete next[workflowId];
  return Object.keys(next).length > 0 ? next : undefined;
}
