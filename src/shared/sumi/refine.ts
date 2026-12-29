/** Refine: one-click edits of a whole note. Three come with the app, the rest are the person's. */
export interface RefinePreset {
  id: string;
  name: string;
  instructions: string;
}

export const REFINE_NOTE_MAX_CHARS = 60_000;
export const REFINE_PRESETS_MAX = 50;
export const REFINE_PRESET_NAME_MAX_CHARS = 40;
export const REFINE_PRESET_INSTRUCTIONS_MAX_CHARS = 4_000;

export const BUILT_IN_REFINE_PRESETS = [
  {
    id: "grammar",
    name: "Fix grammar",
    instructions: "Fix spelling, grammar and punctuation mistakes. Change nothing else.",
  },
  {
    id: "formatting",
    name: "Fix formatting",
    instructions:
      "Fix the Markdown formatting: headings, lists, spacing, tables and code blocks. Keep the wording.",
  },
  {
    id: "concise",
    name: "Make concise",
    instructions: "Make the note more concise. Keep its meaning, tone and important details.",
  },
] as const satisfies readonly RefinePreset[];

/** Null when it isn't a preset that can be saved. */
export function parseRefinePreset(value: unknown): RefinePreset | null {
  if (!value || typeof value !== "object") return null;
  const { id, name, instructions } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof name !== "string" || typeof instructions !== "string") {
    return null;
  }
  const preset = { id: id.trim(), name: name.trim(), instructions: instructions.trim() };
  const isValid =
    preset.id !== "" &&
    !BUILT_IN_REFINE_PRESETS.some((builtIn) => builtIn.id === preset.id) &&
    preset.name !== "" &&
    preset.name.length <= REFINE_PRESET_NAME_MAX_CHARS &&
    preset.instructions !== "" &&
    preset.instructions.length <= REFINE_PRESET_INSTRUCTIONS_MAX_CHARS;
  return isValid ? preset : null;
}

export interface RefineRequest {
  markdown: string;
  presetId: string;
}

export interface RefineResponse {
  markdown: string;
}
