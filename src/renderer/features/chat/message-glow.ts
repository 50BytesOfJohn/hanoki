// Holds while a smooth scroll is still travelling, so the message is lit when it arrives.
const DURATION = 2000;
const KEYFRAMES: Keyframe[] = [
  { opacity: 0, easing: "ease-out" },
  { opacity: 1, offset: 0.1 },
  { opacity: 1, offset: 0.5, easing: "ease-in-out" },
  { opacity: 0 },
];

/**
 * The ground behind a part of a message that lights when the reader is brought to it. Goes with
 * `data-message-glow`; add a ground, an inset and a radius. A pseudo-element, so the part's first and last
 * children stay first and last.
 */
export const MESSAGE_GLOW_CLASS_NAME =
  "relative isolate before:pointer-events-none before:absolute before:-z-1 before:opacity-0";

export function playMessageGlow(message: HTMLElement): void {
  for (const part of message.querySelectorAll("[data-message-glow]")) {
    part.animate(KEYFRAMES, { duration: DURATION, pseudoElement: "::before" });
  }
}
