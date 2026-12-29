import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { connect, createServer } from "node:net";
import path from "node:path";

const OWNER_REPLY_TIMEOUT_MS = 2_000;

/**
 * A socket rather than a lock file: the system closes it when its process ends, however it
 * ends, so a crash never leaves the checkout locked. It lives in `/tmp` and not
 * `os.tmpdir()`, because TMPDIR can differ between the terminals that must see each other.
 */
function lockAddress(checkoutDir: string): string {
  const id = createHash("sha256").update(realpathSync(checkoutDir)).digest("hex").slice(0, 16);
  return process.platform === "win32"
    ? path.join("\\\\.\\pipe", `hanoki-forge-${id}`)
    : `/tmp/hanoki-forge-${id}.sock`;
}

/** Resolves to false when another process already listens there, or left its socket behind. */
function listen(address: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const server = createServer((socket) => {
      socket.on("error", () => socket.destroy());
      socket.end(String(process.pid));
    });
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    server.listen(address, () => {
      // Held until the process ends, without keeping it alive.
      server.unref();
      resolve(true);
    });
  });
}

/** The owner's process id, "unknown" if it doesn't say, or null when nothing listens. */
function readOwner(address: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let reply = "";
    const socket = connect(address);
    socket.setTimeout(OWNER_REPLY_TIMEOUT_MS, () => {
      socket.destroy();
      resolve("unknown");
    });
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => (reply += chunk));
    socket.on("end", () => resolve(reply || "unknown"));
    socket.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "ECONNREFUSED" || error.code === "ENOENT") resolve(null);
      else reject(error);
    });
  });
}

/**
 * Lets one Electron Forge process at a time use a checkout, until that process ends.
 *
 * Forge's Vite plugin deletes `.vite` before it starts or packages the app, even when the
 * start then fails because the port is taken. An app already running from the checkout loses
 * its preload script that way, and its window goes blank on the next reload.
 */
export async function lockCheckout(checkoutDir: string): Promise<void> {
  const address = lockAddress(checkoutDir);
  if (await listen(address)) return;

  let owner = await readOwner(address);
  if (owner === null) {
    if (process.platform !== "win32") await unlink(address).catch(() => {});
    if (await listen(address)) return;
    owner = await readOwner(address);
  }

  // Forge can run the same hook more than once, for example for each architecture.
  if (owner === String(process.pid)) return;

  throw new Error(
    `Electron Forge is already running in ${checkoutDir} (process ${owner ?? "unknown"}). ` +
      "Starting or packaging here would delete the .vite folder it runs from and blank its window. " +
      "Stop it first, or use a separate git worktree.",
  );
}
