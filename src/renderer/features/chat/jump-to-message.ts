interface JumpOptions {
  /** Brings the paragraph with this word into view, as a long reply can hide it. */
  word?: string;
  /** "instant" for a chat that just opened: there is nowhere to travel from. */
  behavior?: ScrollBehavior;
}

/** Brings a message into view and lights it; returns a way back to where the reader was. */
export function jumpToMessage(
  messageId: string,
  { word, behavior = "smooth" }: JumpOptions = {},
): (() => void) | null {
  const target = document.querySelector<HTMLElement>(
    `[data-chat-message-id="${CSS.escape(messageId)}"]`,
  );
  if (!target) return null;
  const scroller = scrollParent(target);
  const top = scroller?.scrollTop ?? 0;
  const place = (word && findElementWithText(target, word)) || target;
  place.scrollIntoView({ block: "center", behavior });
  target.animate(
    [{ backgroundColor: "var(--hk-accent-soft)" }, { backgroundColor: "transparent" }],
    { duration: 1400, easing: "ease-out" },
  );
  return scroller ? () => scroller.scrollTo({ top, behavior: "smooth" }) : null;
}

/** For a message on its way in, as after switching branches: looks for it for a few frames. */
export function jumpWhenShown(messageId: string, options?: JumpOptions, frames = 30): void {
  requestAnimationFrame(() => {
    const shown = document.querySelector(`[data-chat-message-id="${CSS.escape(messageId)}"]`);
    if (shown) jumpToMessage(messageId, options);
    else if (frames > 0) jumpWhenShown(messageId, options, frames - 1);
  });
}

function findElementWithText(root: HTMLElement, text: string): HTMLElement | null {
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const { textContent, parentElement } = nodes.currentNode;
    if (textContent?.includes(text)) return parentElement;
  }
  return null;
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}
