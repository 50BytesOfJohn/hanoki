import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

import { closeAppDatabase, initializeAppDatabase } from "../db/database";
import { createProvider, getProviderById, renameProvider } from "./repository";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-providers-"));

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
});

afterAll(() => {
  closeAppDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
});

it("renames one provider and leaves its settings alone", () => {
  const config = { apiKey: "encrypted" };
  createProvider({ id: "p1", displayName: "OpenRouter", catalogId: "openrouter", config });
  createProvider({ id: "p2", displayName: "OpenRouter", catalogId: "openrouter" });

  expect(renameProvider("p1", "Work")?.displayName).toBe("Work");
  expect(getProviderById("p1")?.config).toEqual(config);
  expect(getProviderById("p2")?.displayName).toBe("OpenRouter");
  expect(renameProvider("missing", "Work")).toBeNull();
});
