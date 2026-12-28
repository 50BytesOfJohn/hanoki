import { ATTACHMENT_SCHEME } from "../chat/attachments";

/**
 * A workspace's picture. `workspaces.avatar` holds which one is shown: null for the one drawn from
 * its name, "image" for the person's own, or "preset:<id>". Their own image stays stored when they
 * pick another, so they can go back to it.
 */
export const WORKSPACE_AVATAR_PRESETS = [
  { id: "bush", label: "Bush" },
  { id: "writing", label: "Writing" },
  { id: "journal", label: "Journal" },
  { id: "work", label: "Work" },
  { id: "study", label: "Study" },
  { id: "ideas", label: "Ideas" },
  { id: "home", label: "Home" },
  { id: "travel", label: "Travel" },
  { id: "music", label: "Music" },
  { id: "cooking", label: "Cooking" },
  { id: "reader", label: "Reader" },
  { id: "painter", label: "Painter" },
  { id: "listener", label: "Listener" },
  { id: "gardener", label: "Gardener" },
  { id: "traveler", label: "Traveller" },
  { id: "witch", label: "Witch" },
  { id: "cat", label: "Cat" },
  { id: "shiba", label: "Shiba" },
  { id: "fox", label: "Fox" },
  { id: "rabbit", label: "Rabbit" },
  { id: "owl", label: "Owl" },
  { id: "panda", label: "Red panda" },
  { id: "whale", label: "Whale" },
  { id: "waves", label: "Waves" },
  { id: "circles", label: "Circles" },
  { id: "folds", label: "Folds" },
  { id: "rings", label: "Rings" },
  { id: "dunes", label: "Dunes" },
  { id: "planet", label: "Planet" },
  { id: "teacup", label: "Tea" },
  { id: "lighthouse", label: "Lighthouse" },
  { id: "robot", label: "Robot" },
] as const;

export type WorkspaceAvatarPresetId = (typeof WORKSPACE_AVATAR_PRESETS)[number]["id"];
export type WorkspaceAvatar = "image" | `preset:${WorkspaceAvatarPresetId}`;

/** The app makes its copy this size; the store takes nothing heavier than the limit. */
export const WORKSPACE_AVATAR_EDGE = 512;
export const MAX_WORKSPACE_AVATAR_BYTES = 2 * 1024 * 1024;

const PRESET_AVATARS = new Set<string>(WORKSPACE_AVATAR_PRESETS.map(({ id }) => `preset:${id}`));
const IMAGE_ID = /^[a-f0-9]{64}$/;
const IMAGE_URL_PREFIX = `${ATTACHMENT_SCHEME}://avatar/`;

export function isWorkspaceAvatar(value: unknown): value is WorkspaceAvatar {
  return value === "image" || (typeof value === "string" && PRESET_AVATARS.has(value));
}

export function isWorkspaceAvatarImageId(value: unknown): value is string {
  return typeof value === "string" && IMAGE_ID.test(value);
}

export function toWorkspaceAvatarImageUrl(workspaceId: string, imageId: string): string {
  return `${IMAGE_URL_PREFIX}${workspaceId}/${imageId}`;
}

/** The workspace and image a URL points to, or null when it isn't an avatar's. */
export function parseWorkspaceAvatarImageUrl(
  url: string,
): { workspaceId: string; imageId: string } | null {
  if (!url.startsWith(IMAGE_URL_PREFIX)) return null;
  const [workspaceId, imageId, ...rest] = url.slice(IMAGE_URL_PREFIX.length).split("/");
  return workspaceId && isWorkspaceAvatarImageId(imageId) && rest.length === 0
    ? { workspaceId, imageId }
    : null;
}
