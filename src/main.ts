import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { installApplicationMenu, setUnreadChatCount } from "./main-process/app/application-menu";
import { bootstrapBackend } from "./main-process/app/bootstrap-backend";
import { createMainWindow } from "./main-process/app/create-main-window";
import { handleSquirrelStartup } from "./main-process/app/squirrel-startup";
import { getUpdateState, initUpdater } from "./main-process/app/updater";
import {
  handleAttachmentProtocol,
  registerAttachmentScheme,
} from "./main-process/attachments/protocol";
import { deleteUnusedAttachments } from "./main-process/attachments/store";
import { closeAppDatabase } from "./main-process/db/database";
import { registerIpcHandlers } from "./main-process/ipc";
import { getDefaultAppIdentifier } from "./main-process/system/paths";
import {
  SYSTEM_EVENT_CHANNEL,
  SYSTEM_STATE_CHANNEL,
  type SystemEvent,
  type SystemState,
} from "./shared/events";

const APP_NAME = "Hanoki";
const APP_IDENTIFIER = getDefaultAppIdentifier();
// A stuck terminal must not keep the app alive after the user quit it.
const SHUTDOWN_TIMEOUT_MS = 3_000;

app.setName(APP_NAME);
app.setPath("userData", path.join(app.getPath("appData"), APP_IDENTIFIER));
registerAttachmentScheme();

// Opt-in CDP endpoint for driving the app in development, e.g.
// HANOKI_DEBUG_CDP=9222 pnpm start
if (process.env.HANOKI_DEBUG_CDP) {
  app.commandLine.appendSwitch("remote-debugging-port", process.env.HANOKI_DEBUG_CDP);
}

if (process.platform === "win32") {
  app.setAppUserModelId(APP_IDENTIFIER);
}

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (handleSquirrelStartup()) {
  app.quit();
}

// Enforce a single running instance. If a second instance is launched,
// focus the existing window and quit the new one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let mainWindow: BrowserWindow | null = null;
  let backend: ReturnType<typeof bootstrapBackend> | null = null;
  let aiServer: { port: number; close: () => void } | null = null;
  let shutdownStarted = false;
  let aiServerState: SystemState["aiServer"] = { status: "idle", port: null, error: null };

  function broadcastSystemEvent(event: SystemEvent) {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send(SYSTEM_EVENT_CHANNEL, event);
    }
  }

  function getSystemState(): SystemState {
    return { aiServer: aiServerState, update: getUpdateState() };
  }

  async function startAiServer() {
    try {
      aiServerState = { status: "starting", port: null, error: null };
      broadcastSystemEvent({ type: "ai-server:starting" });
      const { createAiServer } = await import("./main-process/server");
      aiServer = await createAiServer({
        onChatTreeChanged: (event) => {
          broadcastSystemEvent({ type: "chat-tree:changed", ...event });
        },
        onChatMessagesChanged: (event) => {
          broadcastSystemEvent({ type: "chat:messages-changed", ...event });
        },
        onChatCostUpdated: (event) => {
          broadcastSystemEvent({ type: "chat:cost-updated", ...event });
        },
        onChatGenerationRequested: (event) => {
          broadcastSystemEvent({ type: "chat:generation-requested", ...event });
        },
        onMcpServersChanged: () => {
          broadcastSystemEvent({ type: "mcp-servers:changed" });
        },
        flushMarkdownContent: (id) => {
          if (!backend) throw new Error("Backend is not initialized.");
          return backend.services.chatTree.flushMarkdownContent(id);
        },
        terminals: backend?.services.terminals,
      });
      aiServerState = { status: "ready", port: aiServer.port, error: null };
      broadcastSystemEvent({ type: "ai-server:ready", port: aiServer.port });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[ai-server] Failed to start:", message);
      aiServerState = { status: "error", port: null, error: message };
      broadcastSystemEvent({ type: "ai-server:error", error: message });
    }
  }

  function startProviderModelSyncOnStartup() {
    if (!backend) {
      throw new Error("Backend is not initialized.");
    }

    queueMicrotask(() => {
      if (!backend) {
        return;
      }

      void backend.services.providers.syncProvidersOnStartup().catch((error) => {
        console.error("Startup provider model sync crashed.", error);
      });
    });
  }

  function flushPendingMarkdown(): boolean {
    try {
      backend?.services.chatTree.flushAllMarkdownContent();
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      dialog.showErrorBox(
        "Markdown save failed",
        `Hanoki could not save every open Markdown document. The app will stay open.\n\n${message}`,
      );
      return false;
    }
  }

  function openMainWindow() {
    if (!backend) {
      throw new Error("Backend is not initialized.");
    }

    mainWindow = createMainWindow({
      trustedSenders: backend.trustedSenders,
      onClosed: () => {
        mainWindow = null;
        setUnreadChatCount(0);
      },
    });
    mainWindow.on("close", (event) => {
      if (!flushPendingMarkdown()) event.preventDefault();
    });
  }

  // When a second instance is attempted, bring the existing window to front.
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app
    .whenReady()
    .then(() => {
      if (!app.isPackaged && process.platform === "darwin") {
        app.dock?.setIcon(path.join(app.getAppPath(), "assets/icons/icon-macos.png"));
      }

      try {
        backend = bootstrapBackend({
          onProviderModelsSyncCompleted: ({ providerId, status }) => {
            broadcastSystemEvent({
              type: "providers:model-sync:completed",
              providerId,
              status,
            });
          },
          onProvidersStartupModelSyncCompleted: ({
            totalProviders,
            succeededProviders,
            failedProviders,
          }) => {
            broadcastSystemEvent({
              type: "providers:start-model-sync:completed",
              totalProviders,
              succeededProviders,
              failedProviders,
            });
          },
        });
        registerIpcHandlers(backend.ipcContext);
        handleAttachmentProtocol();
        installApplicationMenu({
          services: backend.services,
          broadcast: broadcastSystemEvent,
        });
        ipcMain.handle(SYSTEM_STATE_CHANNEL, () => getSystemState());
        initUpdater({ broadcast: broadcastSystemEvent });
        openMainWindow();
        startProviderModelSyncOnStartup();
        void deleteUnusedAttachments().catch((error) => {
          console.error("[attachments] Clean-up failed.", error);
        });
        void startAiServer();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        dialog.showErrorBox("Startup failed", `The app could not initialize.\n\n${message}`);
        app.quit();
      }
    })
    .catch((error) => {
      console.error("Electron app failed before initialization.", error);
      app.quit();
    });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      openMainWindow();
    }
  });

  // Nothing is torn down here: a window can still cancel the quit, and it needs
  // the database while it closes. Failing to save cancels the quit.
  app.on("before-quit", (event) => {
    if (!flushPendingMarkdown()) event.preventDefault();
  });

  // Every window has closed and the quit can no longer be cancelled. Close the
  // SQLite connection before the process exits so WAL is checkpointed and no
  // data is left in a partial write state.
  app.on("will-quit", (event) => {
    event.preventDefault();
    if (shutdownStarted) return;
    shutdownStarted = true;
    aiServer?.close();
    void (async () => {
      try {
        await Promise.race([
          backend?.services.terminals.disposeAll(),
          new Promise((resolve) => setTimeout(resolve, SHUTDOWN_TIMEOUT_MS)),
        ]);
      } catch (error) {
        console.error("[terminal] Failed to finish terminal shutdown.", error);
      } finally {
        try {
          closeAppDatabase();
        } finally {
          // Not app.quit(): that would emit will-quit again.
          app.exit(0);
        }
      }
    })();
  });
}
