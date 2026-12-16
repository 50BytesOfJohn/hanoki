import { cloneElement, isValidElement, type ReactElement } from "react";

import { cn } from "./cn";

// For Hanoki's own layout parts: `render` swaps the element, as UI SDK parts do, keeping our
// classes and the caller's props merged.
function renderWith(
  render: ReactElement | undefined,
  fallback: ReactElement<{ className?: string }>,
): ReactElement {
  if (!render || !isValidElement<{ className?: string }>(render)) return fallback;
  return cloneElement(render, {
    ...fallback.props,
    ...render.props,
    className: cn(fallback.props.className, render.props.className),
  });
}

export { renderWith };
