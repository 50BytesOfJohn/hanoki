import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { lockCheckout } from "./checkout-lock";

const modulePath = path.resolve(import.meta.dirname, "checkout-lock.ts");
let checkoutDir: string;
let owner: ChildProcess | null = null;

beforeEach(async () => {
  checkoutDir = await mkdtemp(path.join(tmpdir(), "hanoki-lock-"));
});

afterEach(async () => {
  owner?.kill("SIGKILL");
  owner = null;
  await rm(checkoutDir, { recursive: true, force: true });
});

async function lockFromAnotherProcess() {
  const script = `
    const { lockCheckout } = await import(${JSON.stringify(modulePath)});
    await lockCheckout(${JSON.stringify(checkoutDir)});
    console.log("locked");
    setInterval(() => {}, 1000);
  `;
  const child = spawn(
    process.execPath,
    ["--experimental-strip-types", "--input-type=module", "-e", script],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  owner = child;
  await once(child.stdout, "data");
  return child;
}

describe("lockCheckout", () => {
  it("refuses a checkout another process holds, and names that process", async () => {
    const child = await lockFromAnotherProcess();
    await expect(lockCheckout(checkoutDir)).rejects.toThrow(`process ${child.pid}`);
  });

  it("takes over after the owner was killed", async () => {
    const child = await lockFromAnotherProcess();
    child.kill("SIGKILL");
    await once(child, "exit");
    await expect(lockCheckout(checkoutDir)).resolves.toBeUndefined();
  });

  it("can be taken again by the process that holds it", async () => {
    await lockCheckout(checkoutDir);
    await expect(lockCheckout(checkoutDir)).resolves.toBeUndefined();
  });
});
