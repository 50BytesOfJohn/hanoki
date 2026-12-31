import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const openExternal = vi.hoisted(() => vi.fn<(url: string) => Promise<void>>());
vi.mock("electron", () => ({
  app: { getVersion: () => "0.0.0", focus: () => {} },
  shell: { openExternal },
  // Reversible, but never the plain text, so a test can tell what was stored encrypted.
  safeStorage: {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (text: string) => Buffer.from(text).map((byte) => byte ^ 0x5a),
    decryptStringAsync: async (data: Buffer) => ({
      result: Buffer.from(data.map((byte) => byte ^ 0x5a)).toString("utf8"),
    }),
  },
}));

import { closeAppDatabase, initializeAppDatabase } from "../db/database";
import { readMcpCredentials } from "../mcp/credentials";
import { startFakeMcpServer, type FakeMcpServer } from "../mcp/fake-mcp-server";
import { getMcpServerById } from "../mcp/repository";
import { connectStoredMcpServer } from "../mcp/stored-connection";
import { createMcpService } from "./mcp-service";

const dataDirectory = mkdtempSync(join(tmpdir(), "hanoki-mcp-"));
const service = createMcpService();
let fake: FakeMcpServer;

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = dataDirectory;
  initializeAppDatabase();
});
afterAll(() => {
  closeAppDatabase();
  delete process.env["HANOKI_USER_DATA_DIR"];
  rmSync(dataDirectory, { recursive: true, force: true });
});
beforeEach(async () => {
  fake = await startFakeMcpServer();
  // The user's browser: follows the server's redirect back to the app.
  openExternal.mockReset().mockImplementation(async (url) => {
    void fetch(url);
  });
});
afterEach(() => fake.close());

function connect(id: string) {
  const row = getMcpServerById(id);
  if (!row) throw new Error("No such server.");
  return connectStoredMcpServer(row);
}

describe("adding a server", () => {
  it("signs in through the browser and saves what the server offers", async () => {
    const server = await service.addServer(fake.url);

    expect(server).toMatchObject({ name: "Field Notes", url: fake.url, needsSignIn: false });
    expect(server.tools.map(({ name, isReadOnly }) => [name, isReadOnly])).toEqual([
      ["list_notes", true],
      ["delete_note", false],
    ]);
    expect(service.listServers()).toContainEqual(server);
    expect(fake.registeredClients[0]?.redirect_uris[0]).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/callback$/,
    );
  });

  it("remembers the marketplace plugin it came from, through a rename", async () => {
    const marketplace = { pluginId: "field-notes", componentId: "server" };
    const { id } = await service.addServer(fake.url, { name: "Notes", marketplace });

    expect(service.renameServer(id, "Mine")).toMatchObject({ name: "Mine", marketplace });
    expect(service.listServers().find((server) => server.id === id)).toMatchObject({ marketplace });
    expect((await service.addServer(fake.url)).marketplace).toBeUndefined();
  });

  it("stores the sign-in only encrypted", async () => {
    const { id } = await service.addServer(fake.url);
    const { tokens } = await readMcpCredentials(id);

    expect(tokens?.access_token).toBeTruthy();
    const stored = JSON.stringify(getMcpServerById(id));
    expect(stored).not.toContain(tokens?.access_token);
    expect(stored).not.toContain(tokens?.refresh_token);
  });

  it("saves nothing when the user cancels, and can start again", async () => {
    const before = service.listServers().length;
    openExternal.mockImplementationOnce(async () => service.cancelSignIn());

    await expect(service.addServer(fake.url)).rejects.toThrow("The sign-in was cancelled.");
    expect(service.listServers()).toHaveLength(before);
    await expect(service.addServer(fake.url)).resolves.toMatchObject({ name: "Field Notes" });
  });

  it("ignores a callback that isn't from this sign-in", async () => {
    openExternal.mockImplementationOnce(async (url) => {
      const callback = new URL(new URL(url).searchParams.get("redirect_uri") ?? "");
      callback.search = "?code=stolen&state=guessed";
      expect((await fetch(callback)).status).toBe(400);
      void fetch(url);
    });
    await expect(service.addServer(fake.url)).resolves.toMatchObject({ needsSignIn: false });
  });

  it("says so when access is denied", async () => {
    openExternal.mockImplementationOnce(async (url) => {
      const params = new URL(url).searchParams;
      const callback = new URL(params.get("redirect_uri") ?? "");
      callback.searchParams.set("error", "access_denied");
      callback.searchParams.set("state", params.get("state") ?? "");
      void fetch(callback);
    });
    await expect(service.addServer(fake.url)).rejects.toThrow("Access wasn't allowed");
  });

  it("explains servers it can't sign in to or find", async () => {
    fake.allowsRegistration = false;
    await expect(service.addServer(fake.url)).rejects.toThrow("doesn't let apps like Hanoki");
    await expect(service.addServer("http://example.com/mcp")).rejects.toThrow("https://");
    await fake.close();
    await expect(service.addServer(fake.url)).rejects.toThrow("couldn't reach this address");
    expect(openExternal).not.toHaveBeenCalled();
  });
});

describe("a stored sign-in", () => {
  it("is refreshed without the browser, also by two chats at once", async () => {
    const { id } = await service.addServer(fake.url);
    openExternal.mockClear();
    fake.expireAccessTokens();

    const connections = await Promise.all([connect(id), connect(id)]);
    expect(connections.map(({ tools }) => Object.keys(tools).length)).toEqual([2, 2]);
    await Promise.all(connections.map((connection) => connection.close()));

    fake.expireAccessTokens();
    await (await connect(id)).close();
    expect(fake.refreshCount).toBeGreaterThanOrEqual(2);
    expect(openExternal).not.toHaveBeenCalled();
    expect(getMcpServerById(id)?.needsSignIn).toBe(false);
  });

  it("asks to sign in again once it was ended, and then works", async () => {
    const { id } = await service.addServer(fake.url);
    openExternal.mockClear();
    fake.revokeEverything();

    await expect(connect(id)).rejects.toThrow();
    expect(getMcpServerById(id)?.needsSignIn).toBe(true);
    expect(openExternal).not.toHaveBeenCalled();
    expect(fake.registeredClients).toHaveLength(1);

    await expect(service.signIn(id)).resolves.toMatchObject({ id, needsSignIn: false });
    await (await connect(id)).close();
  });

  it("survives a sign-in server that is down for a while", async () => {
    const { id } = await service.addServer(fake.url);
    fake.expireAccessTokens();
    fake.isTokenEndpointDown = true;
    await expect(connect(id)).rejects.toThrow();
    expect(getMcpServerById(id)?.needsSignIn).toBe(false);

    fake.isTokenEndpointDown = false;
    await (await connect(id)).close();
  });

  it("leaves with the server", async () => {
    const { id } = await service.addServer(fake.url);
    service.deleteServer(id);
    expect(getMcpServerById(id)).toBeNull();
    expect(() => service.deleteServer(id)).toThrow("no longer exists");
  });
});
