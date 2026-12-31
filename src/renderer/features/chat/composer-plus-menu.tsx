import * as React from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import type { ChatSettings, ChatSettingsUpdateInput } from "@shared/ipc";
import { resolveChatTools } from "@shared/chat/tool-groups";

import { listMcpServersQueryOptions } from "@/queries/mcp-servers";
import { toolSettingsQueryOptions } from "@/queries/settings";
import { listWorkflowsQueryOptions } from "@/queries/workflows";
import { useWorkspaceStore } from "../workspace/store";
import { CHAT_TOOLS, toggleMcpServer, type ChatToolSettings } from "./chat-tools";
import { MentionItemsMenu } from "./mention-context";
import type { useSumiPromptActions } from "./sumi-prompt-action";

const ADD_FILES_HOTKEY = { key: "U", mod: true } as const;

// The + menu (DECISIONS.md, Composer): add files or a note, the chat's tools, a workflow, and
// Sumi's help with your wording.
export function ComposerPlusMenu({
  sumi,
  settings,
  disabled,
  isActive,
  isSaving = false,
  onAddFiles,
  onChange,
  onAllowAll,
  onAskBeforeActions,
  onForgetAllowedTools,
}: {
  sumi: ReturnType<typeof useSumiPromptActions>;
  settings: (ChatToolSettings & Pick<ChatSettings, "workflowId">) | undefined;
  disabled: boolean;
  /** Files can be added here now, and this is the focused pane. Also while a reply is written. */
  isActive: boolean;
  isSaving?: boolean;
  onAddFiles: (files: File[]) => void;
  onChange: (input: ChatSettingsUpdateInput) => void;
  onAllowAll: () => void;
  onAskBeforeActions: () => void;
  onForgetAllowedTools?: () => void;
}) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: workflows = [] } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const plusButtonRef = React.useRef<HTMLButtonElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [mentionOpen, setMentionOpen] = React.useState(false);
  useHotkey(
    ADD_FILES_HOTKEY,
    (event) => {
      event.preventDefault();
      fileInputRef.current?.click();
    },
    { enabled: isActive, ignoreInputs: false, requireReset: true },
  );
  const { data: toolSettings } = useQuery(toolSettingsQueryOptions);
  const { data: mcpServers = [] } = useQuery(listMcpServersQueryOptions);
  // Shown as they apply: the chat's own choice, or the default from settings.
  const tools = toolSettings ? resolveChatTools(settings, toolSettings.defaults) : null;
  const approvalMode = settings?.toolApprovalMode ?? "ask";
  const allowedTools = settings?.allowedTools ?? [];

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              ref={plusButtonRef}
              type="button"
              size="s"
              word
              icon={Add01Icon}
              label="Add"
              disabled={disabled}
            />
          }
        />
        <MenuContent side="top" align="start">
          <MenuItem shortcut="mod+u" onSelect={() => fileInputRef.current?.click()}>
            Add files or photos
          </MenuItem>
          <MenuItem onSelect={() => window.setTimeout(() => setMentionOpen(true), 0)}>
            Add a note…
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger>Tools</MenuSubTrigger>
            <MenuSubContent>
              {CHAT_TOOLS.map(({ group, label, toInput }) => (
                <MenuCheckboxItem
                  key={group}
                  value={group}
                  checked={tools?.[group] ?? false}
                  disabled={isSaving || !tools}
                  onCheckedChange={(checked) => onChange(toInput(checked))}
                >
                  {label}
                </MenuCheckboxItem>
              ))}
              {mcpServers.length > 0 ? (
                <>
                  <MenuSeparator />
                  <MenuGroup>
                    <MenuGroupLabel>MCP servers</MenuGroupLabel>
                    {mcpServers.map((server) => (
                      <MenuCheckboxItem
                        key={server.id}
                        value={server.id}
                        checked={settings?.mcpServerIds?.includes(server.id) ?? false}
                        disabled={isSaving}
                        onCheckedChange={(checked) =>
                          onChange(toggleMcpServer(settings, server.id, checked))
                        }
                      >
                        {server.name}
                      </MenuCheckboxItem>
                    ))}
                  </MenuGroup>
                </>
              ) : null}
              <MenuSeparator />
              <MenuRadioGroup
                value={approvalMode}
                onValueChange={(next) => {
                  if (next === "allow-all") onAllowAll();
                  else onAskBeforeActions();
                }}
              >
                <MenuGroupLabel>Approvals</MenuGroupLabel>
                <MenuRadioItem value="ask" disabled={isSaving}>
                  Ask before actions
                </MenuRadioItem>
                <MenuRadioItem value="allow-all" disabled={isSaving}>
                  Allow all actions
                </MenuRadioItem>
              </MenuRadioGroup>
              {approvalMode === "ask" && allowedTools.length > 0 ? (
                <MenuItem disabled={isSaving} onSelect={onForgetAllowedTools}>
                  Ask again for everything
                </MenuItem>
              ) : null}
            </MenuSubContent>
          </MenuSub>
          <MenuSub>
            <MenuSubTrigger>Run a workflow</MenuSubTrigger>
            <MenuSubContent>
              <MenuRadioGroup
                value={settings?.workflowId ?? ""}
                onValueChange={(value) => onChange({ workflowId: value || null })}
              >
                <MenuRadioItem value="">None</MenuRadioItem>
                {workflows.map((workflow) => (
                  <MenuRadioItem key={workflow.id} value={workflow.id}>
                    {workflow.title}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuSubContent>
          </MenuSub>
          {sumi.isAvailable ? (
            <MenuSub>
              <MenuSubTrigger disabled={!sumi.canRun}>Improve my wording</MenuSubTrigger>
              <MenuSubContent>
                <MenuItem onSelect={sumi.fixGrammar}>Fix language and grammar</MenuItem>
                <MenuItem disabled={!sumi.canShorten} onSelect={sumi.shorten}>
                  Shorten
                </MenuItem>
              </MenuSubContent>
            </MenuSub>
          ) : null}
        </MenuContent>
      </Menu>
      {approvalMode === "allow-all" ? (
        // Said in a word while it lasts: every action in this chat runs without asking.
        <Button
          type="button"
          variant="warn"
          size="s"
          word
          disabled={isSaving}
          onClick={onAskBeforeActions}
        >
          Auto-approve
        </Button>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        aria-label="Files or photos to add"
        onChange={(event) => {
          onAddFiles([...(event.currentTarget.files ?? [])]);
          // So picking the same file again counts as a change.
          event.currentTarget.value = "";
        }}
      />
      <MentionItemsMenu
        anchorRef={plusButtonRef}
        open={mentionOpen}
        onOpenChange={setMentionOpen}
      />
    </>
  );
}
