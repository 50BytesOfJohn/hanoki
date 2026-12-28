import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GlobalChatSettings, GlobalChatSettingsUpdateInput } from "@shared/ipc";
import type { SumiSettings, SumiSettingsUpdateInput } from "@shared/ipc";
import type { ToolDefaults } from "@shared/chat/tool-groups";
import type { TerminalToolSettingsUpdateInput, ToolSettings } from "@shared/ipc";
import { settingsApi } from "../api/settings";
import { queryKeys } from "../queries/keys";

export function useUpdateGlobalChatSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: GlobalChatSettingsUpdateInput) => settingsApi.updateGlobalChat(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.settings.globalChat(), exact: true });

      const previous = queryClient.getQueryData<GlobalChatSettings>(
        queryKeys.settings.globalChat(),
      );
      if (previous) {
        queryClient.setQueryData(queryKeys.settings.globalChat(), { ...previous, ...input });
      }

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.settings.globalChat(), context.previous);
      }
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.settings.globalChat(), next);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.globalChat(),
        exact: true,
      });
    },
  });
}

export function useUpdateSumiSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SumiSettingsUpdateInput) => settingsApi.updateSumi(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.settings.sumi(), exact: true });

      const previous = queryClient.getQueryData<SumiSettings>(queryKeys.settings.sumi());
      const promptActionsInput = input.promptActions;
      const titleGenerationInput = input.titleGeneration;
      const translationInput = input.translation;
      if (previous && (promptActionsInput || titleGenerationInput || translationInput)) {
        queryClient.setQueryData<SumiSettings>(queryKeys.settings.sumi(), {
          promptActions: {
            enabled: promptActionsInput?.enabled ?? previous.promptActions.enabled,
            model: promptActionsInput?.model ?? previous.promptActions.model,
          },
          titleGeneration: {
            enabled: titleGenerationInput?.enabled ?? previous.titleGeneration.enabled,
            autoGenerate:
              titleGenerationInput?.autoGenerate ?? previous.titleGeneration.autoGenerate,
            model: titleGenerationInput?.model ?? previous.titleGeneration.model,
          },
          translation: {
            enabled: translationInput?.enabled ?? previous.translation.enabled,
            model: translationInput?.model ?? previous.translation.model,
            languages: translationInput?.languages ?? previous.translation.languages,
            prompt: translationInput?.prompt ?? previous.translation.prompt,
          },
        });
      }

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.settings.sumi(), context.previous);
      }
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.settings.sumi(), next);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.sumi(),
        exact: true,
      });
    },
  });
}

export function useUpdateTerminalToolSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TerminalToolSettingsUpdateInput) => settingsApi.updateTerminalTool(input),
    onSuccess: (terminal) => {
      queryClient.setQueryData<ToolSettings>(
        queryKeys.settings.tools(),
        (current) => current && { ...current, terminal },
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.tools(), exact: true });
    },
  });
}

export function useUpdateToolDefaults() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Partial<ToolDefaults>) => settingsApi.updateToolDefaults(input),
    onSuccess: (defaults) => {
      queryClient.setQueryData<ToolSettings>(
        queryKeys.settings.tools(),
        (current) => current && { ...current, defaults },
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.tools(), exact: true });
    },
  });
}
