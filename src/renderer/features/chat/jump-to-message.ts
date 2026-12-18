/** Brings a message into view and lights it; returns a way back to where the reader was. */
export function jumpToMessage(messageId: string): (() => void) | null {
  const target = document.querySelector<HTMLElement>(
    `[data-chat-message-id="${CSS.escape(messageId)}"]`,
  );
  if (!target) return null;
  const scroller = scrollParent(target);
  const top = scroller?.scrollTop ?? 0;
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.animate(
    [{ backgroundColor: "var(--hk-accent-soft)" }, { backgroundColor: "transparent" }],
    { duration: 1400, easing: "ease-out" },
  );
  return scroller ? () => scroller.scrollTo({ top, behavior: "smooth" }) : null;
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}
