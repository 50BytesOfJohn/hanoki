import { flushSync } from "react-dom";

// --hk-motion-base. The Web Animations API takes a number, not a CSS variable.
const DURATION_MS = 180;

// Runs `commit`, which changes the order of `items`, and slides each from where it was to where it
// is now. The one under the pointer is left out: it follows the pointer until it drops.
function glide(items: () => { key: string; el: HTMLElement }[], commit: () => void) {
  const before = new Map(items().map(({ key, el }) => [key, el.getBoundingClientRect().top]));
  flushSync(commit);
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const settled = items().filter(({ el }) => !el.hasAttribute("data-dragging") && el.animate);
  for (const { el } of settled) {
    el.getAnimations()
      .find(({ id }) => id === "glide")
      ?.cancel();
  }
  const after = settled.map(({ el }) => el.getBoundingClientRect().top);
  settled.forEach(({ key, el }, index) => {
    const y = (before.get(key) ?? after[index]!) - after[index]!;
    if (!y) return;
    el.animate(
      { transform: [`translateY(${y}px)`, "none"] },
      {
        id: "glide",
        duration: DURATION_MS,
        easing: getComputedStyle(el).getPropertyValue("--hk-ease").trim() || "ease-out",
      },
    );
  });
}

export { glide };
