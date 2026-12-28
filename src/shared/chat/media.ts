import { ATTACHMENT_SCHEME } from "./attachments";

/**
 * Pictures, videos, sound and other files an assistant shows in a chat with `showMedia`. Pictures
 * are copied into Hanoki, so a chat keeps them; videos and sound play from where they are.
 */
export const SHOW_MEDIA_TOOL_NAME = "showMedia";
export const MAX_SHOWN_MEDIA = 50;

export type ShownMediaKind = "image" | "video" | "audio" | "file" | "page";

export interface ShownMedia {
  kind: ShownMediaKind;
  /** The full path or web link it came from. */
  source: string;
  name: string;
  /** What the app loads to draw or play it; absent for files and pages. */
  url?: string;
  mediaType?: string;
  bytes?: number;
  width?: number;
  height?: number;
  /** In seconds. */
  duration?: number;
  title?: string;
  artist?: string;
  /** A song's cover, as an attachment URL. */
  cover?: string;
}

export interface ShowMediaOutput {
  items: ShownMedia[];
  failed: { source: string; error: string }[];
}

const LOCAL_MEDIA_URL_PREFIX = `${ATTACHMENT_SCHEME}://media/`;

/** Lets the app load a picture, video or sound from this computer. */
export function toLocalMediaUrl(filePath: string): string {
  return `${LOCAL_MEDIA_URL_PREFIX}${encodeURIComponent(filePath)}`;
}

export function getLocalMediaPath(url: string): string | null {
  if (!url.startsWith(LOCAL_MEDIA_URL_PREFIX)) return null;
  try {
    // A player may ask for a moment in it, as in `#t=0.1`.
    const [encoded = ""] = url.slice(LOCAL_MEDIA_URL_PREFIX.length).split("#");
    return decodeURIComponent(encoded) || null;
  } catch {
    return null;
  }
}

export function isWebLink(source: string): boolean {
  return /^https?:\/\//i.test(source);
}

const SAFE_TO_OPEN =
  /\.(?:png|jpe?g|gif|webp|avif|heic|heif|tiff?|bmp|mp4|m4v|mov|webm|mkv|avi|mp3|m4a|aac|wav|flac|og[agv]|opus|pdf)$/i;

/**
 * Whether opening the file can only view or play it. The path comes from a model, so anything else,
 * which could be an app or a script, is shown in its folder instead.
 */
export function canOpenMediaFile(filePath: string): boolean {
  return SAFE_TO_OPEN.test(filePath);
}

export function isShowMediaOutput(value: unknown): value is ShowMediaOutput {
  const output = value as Partial<ShowMediaOutput> | null | undefined;
  return Array.isArray(output?.items) && Array.isArray(output.failed);
}
