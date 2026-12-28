import { jsonSchema, tool } from "ai";

import { MAX_SHOWN_MEDIA, type ShowMediaOutput, type ShownMediaKind } from "@shared/chat/media";
import type { MediaDeps } from "../../media/resolve-media";

const KIND_NAMES: Record<ShownMediaKind, [one: string, many: string]> = {
  image: ["picture", "pictures"],
  video: ["video", "videos"],
  audio: ["sound file", "sound files"],
  file: ["other file, as a name to open", "other files, as names to open"],
  page: ["web page, as a link", "web pages, as links"],
};

// Loaded when needed: these only exist inside Electron.
const deps: MediaDeps = {
  store: async (name, data) => {
    const [{ importAttachment }, { parseInProcess }] = await Promise.all([
      import("../../attachments/store"),
      import("../../attachments/parser"),
    ]);
    return (await importAttachment(name, data, parseInProcess)).url;
  },
  convertImage: async (filePath) =>
    (await import("../../media/convert-image")).convertImage(filePath),
};

export function createMediaTool({
  allowFiles,
}: {
  /** Whether this chat's tools may reach files on the computer. */
  allowFiles: boolean;
}) {
  return tool({
    description: [
      "Show pictures, videos, music or other files to the user, right in the chat.",
      "Give everything that belongs together in one call: several pictures and videos become a gallery. Hanoki works out what each one is.",
      "Links must lead to the file itself, not to a page with it. You don't see what is in the files, only whether they were shown.",
    ].join("\n"),
    inputSchema: jsonSchema<{ items: string[] }>(
      {
        type: "object",
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: MAX_SHOWN_MEDIA,
            items: { type: "string", minLength: 1 },
            description: allowFiles
              ? "Full file paths, starting with / or ~, and web links, in the order to show them."
              : "Web links, in the order to show them.",
          },
        },
        required: ["items"],
        additionalProperties: false,
      },
      { validate: validateInput },
    ),
    execute: async ({ items }, { abortSignal }) => {
      const { resolveMedia } = await import("../../media/resolve-media");
      const output = await resolveMedia(items, deps, { allowFiles, abortSignal });
      if (output.items.length === 0) throw new Error(describeFailures(output));
      return output;
    },
    toModelOutput: ({ output }) => ({ type: "text", value: describeShownMedia(output) }),
  });
}

function validateInput(value: unknown) {
  const items = (value as { items?: unknown } | null)?.items;
  const isValid =
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= MAX_SHOWN_MEDIA &&
    items.every((item) => typeof item === "string" && item.trim().length > 0);
  return isValid
    ? { success: true as const, value: { items: items as string[] } }
    : {
        success: false as const,
        error: new Error(`Give between 1 and ${MAX_SHOWN_MEDIA} file paths or web links.`),
      };
}

/** What the model reads: enough to go on, without the details only the app needs. */
export function describeShownMedia(output: ShowMediaOutput): string {
  const counts = new Map<ShownMediaKind, number>();
  for (const { kind } of output.items) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const shown = [...counts].map(
    ([kind, count]) => `${count} ${KIND_NAMES[kind][count === 1 ? 0 : 1]}`,
  );
  return [
    `The user now sees ${shown.join("; ")}.`,
    ...(output.failed.length > 0 ? [describeFailures(output)] : []),
  ].join("\n");
}

function describeFailures({ failed }: ShowMediaOutput): string {
  return `Couldn't show:\n${failed.map(({ source, error }) => `${source}: ${error}`).join("\n")}`;
}
