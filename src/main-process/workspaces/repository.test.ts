import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { closeAppDatabase, getAppDatabase, initializeAppDatabase } from "../db/database";
import { workspaces } from "../db/schema";
import { createWorkspace, listWorkspaceInfoRows, reorderWorkspaces } from "./repository";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-workspaces-repo-"));
const listIds = () => listWorkspaceInfoRows().map((workspace) => workspace.id);

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
});

afterAll(() => {
  closeAppDatabase();
  delete process.env["HANOKI_USER_DATA_DIR"];
  rmSync(testDataDirectory, { recursive: true, force: true });
});

describe("workspace order", () => {
  beforeEach(() => {
    getAppDatabase().delete(workspaces).run();
    // As the migration leaves them: no order of their own yet.
    getAppDatabase()
      .insert(workspaces)
      .values(["a", "b", "c", "d"].map((id) => ({ id, name: id, position: 0, settings: {} })))
      .run();
  });

  it("keeps the order from before workspaces could be moved", () => {
    expect(listIds()).toEqual(["a", "b", "c", "d"]);
  });

  it("saves a new order and adds new workspaces at the end", () => {
    reorderWorkspaces(["d", "a", "b", "c"]);
    createWorkspace({ id: "0", name: "New" });
    expect(listIds()).toEqual(["d", "a", "b", "c", "0"]);
  });

  it("keeps workspaces the caller didn't know about and ignores unknown ids", () => {
    reorderWorkspaces(["d", "gone", "b", "d"]);
    expect(listIds()).toEqual(["d", "b", "a", "c"]);
  });
});
