import { copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, extname, join, posix } from "node:path";

import {
  getAttachmentId,
  MAX_NOTE_FILE_BYTES,
  type StoredNoteFile,
} from "@shared/chat/attachments";
import { safeFileName, uniqueName } from "@shared/files/safe-file-name";
import type { StoredAttachment } from "../attachments/store";
import type { NotesFolderExportPlan } from "./serialize";

const FILES_DIRECTORY = "attachments";

/** Code is matched first, so a link shown as an example stays as it is. */
const FENCE = String.raw`^ {0,3}(\`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[\`~]*[ \t]*$|$(?![\s\S]))`;
const INLINE_CODE = String.raw`(?<!\`)(\`+)(?!\`)(?:[^\n]*?[^\`\n])\2(?!\`)`;
const LINK = String.raw`(!?\[((?:\\.|[^\]\\\n])*)\]\()(<[^>\n]+>|[^\s()<>]+)(?=[\s)])`;
const EMBED = String.raw`!\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]`;
const REFERENCES = new RegExp(`${FENCE}|${INLINE_CODE}|${LINK}|${EMBED}`, "gm");

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/avif": ".avif",
  "image/bmp": ".bmp",
};

export interface ExportFilesDeps {
  getStored: (id: string) => Promise<StoredAttachment | null>;
  getPath: (id: string) => string;
}

export interface NotesFolderCopy {
  relativePath: string;
  source: string;
}

/** Points notes at copies of their files next to them, so the folder works in other apps. */
export async function planExportedFiles(
  plan: NotesFolderExportPlan,
  deps: ExportFilesDeps,
): Promise<{ plan: NotesFolderExportPlan; copies: NotesFolderCopy[] }> {
  const rootNames = new Set(
    [...plan.directories, ...plan.files.map((file) => file.relativePath)].map((entry) =>
      entry.split("/")[0]!.toLowerCase(),
    ),
  );
  const directory = uniqueName(FILES_DIRECTORY, rootNames);
  const usedNames = new Set<string>();
  const copied = new Map<string, NotesFolderCopy | null>();

  const copy = async (id: string, label: string, isPicture: boolean) => {
    const known = copied.get(id);
    if (known !== undefined) return known;
    const stored = await deps.getStored(id);
    const planned = stored
      ? {
          relativePath: `${directory}/${toFileName(label, stored.mediaType, isPicture, usedNames)}`,
          source: deps.getPath(id),
        }
      : null;
    copied.set(id, planned);
    return planned;
  };

  const files = [];
  for (const file of plan.files) {
    const body = await replaceReferences(file.body, async ({ open, label, target }) => {
      const id = getAttachmentId(target);
      if (!open || !id) return null;
      const planned = await copy(id, label, open.startsWith("!"));
      if (!planned) return null;
      const relative = posix.relative(posix.dirname(file.relativePath), planned.relativePath);
      return `${open}${encodePath(relative)}`;
    });
    files.push({ ...file, body });
  }
  return {
    plan: { ...plan, files },
    copies: [...copied.values()].filter((entry) => entry !== null),
  };
}

export async function writeExportedFiles(
  root: string,
  copies: readonly NotesFolderCopy[],
): Promise<void> {
  for (const { relativePath, source } of copies) {
    const target = join(root, ...relativePath.split("/"));
    await mkdir(dirname(target), { recursive: true });
    await copyFile(source, target);
  }
}

export interface ImportFilesOptions {
  root: string;
  /** Files found inside the folder. Nothing outside this list is ever read. */
  available: readonly string[];
  importFile: (name: string, data: Uint8Array) => Promise<StoredNoteFile>;
}

/** Brings in the pictures and files that notes from a folder show or link to. */
export function createFileImporter({ root, available, importFile }: ImportFilesOptions) {
  const byPath = new Map(available.map((entry) => [entry.normalize("NFC").toLowerCase(), entry]));
  const byName = new Map<string, string>();
  for (const entry of available) {
    const name = basename(entry).normalize("NFC").toLowerCase();
    if (!byName.has(name)) byName.set(name, entry);
  }
  const imported = new Map<string, Promise<StoredNoteFile | null>>();
  const warnings: string[] = [];

  const store = async (relativePath: string): Promise<StoredNoteFile | null> => {
    try {
      const fullPath = join(root, ...relativePath.split("/"));
      if ((await stat(fullPath)).size > MAX_NOTE_FILE_BYTES) {
        warnings.push(`${relativePath} is too large and was skipped.`);
        return null;
      }
      return await importFile(basename(relativePath), await readFile(fullPath));
    } catch (error) {
      warnings.push(
        `${relativePath} could not be added${error instanceof Error ? `: ${error.message}` : "."}`,
      );
      return null;
    }
  };

  const find = (noteDirectory: string, target: string): string | undefined => {
    const path = decodePath(target).split(/[?#]/)[0]!.normalize("NFC").toLowerCase();
    const inNote = posix.normalize(posix.join(noteDirectory.normalize("NFC").toLowerCase(), path));
    return (
      byPath.get(inNote) ??
      byPath.get(posix.normalize(path).replace(/^\/+/, "")) ??
      byName.get(posix.basename(path))
    );
  };

  return {
    warnings,
    getImportedCount: () => imported.size,
    async rewrite(markdown: string, noteDirectory: string): Promise<string> {
      return replaceReferences(markdown, async ({ open, target, embed }) => {
        // Anything with a scheme, such as https:, stays as it is.
        if (/^(?:[a-z][a-z\d+.-]+:|\/\/|#)/i.test(target)) return null;
        const relativePath = find(noteDirectory, target);
        if (!relativePath) return null;
        const pending = imported.get(relativePath) ?? store(relativePath);
        imported.set(relativePath, pending);
        const stored = await pending;
        if (!stored) return null;
        if (!embed) return `${open}${stored.url}`;
        const label = embed.label || stored.filename.replace(/\.[^.]+$/, "");
        return stored.mediaType.startsWith("image/")
          ? `![${/^\d+$/.test(label) ? `|${label}` : label}](${stored.url})`
          : `[${stored.filename.replace(/[[\]\\]/g, "\\$&")}](${stored.url})`;
      });
    },
  };
}

interface Reference {
  /** The Markdown before the address, or "" for an Obsidian embed. */
  open: string;
  label: string;
  target: string;
  embed: { label: string } | null;
}

async function replaceReferences(
  markdown: string,
  replace: (reference: Reference) => Promise<string | null>,
): Promise<string> {
  let result = "";
  let cursor = 0;
  for (const match of markdown.matchAll(REFERENCES)) {
    const [raw, , , open = "", label = "", address, embedTarget, embedLabel = ""] = match;
    const target = address ? address.replace(/^<|>$/g, "") : embedTarget?.trim();
    if (!target) continue;
    const replacement = await replace({
      open,
      label: label.replace(/\\(.)/g, "$1"),
      target,
      embed: address ? null : { label: embedLabel.trim() },
    });
    if (replacement === null) continue;
    result += markdown.slice(cursor, match.index) + replacement;
    cursor = match.index + raw.length;
  }
  return result + markdown.slice(cursor);
}

function toFileName(
  label: string,
  mediaType: string,
  isPicture: boolean,
  used: Set<string>,
): string {
  const words = isPicture ? label.replace(/\|\d+$/, "") : label;
  const known = EXTENSION_BY_TYPE[mediaType];
  const extension = known ?? extname(words).replace(/[^.\w-]/g, "");
  const stem = words.replace(/\.[a-z\d]{1,8}$/i, "");
  return uniqueName(safeFileName(stem, isPicture ? "Picture" : "File"), used, extension);
}

function encodePath(path: string): string {
  return path
    .split("/")
    .map((part) =>
      encodeURIComponent(part).replace(/[()]/g, (char) => (char === "(" ? "%28" : "%29")),
    )
    .join("/");
}

function decodePath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
