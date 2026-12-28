import { readFile, writeFile } from "node:fs/promises";

import { MAX_ATTACHMENT_BYTES } from "@shared/chat/attachments";
import { detectFile } from "../../attachments/detect-type";
import { statComputerFile } from "./read-computer-file";

export interface FileEdit {
  oldText: string;
  newText: string;
}

/** Changes passages in a text file. Either every edit fits and is saved, or the file stays as it was. */
export async function editComputerFile(
  filePath: string,
  edits: readonly FileEdit[],
): Promise<{ path: string; edits: number }> {
  const info = await statComputerFile(filePath);
  if (info.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`This file is larger than ${MAX_ATTACHMENT_BYTES / 1024 ** 2} MB.`);
  }

  const data = await readFile(filePath);
  if (detectFile(filePath, data)?.kind !== "text") {
    throw new Error(
      "Only plain text files can be edited, not pictures, PDFs or office documents. Offer to save the text as a new file instead.",
    );
  }
  await writeFile(filePath, applyFileEdits(decodeUtf8(data), edits), "utf8");
  return { path: filePath, edits: edits.length };
}

/** Each edit applies to the result of the one before it. */
export function applyFileEdits(content: string, edits: readonly FileEdit[]): string {
  // Models write \n; a file from Windows keeps its own line endings.
  const usesCrlf = content.includes("\r\n");
  const toFileLines = (text: string) => (usesCrlf ? text.replace(/\r?\n/g, "\r\n") : text);

  let next = content;
  for (const [index, edit] of edits.entries()) {
    const oldText = toFileLines(edit.oldText);
    const at = next.indexOf(oldText);
    const which =
      edits.length === 1 ? "The text to replace" : `The text to replace in edit ${index + 1}`;
    if (at === -1) {
      throw new Error(
        `${which} isn't in the file. Nothing was changed. Read the file and copy it exactly.`,
      );
    }
    if (next.includes(oldText, at + 1)) {
      throw new Error(
        `${which} is in the file more than once. Nothing was changed. Include more of the text around it.`,
      );
    }
    next = next.slice(0, at) + toFileLines(edit.newText) + next.slice(at + oldText.length);
  }
  return next;
}

/** Saving a file in another encoding as UTF-8 could garble it, so only UTF-8 is edited. */
function decodeUtf8(data: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data);
  } catch {
    throw new Error("This file uses an older text encoding and can't be edited safely.");
  }
}
