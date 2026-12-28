import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@hanoki/ui/components/button";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
  PanelRow,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import { Switch } from "@hanoki/ui/components/switch";
import { useChatId, useChatIsInteractionLocked } from "@/features/chat/chat-context";
import { RIGHT_PANEL_NAMES } from "@/features/shell/shell-store";
import { useUpdateChatSettings } from "@/mutations/chats";
import { getChatQueryOptions } from "@/queries/chats";
import { toolSettingsQueryOptions } from "@/queries/settings";
import { resolveChatTools } from "@shared/chat/tool-groups";
import type { ChatSettings, ChatSettingsUpdateInput } from "@shared/ipc";
import { CHAT_TOOLS } from "./chat-tools";
import { useToolApprovalActions } from "./tool-approval-actions";

/**
 * Tools and MCP: the right sidebar's panel for what the model may use in the chat in front, and
 * whether it asks first. The same choices as Tools in the composer's + menu.
 */
export function ToolsSidebar() {
  const chatId = useChatId();
  const isLocked = useChatIsInteractionLocked();
  const { data: settings } = useQuery({
    ...getChatQueryOptions(chatId),
    select: (chat) => chat.data.settings,
  });
  const updateChatSettings = useUpdateChatSettings();
  const approvalActions = useToolApprovalActions();

  return (
    <Panel>
      <PanelHeader title={RIGHT_PANEL_NAMES.tools} />
      <PanelScroll>
        <ToolsFields
          settings={settings}
          disabled={
            !settings || isLocked || updateChatSettings.isPending || approvalActions.isSaving
          }
          onChange={(input) => updateChatSettings.mutate({ id: chatId, input })}
          onAllowAll={approvalActions.allowAllForChat}
          onAskBeforeActions={approvalActions.askBeforeActions}
          onForgetAllowedTools={approvalActions.forgetAllowedTools}
        />
      </PanelScroll>
    </Panel>
  );
}

// Shared with a new tab, where the choices wait for the chat to be made.
export function ToolsFields({
  settings,
  disabled = false,
  onChange,
  onAllowAll,
  onAskBeforeActions,
  onForgetAllowedTools,
}: {
  settings:
    | Pick<
        ChatSettings,
        | "webEnabled"
        | "filesEnabled"
        | "hanokiEnabled"
        | "terminalEnabled"
        | "toolApprovalMode"
        | "allowedTools"
      >
    | undefined;
  disabled?: boolean;
  onChange: (input: ChatSettingsUpdateInput) => void;
  onAllowAll: () => void;
  onAskBeforeActions: () => void;
  onForgetAllowedTools?: () => void;
}) {
  const id = React.useId();
  const { data: toolSettings } = useQuery(toolSettingsQueryOptions);
  // Shown as they apply: the chat's own choice, or the default from settings.
  const tools = toolSettings ? resolveChatTools(settings, toolSettings.defaults) : null;
  const approvalMode = settings?.toolApprovalMode ?? "ask";
  const hasAllowedTools = (settings?.allowedTools ?? []).length > 0;

  return (
    <Stack gap="section">
      <div>
        <PanelLabel>Tools</PanelLabel>
        {CHAT_TOOLS.map(({ group, label, toInput }) => (
          <PanelRow key={group} label={label} htmlFor={`${id}-${group}`}>
            <Switch
              id={`${id}-${group}`}
              checked={tools?.[group] ?? false}
              disabled={disabled || !tools}
              onCheckedChange={(checked) => onChange(toInput(checked))}
            />
          </PanelRow>
        ))}
      </div>
      <div>
        <PanelLabel>Approvals</PanelLabel>
        <PanelSection>
          <Stack gap="group">
            <Select
              value={approvalMode}
              onValueChange={(next) => {
                if (next === "allow-all") onAllowAll();
                else onAskBeforeActions();
              }}
              disabled={disabled}
            >
              <SelectTrigger aria-label="Approvals" />
              <SelectContent>
                <SelectItem value="ask">Ask before actions</SelectItem>
                <SelectItem value="allow-all">Allow all actions</SelectItem>
              </SelectContent>
            </Select>
            {approvalMode === "ask" && hasAllowedTools ? (
              <Button variant="secondary" disabled={disabled} onClick={onForgetAllowedTools}>
                Ask again for everything
              </Button>
            ) : null}
          </Stack>
        </PanelSection>
        {approvalMode === "allow-all" ? (
          <PanelNote tone="warn">Every action in this chat runs without asking.</PanelNote>
        ) : null}
      </div>
      <div>
        <PanelLabel>MCP servers</PanelLabel>
        <PanelNote>MCP servers aren&apos;t supported yet.</PanelNote>
      </div>
    </Stack>
  );
}
