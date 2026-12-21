import * as React from "react";

/** The settings page's scroll container, for lists that virtualise against it. */
export const SettingsScrollContext = React.createContext<React.RefObject<HTMLDivElement | null>>({
  current: null,
});
