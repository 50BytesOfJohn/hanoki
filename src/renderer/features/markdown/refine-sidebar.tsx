import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Add01Icon,
  ArrowShrink02Icon,
  Bookmark02Icon,
  ParagraphIcon,
  QuillWrite01Icon,
  Settings02Icon,
  StopIcon,
  TextCheckIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import type { SumiModelReference } from "@shared/ipc";
import { BUILT_IN_REFINE_PRESETS, type RefinePreset } from "@shared/sumi/refine";

import { Button } from "@hanoki/ui/components/button";
import { Empty } from "@hanoki/ui/components/empty";
import {
  Panel,
  PanelHeader,
  PanelLabel,
  PanelScroll,
  PanelSection,
} from "@hanoki/ui/components/panel";
import { Popover, PopoverContent, PopoverTrigger } from "@hanoki/ui/components/popover";
import { SelectButton } from "@hanoki/ui/components/select";
import { Stack } from "@hanoki/ui/components/stack";
import { toastManager } from "@/components/ui/toast";
import { ModelPickerCommand } from "@/features/chat/model-picker/model-picker-command";
import { ThinkingField } from "@/features/chat/this-chat-sidebar";
import { useSettingsNavigation } from "@/features/settings/settings-address";
import { NOTE_PANEL_NAMES } from "@/features/shell/shell-store";
import { useSumiModelSelection } from "@/features/sumi/use-sumi-model-selection";
import { useModelName } from "@/hooks/use-model-name";
import { useUpdateSumiSettings } from "@/mutations/settings";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import type { NoteRefine } from "./use-note-refine";

const BUILT_IN_LOOKS: Record<
  (typeof BUILT_IN_REFINE_PRESETS)[number]["id"],
  { icon: IconSvgElement; busyLabel: string }
> = {
  grammar: { icon: TextCheckIcon, busyLabel: "Fixing grammar…" },
  formatting: { icon: ParagraphIcon, busyLabel: "Fixing formatting…" },
  concise: { icon: ArrowShrink02Icon, busyLabel: "Making concise…" },
};

/** Refine: changes the whole note in one click, with the app's presets or the person's own. */
export function RefineSidebar({ refine }: { refine: NoteRefine }) {
  const settings = useSettingsNavigation();
  const { data: sumi } = useQuery(sumiSettingsQueryOptions);
  const updateSettings = useUpdateSumiSettings();
  const model = sumi?.refine.model ?? null;
  const presets = sumi?.refine.presets;
  const addPreset = () => settings.open("refine/new");
  const isReady = Boolean(model) && refine.isReady && !updateSettings.isPending;

  return (
    <Panel>
      <PanelHeader title={NOTE_PANEL_NAMES.refine}>
        <Button
          size="s"
          icon={Settings02Icon}
          label="Refine settings"
          onClick={() => settings.open("refine")}
        />
      </PanelHeader>
      <PanelScroll>
        <Stack gap="section">
          <RefineModelFields
            reference={model}
            onChange={(next) =>
              updateSettings.mutate(
                { refine: { model: next } },
                {
                  onError: (error) =>
                    toastManager.add({
                      type: "error",
                      title: "The model couldn't be saved",
                      description: error.message,
                    }),
                },
              )
            }
          />
          <div>
            <PanelLabel>Common</PanelLabel>
            <PanelSection>
              <Stack gap="group">
                {BUILT_IN_REFINE_PRESETS.map((preset) => (
                  <PresetButton
                    key={preset.id}
                    preset={preset}
                    refine={refine}
                    isReady={isReady}
                    {...BUILT_IN_LOOKS[preset.id]}
                  />
                ))}
              </Stack>
            </PanelSection>
          </div>
          {presets ? (
            <div>
              <PanelLabel>Your presets</PanelLabel>
              {presets.length === 0 ? (
                <Empty
                  icons={[Bookmark02Icon, QuillWrite01Icon]}
                  title="No presets yet"
                  action={
                    <Button icon={Add01Icon} onClick={addPreset}>
                      Add a preset
                    </Button>
                  }
                >
                  Save instructions you use often, such as “Make it funnier”.
                </Empty>
              ) : (
                <PanelSection>
                  <Stack gap="group">
                    {presets.map((preset) => (
                      <PresetButton
                        key={preset.id}
                        preset={preset}
                        refine={refine}
                        isReady={isReady}
                        icon={Bookmark02Icon}
                        busyLabel={`${preset.name}…`}
                      />
                    ))}
                    <Button
                      variant="ghost"
                      icon={Add01Icon}
                      className="w-full justify-start px-4"
                      onClick={addPreset}
                    >
                      Add a preset
                    </Button>
                  </Stack>
                </PanelSection>
              )}
            </div>
          ) : null}
        </Stack>
      </PanelScroll>
    </Panel>
  );
}

/** One click runs it. While it runs, it says so itself and holds Stop. */
function PresetButton({
  preset,
  refine,
  isReady,
  icon,
  busyLabel,
}: {
  preset: RefinePreset;
  refine: NoteRefine;
  isReady: boolean;
  icon: IconSvgElement;
  busyLabel: string;
}) {
  const { state } = refine;
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const isRunning = state.status === "running" && state.id === preset.id;

  return (
    <div className="relative">
      <Button
        ref={buttonRef}
        icon={icon}
        busyLabel={isRunning ? busyLabel : null}
        disabled={!isReady || state.status === "running"}
        className={cn("w-full justify-start px-4", isRunning && "pe-8")}
        onClick={() => void refine.run(preset)}
      >
        <span className="truncate">{preset.name}</span>
      </Button>
      {isRunning ? (
        <>
          <span role="status" className="sr-only">
            {busyLabel}
          </span>
          <Button
            size="s"
            icon={StopIcon}
            label="Stop"
            className="absolute end-0.5 top-0.5"
            onClick={() => {
              refine.stop();
              buttonRef.current?.focus();
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function RefineModelFields({
  reference,
  onChange,
}: {
  reference: SumiModelReference | null;
  onChange: (model: SumiModelReference) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const settings = useSettingsNavigation();
  const selection = useSumiModelSelection(reference, { onSelect: onChange, onEffort: onChange });
  const modelName = useModelName(
    reference && `${reference.providerId}:${reference.providerModelId}`,
  );

  return (
    <Stack gap="group" className="px-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<SelectButton aria-label="Model" className="w-full" />}>
          {modelName ?? "Choose a model"}
        </PopoverTrigger>
        <PopoverContent frame initialFocus="[data-picker-search]" side="bottom" align="end">
          <ModelPickerCommand
            selection={selection}
            onDone={() => setOpen(false)}
            onOpenLibrary={() => {
              setOpen(false);
              settings.open(reference ? `providers/${reference.providerId}` : "providers/new");
            }}
          />
        </PopoverContent>
      </Popover>
      <ThinkingField selection={selection} />
    </Stack>
  );
}
