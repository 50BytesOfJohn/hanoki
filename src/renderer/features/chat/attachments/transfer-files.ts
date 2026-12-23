export function hasFiles(transfer: DataTransfer | null): transfer is DataTransfer {
  return transfer?.types.includes("Files") ?? false;
}

/** Files dropped, without folders: their contents can't be read as one file. */
export function getDroppedFiles(transfer: DataTransfer): { files: File[]; hasFolder: boolean } {
  let hasFolder = false;
  const files = [...transfer.items].flatMap((item) => {
    if (item.kind !== "file") return [];
    if (item.webkitGetAsEntry()?.isDirectory) {
      hasFolder = true;
      return [];
    }
    return item.getAsFile() ?? [];
  });
  return { files, hasFolder };
}

/**
 * Files pasted on purpose. Copying from a document or a spreadsheet also puts a picture of it on
 * the clipboard; then the text is what was meant. Finder adds only the files' names as text.
 */
export function getPastedFiles(transfer: DataTransfer | null): File[] {
  const files = [...(transfer?.files ?? [])];
  if (!transfer || files.length === 0) return [];
  const names = new Set(files.map((file) => file.name));
  const lines = transfer
    .getData("text/plain")
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim());
  return lines.every((line) => names.has(line)) ? files : [];
}
