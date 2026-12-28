import { getAttachmentId } from "@shared/chat/attachments";
import { canOpenMediaFile, isWebLink, type ShownMedia } from "@shared/chat/media";

import { attachmentsApi } from "@/api/attachments";
import { toastManager } from "@/components/ui/toast";
import { SHOW_IN_FOLDER_LABEL } from "@/lib/platform";
import { openStoredFile } from "../attachments/stored-file";

/** What opening does, for a button's name. */
export function getOpenLabel({ source }: ShownMedia): string {
  if (isWebLink(source)) return "Open in browser";
  return canOpenMediaFile(source) ? "Open" : SHOW_IN_FOLDER_LABEL;
}

/** Opens the original. A picture that was moved or deleted opens from Hanoki's own copy. */
export function openShownMedia(item: ShownMedia): void {
  if (isWebLink(item.source)) {
    window.open(item.source);
    return;
  }
  attachmentsApi.openMedia(item.source).catch(() => {
    if (item.url && getAttachmentId(item.url)) {
      openStoredFile({ url: item.url, filename: item.name });
      return;
    }
    toastManager.add({ type: "error", title: `“${item.name}” couldn't be opened` });
  });
}

/** Shows the original in the system's file manager. */
export function showInFolder(item: ShownMedia): void {
  attachmentsApi.showMediaInFolder(item.source).catch(() => {
    toastManager.add({ type: "error", title: `“${item.name}” was moved or deleted` });
  });
}
