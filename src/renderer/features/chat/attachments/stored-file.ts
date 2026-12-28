import {
  Doc01Icon,
  FileEmpty02Icon,
  Image01Icon,
  Pdf01Icon,
  Ppt01Icon,
  Xls01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hanoki/ui/components/icon";
import {
  DOCUMENT_MEDIA_TYPES,
  getAttachmentId,
  getAttachmentName,
  isImageAttachment,
  PDF_MEDIA_TYPE,
} from "@shared/chat/attachments";

import { attachmentsApi } from "@/api/attachments";
import { toastManager } from "@/components/ui/toast";

const ICONS: Record<string, IconSvgElement> = {
  [PDF_MEDIA_TYPE]: Pdf01Icon,
  [DOCUMENT_MEDIA_TYPES.docx]: Doc01Icon,
  [DOCUMENT_MEDIA_TYPES.odt]: Doc01Icon,
  [DOCUMENT_MEDIA_TYPES.xlsx]: Xls01Icon,
  [DOCUMENT_MEDIA_TYPES.ods]: Xls01Icon,
  [DOCUMENT_MEDIA_TYPES.pptx]: Ppt01Icon,
  [DOCUMENT_MEDIA_TYPES.odp]: Ppt01Icon,
};

export function getFileIcon(mediaType: string): IconSvgElement {
  return ICONS[mediaType] ?? (isImageAttachment({ mediaType }) ? Image01Icon : FileEmpty02Icon);
}

/** Opens the file in the system's app for it. */
export function openStoredFile(file: { url: string; filename?: string }) {
  const id = getAttachmentId(file.url);
  if (!id) return;
  attachmentsApi.openAttachment(id, getAttachmentName(file)).catch(() => {
    toastManager.add({ type: "error", title: `“${getAttachmentName(file)}” couldn't be opened` });
  });
}
