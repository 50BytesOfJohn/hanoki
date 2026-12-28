import { protocol } from "electron";

import { ATTACHMENT_SCHEME, getAttachmentId, isImageAttachment } from "@shared/chat/attachments";
import { parseWorkspaceAvatarImageUrl } from "@shared/workspace/workspace-avatar";
import { readAvatarImage } from "../workspaces/avatar-image";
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
    const avatar = parseWorkspaceAvatarImageUrl(url);
    if (avatar) {
      const image = await readAvatarImage(avatar.workspaceId, avatar.imageId);
      return image ? toImageResponse(image.data, image.mediaType) : notFound();
    }
    const id = getAttachmentId(url);
    const stored = id ? await getStoredAttachment(id) : null;
    if (!stored || !isImageAttachment(stored)) return notFound();
    return toImageResponse(await readAttachmentBytes(stored.id), stored.mediaType);
  });
}

/** Both kinds of URL name the content, so a picture never changes under its URL. */
function toImageResponse(data: Uint8Array<ArrayBuffer>, mediaType: string): Response {
  return new Response(data, {
    headers: {
      "content-type": mediaType,
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}

function notFound(): Response {
  return new Response(null, { status: 404 });
}
