import type { SyntheticEvent } from "react";

let playing: HTMLMediaElement | null = null;

/** For `onPlay`: one sound or video plays at a time, so starting this one pauses the last. */
export function playAlone({ currentTarget }: SyntheticEvent<HTMLMediaElement>) {
  if (playing !== currentTarget) playing?.pause();
  playing = currentTarget;
}
