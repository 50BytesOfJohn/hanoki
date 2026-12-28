import { AttachmentFile, AttachmentPhoto, Attachments } from "@hanoki/ui/components/attachments";
import { isImageAttachment, type ChatAttachment } from "@shared/chat/attachments";
import type { ProviderModelInfo } from "@shared/ipc";
import { getModelName } from "@shared/models/model-name";

import { getFileIcon } from "./stored-file";
import type { ComposerAttachments as ComposerAttachmentsState } from "./use-composer-attachments";

/** The message's files, inside the composer above the text. */
export function ComposerAttachments({
  state: { attachments, pending, remove },
  model,
}: {
  state: ComposerAttachmentsState;
  /** The model that will read them; null when it isn't one model, as in a workflow. */
  model: ProviderModelInfo | null;
}) {
  if (attachments.length === 0 && pending.length === 0) return null;
  const photos = attachments.filter(isImageAttachment);
  const files = attachments.filter((attachment) => !isImageAttachment(attachment));

  return (
    <Attachments
      aria-label="Attached files"
      note={getSupportNote(attachments, model)}
      photos={
        photos.length > 0
          ? photos.map(({ url, filename }) => (
              <AttachmentPhoto key={url} src={url} name={filename} onRemove={() => remove(url)} />
            ))
          : null
      }
    >
      {files.length > 0 || pending.length > 0 ? (
        <>
          {files.map(({ url, filename, mediaType }) => (
            <AttachmentFile
              key={url}
              name={filename}
              icon={getFileIcon(mediaType)}
              onRemove={() => remove(url)}
            />
          ))}
          {pending.map(({ key, name }) => (
            <AttachmentFile key={key} name={name} pending />
          ))}
        </>
      ) : null}
    </Attachments>
  );
}

/** What the chosen model won't get out of these files, said before sending rather than after. */
export function getSupportNote(
  attachments: readonly ChatAttachment[],
  model: Pick<ProviderModelInfo, "displayName" | "providerModelId" | "fileSupport"> | null,
): string | null {
  const support = model?.fileSupport;
  if (!model || !support) return null;
  const name = getModelName(model);
  const photos = attachments.filter(isImageAttachment).length;
  const scans = attachments.filter((attachment) => attachment.hasNoText);
  const notes = [
    !support.images && photos > 0
      ? `${name} can't see pictures, so it will only know ${photos === 1 ? "one was" : "they were"} added.`
      : null,
    !support.pdf && scans.length > 0
      ? `${scans.length === 1 ? `“${scans[0]!.filename}” has` : `${scans.length} PDFs have`} no text to read, and ${name} can't open PDFs.`
      : null,
  ];
  return notes.filter(Boolean).join(" ") || null;
}
