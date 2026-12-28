import { protocol } from "electron";

import { ATTACHMENT_SCHEME, getAttachmentId, isImageAttachment } from "@shared/chat/attachments";
import { getLocalMediaPath } from "@shared/chat/media";
import { parseWorkspaceAvatarImageUrl } from "@shared/workspace/workspace-avatar";
import { serveMediaFile } from "../media/serve-media";
import { readAvatarImage } from "../workspaces/avatar-image";
import { getAttachmentPath, getStoredAttachment, readAttachmentBytes } from "./store";

/** Has to run before the app is ready. */
export function registerAttachmentScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: ATTACHMENT_SCHEME, privileges: { standard: true, secure: true, stream: true } },
  ]);
}

/** Lets the app show stored pictures, and play or draw media on this computer, by their URL. */
export function handleAttachmentProtocol(): void {
  protocol.handle(ATTACHMENT_SCHEME, async ({ url, headers }) => {
    const mediaPath = getLocalMediaPath(url);
    if (mediaPath) return (await serveMediaFile(mediaPath, headers.get("range"))) ?? notFound();
    const avatar = parseWorkspaceAvatarImageUrl(url);
    if (avatar) {
      const image = await readAvatarImage(avatar.workspaceId, avatar.imageId);
      return image ? toImageResponse(image.data, image.mediaType) : notFound();
    }
    const id = getAttachmentId(url);
    const stored = id ? await getStoredAttachment(id) : null;
    if (stored && /^(?:video|audio)\//.test(stored.mediaType)) {
      const path = getAttachmentPath(stored.id);
      return (await serveMediaFile(path, headers.get("range"))) ?? notFound();
    }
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
      // An SVG is only ever a picture, never a page that runs something.
      "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}

function notFound(): Response {
  return new Response(null, { status: 404 });
}
