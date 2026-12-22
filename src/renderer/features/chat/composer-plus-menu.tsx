import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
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

import { listWorkflowsQueryOptions } from "@/queries/workflows";
import { useWorkspaceStore } from "../workspace/store";
import { MentionItemsMenu } from "./mention-context";
import type { useSumiPromptActions } from "./sumi-prompt-action";

// The + menu (DECISIONS.md, Composer): add a note, the chat's tools, a workflow, and Sumi's help
// with your wording. Adding files or photos comes with attachments.
export function ComposerPlusMenu({
  sumi,
  settings,
  disabled,
  isSaving = false,
  onChange,
  onAllowAll,
  onAskBeforeActions,
  onForgetAllowedTools,
}: {
  sumi: ReturnType<typeof useSumiPromptActions>;
  settings:
    | Pick<
        ChatSettings,
        | "webEnabled"
        | "hanokiEnabled"
        | "terminalEnabled"
        | "toolApprovalMode"
        | "allowedTools"
        | "workflowId"
      >
    | undefined;
  disabled: boolean;
  isSaving?: boolean;
  onChange: (input: ChatSettingsUpdateInput) => void;
  onAllowAll: () => void;
  onAskBeforeActions: () => void;
  onForgetAllowedTools?: () => void;
}) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: workflows = [] } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const plusButtonRef = React.useRef<HTMLButtonElement>(null);
  const [mentionOpen, setMentionOpen] = React.useState(false);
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
              icon={Add01Icon}
              label="Add"
              disabled={disabled}
            />
          }
        />
        <MenuContent side="top" align="start">
          <MenuItem onSelect={() => window.setTimeout(() => setMentionOpen(true), 0)}>
            Add a note…
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger>Tools</MenuSubTrigger>
            <MenuSubContent>
              <MenuCheckboxItem
                value="web"
                checked={settings?.webEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => onChange({ webEnabled: checked })}
              >
                Web
              </MenuCheckboxItem>
              <MenuCheckboxItem
                value="hanoki"
                checked={settings?.hanokiEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => onChange({ hanokiEnabled: checked })}
              >
                Hanoki
              </MenuCheckboxItem>
              <MenuCheckboxItem
                value="terminal"
                checked={settings?.terminalEnabled ?? false}
                disabled={isSaving}
                onCheckedChange={(checked) => onChange({ terminalEnabled: checked })}
              >
                Terminal
              </MenuCheckboxItem>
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
          variant="ghost"
          size="s"
          className="text-hk-warn"
          disabled={isSaving}
          onClick={onAskBeforeActions}
        >
          Auto-approve
        </Button>
      ) : null}
      <MentionItemsMenu
        anchorRef={plusButtonRef}
        open={mentionOpen}
        onOpenChange={setMentionOpen}
      />
    </>
  );
}
