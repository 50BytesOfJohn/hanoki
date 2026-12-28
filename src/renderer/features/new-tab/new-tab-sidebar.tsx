import { useQuery } from "@tanstack/react-query";
import {
  Attachment01Icon,
  FileEmpty02Icon,
  LeafIcon,
  PinIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { Empty } from "@hanoki/ui/components/empty";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";

import { SystemPromptField, TemperatureField } from "@/features/chat/chat-settings-sidebar";
import { ModelField, ThinkingField } from "@/features/chat/this-chat-sidebar";
import { ToolsFields } from "@/features/chat/tools-sidebar";
import { ShellPortal } from "@/features/shell/shell-slots";
import { RIGHT_PANEL_NAMES, useShellPreferences } from "@/features/shell/shell-store";
import { useWorkspaceStore } from "@/features/workspace/store";
import { listWorkflowsQueryOptions } from "@/queries/workflows";
import type { useNewTabSettings } from "./new-tab-settings";

type NewTabSettings = ReturnType<typeof useNewTabSettings>;

/**
 * The right sidebar beside a new tab: the same panels as beside a chat, for the chat the first
 * message will make. What needs messages says so instead.
 */
export function NewTabSidebar({
  newTabId,
  settings,
}: {
  newTabId: string;
  settings: NewTabSettings;
}) {
  const rightPanel = useShellPreferences((state) => state.rightPanel);
  const { chosen, update, selection } = settings;
  const systemPrompt = (
    <SystemPromptField
      saved={chosen.systemPrompt ?? ""}
      onSave={(value) => update({ systemPrompt: value })}
    />
  );

  return (
    <ShellPortal name="right-sidebar">
      <Panel>
        <PanelHeader title={RIGHT_PANEL_NAMES[rightPanel]} />
        <PanelScroll>
          {rightPanel === "pinned" ? (
            <Empty icons={[LeafIcon, PinIcon]} title="Nothing pinned yet">
              Pin a reply to keep its branch here.
            </Empty>
          ) : rightPanel === "files" ? (
            <Empty icons={[Attachment01Icon, FileEmpty02Icon]} title="No files yet">
              Files you add to messages are kept here.
            </Empty>
          ) : rightPanel === "workflows" ? (
            <WorkflowField settings={settings} />
          ) : rightPanel === "tools" ? (
            <ToolsFields
              settings={chosen}
              onChange={update}
              onAllowAll={() => update({ toolApprovalMode: "allow-all" })}
              onAskBeforeActions={() => update({ toolApprovalMode: "ask" })}
            />
          ) : rightPanel === "chat-settings" ? (
            <Stack gap="section">
              {systemPrompt}
              <TemperatureField
                model={selection.model}
                saved={chosen.modelConfig?.temperature ?? undefined}
                onChange={(temperature) => update({ modelConfig: { temperature } })}
              />
            </Stack>
          ) : (
            <Stack gap="section">
              <Stack gap="group" className="px-1.5">
                <ModelField selection={selection} pickerId={newTabId} />
                <ThinkingField selection={selection} />
              </Stack>
              {systemPrompt}
              <div>
                <PanelLabel>Messages</PanelLabel>
                <Empty icons={[UserIcon, LeafIcon]} title="No messages yet">
                  The chat starts with your first message.
                </Empty>
              </div>
            </Stack>
          )}
        </PanelScroll>
      </Panel>
    </ShellPortal>
  );
}

const NO_WORKFLOW = "none";

function WorkflowField({ settings: { chosen, update } }: { settings: NewTabSettings }) {
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: workflows = [], isPending } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const hasNone = !isPending && workflows.length === 0;
  // One deleted since it was picked is no choice any more.
  const picked = workflows.find((workflow) => workflow.id === chosen.workflowId);

  return (
    <div>
      <PanelLabel>Run through a workflow</PanelLabel>
      <PanelSection>
        <Select
          value={hasNone ? null : (picked?.id ?? NO_WORKFLOW)}
          onValueChange={(value) => update({ workflowId: value === NO_WORKFLOW ? null : value })}
          disabled={workflows.length === 0}
        >
          <SelectTrigger
            aria-label="Workflow"
            placeholder={hasNone ? "No workflows yet" : undefined}
          />
          <SelectContent>
            <SelectItem value={NO_WORKFLOW}>No workflow</SelectItem>
            {workflows.map((workflow) => (
              <SelectItem key={workflow.id} value={workflow.id}>
                {workflow.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PanelSection>
      <PanelNote>
        {picked
          ? "Its steps and their models show here once the chat starts."
          : "Replies go straight to the chat's model."}
      </PanelNote>
    </div>
  );
}
