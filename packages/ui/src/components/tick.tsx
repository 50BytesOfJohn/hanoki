// Tick: marks the choice in use in a popup list (a menu, a select, the model picker), where a
// ground already means the pointer. 12 px, in the row's own text colour, never sage.
// Lists in the sidebars mark the open item with a ground instead (Row `current`).
import { Tick02Icon } from "@hugeicons/core-free-icons";

import { Icon } from "./icon";

function Tick({ className }: { className?: string }) {
  return <Icon icon={Tick02Icon} size={12} data-slot="tick" className={className} />;
}

export { Tick };
