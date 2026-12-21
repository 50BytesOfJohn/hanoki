import * as React from "react";

/**
 * Typing that isn't saved yet (a new provider's key, a new workspace's name). While a section
 * reports it, Settings asks before Escape or the scrim closes it (DECISIONS.md, Settings · the
 * container: Saving).
 */
export const SettingsDirtyContext = React.createContext<(dirty: boolean) => void>(() => {});

export function useSettingsDirty(dirty: boolean) {
  const setDirty = React.useContext(SettingsDirtyContext);
  React.useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
}
