import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Add01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import {
  REFINE_PRESETS_MAX,
  REFINE_PRESET_INSTRUCTIONS_MAX_CHARS,
  REFINE_PRESET_NAME_MAX_CHARS,
  type RefinePreset,
} from "@shared/sumi/refine";

import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@hanoki/ui/components/alert-dialog";
import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import { REORDER_KEYS, ReorderGrip, ReorderItem, ReorderList } from "@hanoki/ui/components/reorder";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsLink,
  SettingsMessage,
  SettingsRow,
} from "@hanoki/ui/components/settings";
import { Textarea } from "@hanoki/ui/components/textarea";
import { useUpdateSumiSettings } from "@/mutations/settings";
import { sumiSettingsQueryOptions } from "@/queries/settings";
import { SectionNotFound } from "./section-not-found";
import { useSettingsNavigation } from "./settings-address";
import { useSettingsDirty } from "./settings-dirty";

function useRefinePresets() {
  const { data: settings } = useQuery(sumiSettingsQueryOptions);
  const update = useUpdateSumiSettings();
  return {
    /** Undefined until they are loaded. */
    presets: settings?.refine.presets,
    save: (presets: RefinePreset[]) => update.mutateAsync({ refine: { presets } }),
    isSaving: update.isPending,
    error: update.error,
  };
}

/** The person's own presets for a note's Refine panel. Each opens its own page. */
export function RefineSection() {
  const { go } = useSettingsNavigation();
  const { presets = [], save, error } = useRefinePresets();
  const canMove = presets.length > 1;

  return (
    <>
      <SettingsHeader
        title="Refine"
        description="Change a whole note in one click, from its right sidebar."
      />
      <SettingsGroup>
        <SettingsRow
          title="Your presets"
          description={
            presets.length === 0
              ? "None yet. Save instructions you use often, such as “Make it funnier”."
              : canMove
                ? "Shown in the sidebar in this order. Drag to reorder."
                : "Shown in the sidebar, under the ones that come with Hanoki."
          }
          keywords="refine notes prompt instructions grammar formatting concise rewrite"
          control={
            <Button
              icon={Add01Icon}
              disabled={presets.length >= REFINE_PRESETS_MAX}
              onClick={() => go("refine/new")}
            >
              New preset
            </Button>
          }
        >
          {presets.length > 0 ? (
            <ReorderList
              className="-mx-3"
              value={presets.map((preset) => preset.id)}
              onValueChange={(ids) => {
                const sorted = ids.flatMap(
                  (id) => presets.find((preset) => preset.id === id) ?? [],
                );
                // What went wrong is shown below.
                save(sorted).catch(() => {});
              }}
            >
              {(id) => {
                const preset = presets.find((candidate) => candidate.id === id);
                return preset ? (
                  <ReorderItem key={id} value={id}>
                    <SettingsLink
                      aria-keyshortcuts={canMove ? REORDER_KEYS : undefined}
                      onClick={() => go(`refine/${id}`)}
                    >
                      {canMove ? <ReorderGrip /> : null}
                      <span className="min-w-0 truncate">{preset.name}</span>
                    </SettingsLink>
                  </ReorderItem>
                ) : null;
              }}
            </ReorderList>
          ) : null}
          {error ? <SettingsMessage tone="error">{error.message}</SettingsMessage> : null}
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}

/** One preset's page; without an id, a new one. */
export function RefinePresetSection({ presetId }: { presetId: string | null }) {
  const { presets } = useRefinePresets();
  const found = presets?.find((candidate) => candidate.id === presetId) ?? null;
  // A deleted preset stays on its page until that is saved.
  const [seen, setSeen] = React.useState(found);
  if (found && found !== seen) setSeen(found);
  if (!presets) return null;
  const preset = found ?? seen;
  if (presetId && !preset) return <SectionNotFound what="This preset" />;
  return <PresetForm preset={preset} presets={presets} />;
}

function PresetForm({ preset, presets }: { preset: RefinePreset | null; presets: RefinePreset[] }) {
  const { go } = useSettingsNavigation();
  const { save, isSaving, error } = useRefinePresets();
  const [name, setName] = React.useState(preset?.name ?? "");
  const [instructions, setInstructions] = React.useState(preset?.instructions ?? "");
  const [isIncomplete, setIsIncomplete] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const isChanged =
    name.trim() !== (preset?.name ?? "") || instructions.trim() !== (preset?.instructions ?? "");
  useSettingsDirty(isChanged && !isSaving);

  async function saveAndLeave(next: RefinePreset[]) {
    try {
      await save(next);
      go("refine");
    } catch {
      // Shown under the fields, which keep what was typed.
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !instructions.trim()) {
      setIsIncomplete(true);
      return;
    }
    const saved = {
      id: preset?.id ?? crypto.randomUUID(),
      name: name.trim(),
      instructions: instructions.trim(),
    };
    void saveAndLeave(
      preset
        ? presets.map((candidate) => (candidate.id === preset.id ? saved : candidate))
        : [...presets, saved],
    );
  }

  return (
    <>
      <SettingsHeader
        back={
          <Button variant="ghost" icon={ArrowLeft01Icon} onClick={() => go("refine")}>
            Refine
          </Button>
        }
        title={preset ? preset.name : "New preset"}
        description="A button in every note's Refine sidebar."
      />
      <form noValidate onSubmit={submit}>
        <SettingsGroup>
          <SettingsRow
            title="Name"
            htmlFor="refine-preset-name"
            description="What the button says."
            control={
              <Input
                id="refine-preset-name"
                className="w-55"
                autoComplete="off"
                autoFocus={!preset}
                placeholder="Make it funnier"
                maxLength={REFINE_PRESET_NAME_MAX_CHARS}
                aria-invalid={isIncomplete && !name.trim() ? true : undefined}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            }
          />
          <SettingsRow
            title="Instructions"
            htmlFor="refine-preset-instructions"
            description="What to do with the note, in your own words."
          >
            <Textarea
              id="refine-preset-instructions"
              placeholder="Make the note funnier. Keep the facts."
              maxLength={REFINE_PRESET_INSTRUCTIONS_MAX_CHARS}
              aria-invalid={isIncomplete && !instructions.trim() ? true : undefined}
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
            />
          </SettingsRow>
          {isIncomplete && (!name.trim() || !instructions.trim()) ? (
            <SettingsMessage tone="error">A preset needs a name and instructions.</SettingsMessage>
          ) : null}
          {error ? <SettingsMessage tone="error">{error.message}</SettingsMessage> : null}
        </SettingsGroup>
        <div className="mt-4 flex justify-end gap-1.5">
          {preset ? (
            <Button variant="danger" disabled={isSaving} onClick={() => setAsking(true)}>
              Delete…
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={isSaving}>
            {preset ? "Save" : "Add preset"}
          </Button>
        </div>
      </form>
      {preset ? (
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogContent>
            <AlertDialogTitle>Delete “{preset.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Its instructions are deleted too. Notes it changed stay as they are.
            </AlertDialogDescription>
            <AlertDialogActions>
              <AlertDialogClose>Cancel</AlertDialogClose>
              <AlertDialogClose
                variant="confirm"
                action={() =>
                  saveAndLeave(presets.filter((candidate) => candidate.id !== preset.id))
                }
              >
                Delete
              </AlertDialogClose>
            </AlertDialogActions>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  );
}
