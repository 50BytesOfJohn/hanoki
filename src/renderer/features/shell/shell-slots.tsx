import * as React from "react";
import { createPortal } from "react-dom";

/**
 * Places in the window frame that the focused page fills: the right sidebar and the status bar.
 * The focused chat pane portals into them, so they read that pane's chat state (its messages,
 * model and scroll) without a second copy of it.
 */
type SlotName = "right-sidebar" | "status-bar";

type Slots = Partial<Record<SlotName, HTMLElement | null>>;

const SlotsContext = React.createContext<{
  slots: Slots;
  register: (name: SlotName, node: HTMLElement | null) => void;
} | null>(null);

export function ShellSlotsProvider({ children }: { children: React.ReactNode }) {
  const [slots, setSlots] = React.useState<Slots>({});
  const register = React.useCallback((name: SlotName, node: HTMLElement | null) => {
    setSlots((current) => (current[name] === node ? current : { ...current, [name]: node }));
  }, []);
  const value = React.useMemo(() => ({ slots, register }), [slots, register]);
  return <SlotsContext.Provider value={value}>{children}</SlotsContext.Provider>;
}

/** The element a slot renders into: `<div ref={useShellSlotRef("status-bar")} />`. */
export function useShellSlotRef(name: SlotName) {
  const context = React.useContext(SlotsContext);
  const register = context?.register;
  return React.useCallback((node: HTMLElement | null) => register?.(name, node), [name, register]);
}

export function ShellPortal({ name, children }: { name: SlotName; children: React.ReactNode }) {
  const node = React.useContext(SlotsContext)?.slots[name];
  return node ? createPortal(children, node) : null;
}
