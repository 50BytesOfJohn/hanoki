import { supportsCanvasMaterial } from "@shared/canvas";
import { app, BrowserWindow, shell } from "electron";
import path from "node:path";

import { isTrustedRendererUrl, type TrustedSenderRegistry } from "../ipc/trusted-senders";
import { WINDOW_TOOLBAR_HEIGHT, WINDOW_TRAFFIC_LIGHTS_POSITION } from "@shared/window-chrome";

export interface CreateMainWindowOptions {
  trustedSenders: TrustedSenderRegistry;
  onClosed?: () => void;
}

function getMainWindowIconPath(): string | undefined {
  if (process.platform === "linux") {
    return app.isPackaged
      ? path.join(process.resourcesPath, "icon.png")
      : path.join(__dirname, "../../assets/icons/icon.png");
  }

  if (process.platform === "win32") {
    return path.join(__dirname, "../../assets/icons/icon.ico");
  }

  return undefined;
}

export function createMainWindow(options: CreateMainWindowOptions): BrowserWindow {
  const isMac = process.platform === "darwin";
  const windowIconPath = getMainWindowIconPath();

  const mainWindow = new BrowserWindow({
    // Electron restores the saved bounds and display mode over these defaults.
    name: "main",
    windowStatePersistence: true,
    // Wide enough for the page with both sidebars open.
    width: 1200,
    height: 800,
    autoHideMenuBar: process.platform === "linux",
    ...(windowIconPath ? { icon: windowIconPath } : {}),
    ...(isMac
      ? {
          // macOS needs a transparent native backing even when the renderer starts opaque.
          transparent: true,
          backgroundColor: "#00000000",
          visualEffectState: "active" as const,
          titleBarStyle: "hiddenInset" as const,
          trafficLightPosition: WINDOW_TRAFFIC_LIGHTS_POSITION,
          titleBarOverlay: {
            color: "#00000000",
            symbolColor: "#ffffff",
            height: WINDOW_TOOLBAR_HEIGHT,
          },
        }
      : {}),
    title: "Hanoki",
    webPreferences: {
      additionalArguments: supportsCanvasMaterial(process.platform, process.getSystemVersion())
        ? ["--hanoki-canvas-materials"]
        : [],
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  options.trustedSenders.registerTrustedWebContents(mainWindow.webContents);

  mainWindow.on("closed", () => {
    options.onClosed?.();
  });

  mainWindow.webContents.on("destroyed", () => {
    options.trustedSenders.unregisterTrustedWebContents(mainWindow.webContents.id);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https:") || url.startsWith("http:")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedRendererUrl(url)) {
      event.preventDefault();
    }
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  return mainWindow;
}
