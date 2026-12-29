import { Canvas, useCanvasGround, usePageGround } from "@/features/appearance/canvas";
import "@/features/appearance/follow-workspace";
import type * as React from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { ToastRegion } from "@hanoki/ui/components/toast";
import { cn } from "cn";

import { useIgnoreStrayFileDrops } from "@/features/chat/attachments/use-file-drop";
import { ChatTabsBar, useChatTabsPosition } from "@/features/chat/chat-tabs";
import { WINDOW_TRAFFIC_LIGHTS_SPACER } from "@shared/window-chrome";
import { openNewTab } from "@/features/new-tab/open-new-tab";
import { StatusBarMascot } from "@/features/mascot/status-bar-mascot";
import { SearchDialog } from "@/features/search/search-dialog";
import { SettingsDialog } from "@/features/settings/settings-dialog";
import { LeftRail } from "./left-rail";
import { RightRail } from "./right-rail";
import { useRightSidebar } from "./right-sidebar";
import { ShellSlotsProvider, useShellSlotRef } from "./shell-slots";
import { useShellPreferences } from "./shell-store";

const LEFT_WIDTH = 248;
const RIGHT_WIDTH = 288;

/**
 * The window (DECISIONS.md, Layout and Composer): two rails, two flat sidebars on the frame,
 * the page in the middle, the status bar under the page only. Dark is the decided frame; light
 * mode has not had its round yet, so the window stays dark.
 */
export function AppShell({
  leftSidebar,
  children,
}: {
  leftSidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  useIgnoreStrayFileDrops();
  return (
    <ShellSlotsProvider>
      <ShellFrame leftSidebar={leftSidebar}>{children}</ShellFrame>
      <SettingsDialog />
      <SearchDialog />
    </ShellSlotsProvider>
  );
}

function ShellFrame({
  leftSidebar,
  children,
}: {
  leftSidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  const leftOpen = useShellPreferences((s) => s.leftOpen);
  const { kind: rightKind, panelName, isOpen: rightOpen } = useRightSidebar();
  const toggleLeft = useShellPreferences((s) => s.toggleLeft);
  const toggleRight = useShellPreferences((s) => s.toggleRight);
  const tabsOnTop = useChatTabsPosition() !== "sidebar" || !leftOpen;
  const rightSlot = useShellSlotRef("right-sidebar");
  const statusSlot = useShellSlotRef("status-bar");
  const ground = useCanvasGround();
  const pageGround = usePageGround();

  useHotkey("Mod+B", toggleLeft, { ignoreInputs: false });
  useHotkey("Mod+Alt+B", toggleRight, { enabled: rightKind !== null, ignoreInputs: false });

  const style = {
    gridTemplateColumns: `40px ${leftOpen ? LEFT_WIDTH : 0}px minmax(0, 1fr) ${rightOpen ? RIGHT_WIDTH : 0}px 40px`,
    gridTemplateRows: "38px minmax(0, 1fr) 32px",
  } satisfies React.CSSProperties;

  const toastPlace = {
    "--hk-toast-top": "82px",
    "--hk-toast-end": `${52 + (rightOpen ? RIGHT_WIDTH + 6 : 0)}px`,
  } as React.CSSProperties;

  return (
    <div
      data-hk-scope=""
      data-hk-theme="dark"
      data-hk-density="compact"
      data-hk-canvas={ground}
      className="relative isolate grid h-full w-full overflow-hidden bg-transparent"
      data-hk-page={pageGround["data-hk-page"]}
      style={{ ...style, ...pageGround.style }}
    >
      <Canvas />
      <header className="col-span-full flex min-w-0 items-center pe-2 [-webkit-app-region:drag]">
        <div
          aria-hidden
          data-slot="traffic-lights-spacer"
          className="shrink-0"
          style={{
            width: window.electronAPI.platform === "darwin" ? WINDOW_TRAFFIC_LIGHTS_SPACER + 6 : 8,
          }}
        />
        {/* Before the tabs, not after them: it keeps its place however many are open, and stays
            here when the tabs are in the sidebar. */}
        <Button
          size="s"
          icon={Add01Icon}
          label="New tab"
          shortcut="mod+t"
          className="ms-1.5 [-webkit-app-region:no-drag]"
          onClick={() => openNewTab()}
        />
        <div className="flex h-full min-w-0 flex-1 ps-1.5 [&_[role=tablist]]:[-webkit-app-region:no-drag]">
          {tabsOnTop ? <ChatTabsBar /> : null}
        </div>
      </header>

      <div className="row-span-2">
        <LeftRail />
      </div>
      <aside
        aria-label="Library"
        hidden={!leftOpen}
        className="row-span-2 min-h-0 min-w-0 overflow-hidden"
      >
        {leftOpen ? leftSidebar : null}
      </aside>

      {/* Placed explicitly: a closed sidebar is display: none and would otherwise pull the page into
          its column. Beside a closed sidebar the page meets the rail, whose island already sits
          4 px in, so the gap matches the one at the window edge. */}
      <main
        className={cn(
          "col-start-3 row-start-2 min-h-0 min-w-0",
          leftOpen && "ps-1.5",
          rightOpen && "pe-1.5",
        )}
      >
        {children}
      </main>

      <aside
        ref={rightSlot}
        aria-label={panelName}
        hidden={!rightOpen}
        className="col-start-4 row-span-2 row-start-2 min-h-0 min-w-0 overflow-hidden"
      />
      <div className="col-start-5 row-span-2 row-start-2">
        <RightRail />
      </div>

      <footer
        className={cn(
          "col-start-3 row-start-3 flex min-w-0 items-center justify-end px-1.5 text-hk-label whitespace-nowrap text-hk-muted",
          leftOpen && "ms-1.5",
          rightOpen && "me-1.5",
        )}
      >
        {/* Beside the slot, not in it: the mascot is the window's, and walks where the page's text
            leaves room. */}
        <StatusBarMascot />
        <div ref={statusSlot} className="flex min-w-0 items-center justify-end gap-1" />
      </footer>

      {/* Top right of the page, under its header (DECISIONS.md, Notifications). */}
      <ToastRegion style={toastPlace} />
    </div>
  );
}
