import { imageSize } from "image-size";
import { ALL_FORMATS, FilePathSource, Input, UrlSource } from "mediabunny";

import { isWebLink, type ShownMedia } from "@shared/chat/media";

const READ_TIMEOUT_MS = 8_000;

type Size = Pick<ShownMedia, "width" | "height">;

/** The size a picture is drawn at. Known ahead, so nothing moves in the chat once it loads. */
export function readImageSize(data: Uint8Array): Size {
  try {
    const { width, height, orientation = 1 } = imageSize(data);
    // Orientations from 5 on are a quarter turn, as phones save upright photos.
    return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch {
    return {};
  }
}

export interface PlayableDetails extends Size, Pick<ShownMedia, "duration" | "title" | "artist"> {
  coverData?: Uint8Array;
}

/** A video's size, a song's name and cover, and how long either is. Whatever can't be read is left out. */
export async function readPlayableDetails(
  kind: "video" | "audio",
  source: string,
): Promise<PlayableDetails> {
  const input = new Input({
    formats: ALL_FORMATS,
    source: isWebLink(source)
      ? new UrlSource(source, { getRetryDelay: () => null, handleUnhandledError: () => {} })
      : new FilePathSource(source, { handleUnhandledError: () => {} }),
  });
  const timer = setTimeout(() => input.dispose(), READ_TIMEOUT_MS);
  try {
    const duration = (await input.getDurationFromMetadata()) ?? undefined;
    if (kind === "video") {
      const track = await input.getPrimaryVideoTrack();
      if (!track) return { duration };
      const [width, height] = await Promise.all([
        track.getDisplayWidth(),
        track.getDisplayHeight(),
      ]);
      return { duration, width, height };
    }
    const { title, artist, images } = await input.getMetadataTags();
    const cover = images?.find((image) => image.kind === "coverFront") ?? images?.[0];
    return {
      duration,
      title: title?.trim() || undefined,
      artist: artist?.trim() || undefined,
      coverData: cover?.data,
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
    input.dispose();
  }
}
