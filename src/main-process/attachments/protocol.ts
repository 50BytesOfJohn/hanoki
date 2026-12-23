import { protocol } from "electron";

import { ATTACHMENT_SCHEME, getAttachmentId, isImageAttachment } from "@shared/chat/attachments";
import { getStoredAttachment, readAttachmentBytes } from "./store";

/** Has to run before the app is ready. */
export function registerAttachmentScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: ATTACHMENT_SCHEME, privileges: { standard: true, secure: true } },
  ]);
}

/** Lets the app show stored pictures by their URL. Only pictures: nothing else is drawn. */
export function handleAttachmentProtocol(): void {
  protocol.handle(ATTACHMENT_SCHEME, async ({ url }) => {
    const id = getAttachmentId(url);
    const stored = id ? await getStoredAttachment(id) : null;
    if (!stored || !isImageAttachment(stored)) return new Response(null, { status: 404 });
    return new Response(await readAttachmentBytes(stored.id), {
      headers: {
        "content-type": stored.mediaType,
        "x-content-type-options": "nosniff",
        "cache-control": "private, max-age=31536000, immutable",
      },
    });
  });
}
