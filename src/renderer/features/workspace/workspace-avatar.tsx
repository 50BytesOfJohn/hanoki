import { useMemo } from "react";
import { Avatar, type AvatarProps } from "@hanoki/ui/components/avatar";
import type { WorkspaceInfo } from "@shared/ipc";
import {
  toWorkspaceAvatarImageUrl,
  type WorkspaceAvatarPresetId,
} from "@shared/workspace/workspace-avatar";

import { drawNameAvatar } from "./name-avatar";

const presetUrls = import.meta.glob<string>("./avatars/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function getPresetAvatarUrl(id: WorkspaceAvatarPresetId): string {
  return presetUrls[`./avatars/${id}.webp`]!;
}

/** A workspace's picture: its own image, one of Hanoki's, or the one drawn from its name. */
export function WorkspaceAvatar({
  workspace,
  ...props
}: Omit<AvatarProps, "src" | "fallback"> & {
  workspace: Pick<WorkspaceInfo, "id" | "name" | "avatar" | "avatarImageId">;
}) {
  const { id, name, avatar, avatarImageId } = workspace;
  const drawn = useMemo(() => drawNameAvatar(name), [name]);
  let picked: string | undefined;
  if (avatar === "image") {
    picked = avatarImageId && toWorkspaceAvatarImageUrl(id, avatarImageId);
  } else if (avatar) {
    picked = getPresetAvatarUrl(avatar.slice("preset:".length) as WorkspaceAvatarPresetId);
  }
  return <Avatar src={picked ?? drawn} fallback={picked ? drawn : undefined} {...props} />;
}
