import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, PencilEdit01Icon } from "@hugeicons/core-free-icons";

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
import { Popover, PopoverContent, PopoverTrigger } from "@hanoki/ui/components/popover";
import { Row, RowEnd, RowLabel } from "@hanoki/ui/components/row";
import {
  Select,
  SelectButton,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import { Switch } from "@hanoki/ui/components/switch";
import { useChatId, useChatModelId } from "@/features/chat/chat-context";
import { useOptionalChatPane } from "@/features/chat/chat-pane-context";
import { ModelLibraryDialog } from "@/features/chat/model-picker/model-library-dialog";
import { ModelPickerCommand } from "@/features/chat/model-picker/model-picker-command";
import { getModelLabel } from "@/features/chat/model-picker/model-picker-data";
import { useShellPreferences } from "@/features/shell/shell-store";
import { useWorkspaceStore } from "@/features/workspace/store";
import { useUpdateChatSettings } from "@/mutations/chats";
import { useCreateWorkflow } from "@/mutations/workflows";
import { listModelsQueryOptions } from "@/queries/models";
import { listWorkflowsQueryOptions } from "@/queries/workflows";
import type { ProviderModelInfo } from "@shared/ipc";
import { formatReasoningEffort, type ReasoningEffort } from "@shared/models/reasoning";
import {
  DEFAULT_WORKFLOW_TITLE,
  getOrderedSteps,
  getPassModels,
  getStepRetries,
  isModelNode,
  type WorkflowModelOverride,
  type WorkflowModelRef,
  type WorkflowStepNode,
} from "@shared/workflow/graph";
import { getProviderModelIdFromModelId } from "@shared/workflow/model-availability";

import { useChatWorkflowChoice } from "./chat-workflow-store";
import { formatInputRole, formatPassModels, formatRetries } from "./workflow-labels";
import {
  useChatWorkflowUnavailableStepsMessage,
  useWorkflowStatusInChat,
  type ChatWorkflowStatus,
} from "./workflow-model-availability";
import { useWorkflowModelSelection } from "./workflow-model-picker";

/** Opens a workflow in the editor beside this chat, so both stay in view. */
function useOpenWorkflowBeside() {
  const pane = useOptionalChatPane();
  const splitPane = useWorkspaceStore((state) => state.splitPane);
  const openTab = useWorkspaceStore((state) => state.openTab);
  return React.useCallback(
    (workflowId: string) => {
      if (pane) splitPane(pane.tabId, pane.paneId, workflowId, "workflow", "right");
      else openTab({ type: "workflow", itemId: workflowId });
    },
    [openTab, pane, splitPane],
  );
}

/** Why the shown workflow can't run, or that it's gone; null when it can. */
function useWorkflowProblem(status: ChatWorkflowStatus): string | null {
  const unavailableSteps = useChatWorkflowUnavailableStepsMessage(status);
  if (!status.workflowId) return null;
  if (status.load.status === "missing") return "This workflow was deleted. Pick another one.";
  if (status.load.workflow?.data.graphError) return status.blockReason;
  return unavailableSteps;
}

/**
 * Workflows: the right sidebar's panel for the workflow the chat in front runs its replies
 * through. At the top, which workflow and a switch to run it; then its steps, each with the model
 * it uses in this chat (the workflow itself stays unchanged), and ways to edit or start one.
 */
export function WorkflowsSidebar() {
  const chatId = useChatId();
  const workspaceId = useWorkspaceStore((state) => state.workspace?.id ?? null);
  const { data: workflows = [], isPending } = useQuery(listWorkflowsQueryOptions(workspaceId));
  const choice = useChatWorkflowChoice(chatId);
  const switchId = React.useId();
  const status = useWorkflowStatusInChat(chatId, choice.pickedId);
  const problem = useWorkflowProblem(status);
  const createWorkflow = useCreateWorkflow();
  const openWorkflowBeside = useOpenWorkflowBeside();
  const workflow = status.load.workflow;
  const steps = React.useMemo(
    () => (workflow ? getOrderedSteps(workflow.data.graph) : []),
    [workflow],
  );
  // A deleted workflow keeps its place in the list, so the field still says what is picked.
  const isMissing = choice.pickedId !== null && status.load.status === "missing";

  const newWorkflow = () => {
    if (!workspaceId) return;
    createWorkflow.mutate(
      { workspaceId, title: DEFAULT_WORKFLOW_TITLE, folderId: null },
      {
        onSuccess: (created) => {
          choice.pick(created.id);
          openWorkflowBeside(created.id);
        },
      },
    );
  };

  return (
    <Panel>
      <PanelHeader title="Workflows" />
      <PanelScroll>
        <Stack gap="section">
          <div>
            <PanelRow label="Run through a workflow" htmlFor={switchId}>
              <WorkflowSwitch
                id={switchId}
                enabled={choice.enabled}
                disabled={!choice.pickedId || (isMissing && !choice.enabled)}
                onChange={choice.setEnabled}
              />
            </PanelRow>
            <PanelSection className="mt-1.5">
              <Select
                value={choice.pickedId}
                onValueChange={(value) => {
                  if (value) choice.pick(value, { turnOn: true });
                }}
                disabled={workflows.length === 0 && !choice.pickedId}
              >
                <SelectTrigger
                  aria-label="Workflow"
                  placeholder={
                    !isPending && workflows.length === 0 ? "No workflows yet" : "Choose a workflow"
                  }
                />
                <SelectContent>
                  {isMissing && choice.pickedId ? (
                    <SelectItem value={choice.pickedId}>Deleted workflow</SelectItem>
                  ) : null}
                  {workflows.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </PanelSection>
            {problem ? (
              <PanelNote tone="warn" role="status">
                {problem}
              </PanelNote>
            ) : (
              <PanelNote>
                {!choice.pickedId
                  ? workflows.length > 0
                    ? "Choose a workflow to run replies through it."
                    : "Replies go straight to the chat's model."
                  : choice.enabled
                    ? "New replies run through this workflow."
                    : "Off. Replies go straight to the chat's model."}
              </PanelNote>
            )}
          </div>

          {workflow
            ? steps.map((step) => (
                <WorkflowStep
                  key={step.id}
                  chatId={chatId}
                  workflowId={workflow.id}
                  step={step}
                  override={status.overrides?.[step.id] ?? null}
                />
              ))
            : null}

          <PanelSection>
            <Stack direction="row" gap="group">
              {workflow ? (
                <Button
                  variant="secondary"
                  icon={PencilEdit01Icon}
                  className="flex-1"
                  onClick={() => openWorkflowBeside(workflow.id)}
                >
                  Edit workflow
                </Button>
              ) : null}
              <Button
                variant={workflow ? "ghost" : "secondary"}
                icon={Add01Icon}
                className="flex-1"
                disabled={!workspaceId || createWorkflow.isPending}
                onClick={newWorkflow}
              >
                New workflow
              </Button>
            </Stack>
          </PanelSection>
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

/** On: new replies run through the picked workflow. Shared by Workflows and This chat. */
// Named by its PanelRow's label in Workflows; This chat has no label beside it, so it names it here.
function WorkflowSwitch({
  id,
  enabled,
  disabled,
  onChange,
  className,
}: {
  id?: string;
  enabled: boolean;
  disabled?: boolean;
  onChange: (enabled: boolean) => void;
  className?: string;
}) {
  return (
    <Switch
      id={id}
      aria-label={id ? undefined : "Run replies through this workflow"}
      title={id ? undefined : enabled ? "Turn the workflow off" : "Turn the workflow on"}
      checked={enabled}
      disabled={disabled}
      onCheckedChange={onChange}
      className={className}
    />
  );
}

/**
 * This chat's short form: shown only while a workflow runs, with its switch. The name opens the
 * Workflows sidebar, where its steps and models are.
 */
export function ThisChatWorkflowField() {
  const chatId = useChatId();
  const choice = useChatWorkflowChoice(chatId);
  const status = useWorkflowStatusInChat(chatId, choice.enabled ? choice.pickedId : null);
  const problem = useWorkflowProblem(status);
  const showRightPanel = useShellPreferences((s) => s.showRightPanel);
  if (!choice.enabled || !choice.pickedId) return null;
  const title =
    status.load.status === "ready"
      ? status.load.workflow.title
      : status.load.status === "missing"
        ? "Deleted workflow"
        : "";

  return (
    <div>
      <PanelLabel>Workflow</PanelLabel>
      <PanelSection>
        <Stack direction="row" gap="group" align="center">
          <SelectButton
            aria-label={`Workflow: ${title}. Open Workflows`}
            className="flex-1"
            onClick={() => showRightPanel("workflows")}
          >
            {title}
          </SelectButton>
          <WorkflowSwitch enabled onChange={choice.setEnabled} className="me-2" />
        </Stack>
      </PanelSection>
      {problem ? (
        <PanelNote tone="warn" role="status">
          {problem}
        </PanelNote>
      ) : null}
    </div>
  );
}

// One step: its name as the label, the model it uses in this chat, and how it's set up.
function WorkflowStep({
  chatId,
  workflowId,
  step,
  override,
}: {
  chatId: string;
  workflowId: string;
  step: WorkflowStepNode;
  override: WorkflowModelOverride | null;
}) {
  const updateChatSettings = useUpdateChatSettings();
  const setOverride = (model: WorkflowModelOverride | null) =>
    updateChatSettings.mutate({
      id: chatId,
      input: { workflowModelOverride: { workflowId, nodeId: step.id, model } },
    });

  return (
    <div>
      <PanelLabel>{step.name}</PanelLabel>
      {isModelNode(step) ? (
        <PanelSection>
          <StepModelField step={step} override={override} onOverride={setOverride} />
        </PanelSection>
      ) : null}
      <PanelNote>{describeStep(step)}</PanelNote>
    </div>
  );
}

function describeStep(step: WorkflowStepNode): string {
  if (step.disabled) return "Turned off in the workflow.";
  if (!isModelNode(step)) return "Merges the branches before it.";
  return [
    step.type === "decision"
      ? `Decision${step.includeContext ? ", with the chat" : ""}`
      : step.includeContext
        ? "With the chat"
        : "Without the chat",
    step.type === "ai" ? formatInputRole(step.role) : null,
    step.type === "ai" && getPassModels(step).length > 0
      ? formatPassModels(getPassModels(step).length)
      : null,
    step.type === "ai" && step.onFailure === "continue" ? "goes on if it fails" : null,
    getStepRetries(step) > 0 ? formatRetries(getStepRetries(step)).toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

type Preset = "workflow" | "chat";

// The step's model: the workflow's own, the chat's, or one picked for this chat. Opens the
// composer's model picker, with the two defaults above it.
function StepModelField({
  step,
  override,
  onOverride,
}: {
  step: Extract<WorkflowStepNode, { type: "ai" | "decision" }>;
  override: WorkflowModelOverride | null;
  onOverride: (model: WorkflowModelOverride | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [libraryOpen, setLibraryOpen] = React.useState(false);
  const chatModelId = useChatModelId();
  const { data: models = [] } = useQuery(listModelsQueryOptions);
  const workflowModel = step.model;
  const picked = override && override !== "chat" ? override : null;
  const selection = useWorkflowModelSelection(picked, (model) => {
    onOverride(model);
    setOpen(false);
  });
  // With no model of its own, the step already uses the chat's; "chat" would only repeat that.
  const activePreset: Preset | null =
    override === "chat" || (!override && !workflowModel) ? "chat" : override ? null : "workflow";
  const presets: { key: Preset; label: string; model: WorkflowModelRef | null }[] = [
    ...(workflowModel
      ? [{ key: "workflow" as const, label: "Workflow's model", model: workflowModel }]
      : []),
    {
      key: "chat",
      label: "Chat's model",
      model: chatModelId ? { modelId: chatModelId, reasoningEffort: null } : null,
    },
  ];
  const shown = picked ?? (activePreset === "workflow" ? workflowModel : null) ?? null;

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<SelectButton aria-label={`Model for ${step.name}`} className="w-full" />}
        >
          {shown
            ? formatModelRef(shown, models)
            : activePreset === "chat"
              ? `Chat's model${chatModelId ? `, ${formatModelRef({ modelId: chatModelId, reasoningEffort: null }, models)}` : ""}`
              : "Choose a model"}
        </PopoverTrigger>
        <PopoverContent frame initialFocus="[data-picker-search]" side="bottom" align="start">
          <div role="group" aria-label="Defaults" className="pb-1.5">
            {presets.map((preset) => (
              <Row
                key={preset.key}
                current={preset.key === activePreset}
                className="mx-0 w-full"
                render={
                  <button
                    type="button"
                    aria-pressed={preset.key === activePreset}
                    onClick={() => {
                      // "chat" is only stored when the workflow names a model of its own.
                      onOverride(preset.key === "chat" && workflowModel ? "chat" : null);
                      setOpen(false);
                    }}
                  />
                }
              >
                <RowLabel>{preset.label}</RowLabel>
                {preset.model ? <RowEnd>{formatModelRef(preset.model, models)}</RowEnd> : null}
              </Row>
            ))}
          </div>
          <ModelPickerCommand
            selection={selection}
            onDone={() => setOpen(false)}
            onOpenLibrary={() => {
              setOpen(false);
              setLibraryOpen(true);
            }}
          />
        </PopoverContent>
      </Popover>
      <ModelLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        currentModelId={selection.model?.id ?? null}
        onUseModel={(model) => selection.selectModel(model)}
      />
    </>
  );
}

/** "Opus 5.5 High": the model and, when it has one, its thinking level. */
function formatModelRef(ref: WorkflowModelRef, models: readonly ProviderModelInfo[]): string {
  const model = models.find((candidate) => candidate.id === ref.modelId);
  const label = model ? getModelLabel(model) : getProviderModelIdFromModelId(ref.modelId);
  const effort: ReasoningEffort | null =
    ref.reasoningEffort && model?.reasoningEfforts?.includes(ref.reasoningEffort)
      ? ref.reasoningEffort
      : null;
  return effort ? `${label} ${formatReasoningEffort(effort)}` : label;
}
