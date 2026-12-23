import * as React from "react";

import { toastManager } from "@/components/ui/toast";
import { getDroppedFiles, getPastedFiles, hasFiles } from "./transfer-files";

/**
 * Files dropped anywhere on a page, or pasted while it is in front, go to its message.
 * `isDragging` is true while files are over it.
 */
export function useFileDrop({
  isActive,
  disabled,
  onFiles,
}: {
  isActive: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  const [isDragging, setIsDragging] = React.useState(false);

  React.useEffect(() => {
    if (!isActive || disabled) return;
    const handlePaste = (event: ClipboardEvent) => {
      if (isOtherField(event.target)) return;
      const files = getPastedFiles(event.clipboardData);
      if (files.length === 0) return;
      // Before the editor, which would paste a file's name as text.
      event.preventDefault();
      event.stopPropagation();
      onFiles(files);
    };
    document.addEventListener("paste", handlePaste, { capture: true });
    return () => document.removeEventListener("paste", handlePaste, { capture: true });
  }, [disabled, isActive, onFiles]);

  // A drag that ends outside the page, or is cancelled, doesn't always leave it first.
  React.useEffect(() => {
    if (!isDragging) return;
    const stop = () => setIsDragging(false);
    window.addEventListener("drop", stop, { capture: true });
    window.addEventListener("dragend", stop);
    window.addEventListener("blur", stop);
    // The pointer only moves again once the drag is over.
    window.addEventListener("pointermove", stop);
    return () => {
      window.removeEventListener("drop", stop, { capture: true });
      window.removeEventListener("dragend", stop);
      window.removeEventListener("blur", stop);
      window.removeEventListener("pointermove", stop);
    };
  }, [isDragging]);

  const dropProps = {
    onDragOver: (event: React.DragEvent) => {
      if (disabled || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setIsDragging(true);
    },
    onDragLeave: (event: React.DragEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) return;
      setIsDragging(false);
    },
    onDropCapture: (event: React.DragEvent) => {
      if (disabled || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);
      const { files, hasFolder } = getDroppedFiles(event.dataTransfer);
      if (hasFolder) {
        toastManager.add({
          type: "error",
          title: "Folders can't be added",
          description: "Drop the files inside it instead.",
        });
      }
      if (files.length > 0) onFiles(files);
    },
  };

  return { isDragging, dropProps };
}

/** Another place that takes text, such as search or a message being edited, keeps its paste. */
function isOtherField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[data-chat-composer-input]")) return false;
  return target.isContentEditable || target.closest("input, textarea, [role=dialog]") !== null;
}

/** A file dropped where nothing takes it would otherwise replace the app with that file. */
export function useIgnoreStrayFileDrops() {
  React.useEffect(() => {
    const ignore = (event: DragEvent) => {
      if (event.defaultPrevented || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);
}
