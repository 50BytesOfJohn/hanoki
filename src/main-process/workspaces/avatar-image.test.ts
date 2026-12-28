import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  MAX_WORKSPACE_AVATAR_BYTES,
  parseWorkspaceAvatarImageUrl,
  toWorkspaceAvatarImageUrl,
} from "@shared/workspace/workspace-avatar";
import { closeAppDatabase, getAppDatabase, initializeAppDatabase } from "../db/database";
import { workspaces } from "../db/schema";
import { createUuidV7 } from "../db/uuidv7";
import { createWorkspaceService } from "../services/workspace-service";
import { readAvatarImage } from "./avatar-image";
import { getWorkspacePaths } from "./filesystem";
import { createWorkspace } from "./repository";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-avatars-"));
const png = (content: string) => Buffer.from(`\u0089PNG\r\n\u001a\n${content}`, "latin1");
const service = createWorkspaceService();
const add = () => createWorkspace({ id: createUuidV7(), name: "Writing" }).id;

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
});

afterAll(() => {
  closeAppDatabase();
  delete process.env["HANOKI_USER_DATA_DIR"];
  rmSync(testDataDirectory, { recursive: true, force: true });
});

describe("workspace avatars", () => {
  it("starts with the picture drawn from the name", () => {
    const info = service.listWorkspaces().find(({ id }) => id === add());
    expect(info?.avatar).toBeUndefined();
  });

  it("stores a copy of an image and shows it", async () => {
    const id = add();
    const info = await service.setWorkspaceAvatarImage(id, png("one"));
    expect(info.avatar).toBe("image");
    const url = parseWorkspaceAvatarImageUrl(toWorkspaceAvatarImageUrl(id, info.avatarImageId!));
    const image = await readAvatarImage(url!.workspaceId, url!.imageId);
    expect(image?.mediaType).toBe("image/png");
    expect(Buffer.from(image!.data)).toEqual(png("one"));
  });

  it("keeps the image while another picture is shown", async () => {
    const id = add();
    const { avatarImageId } = await service.setWorkspaceAvatarImage(id, png("one"));
    expect(service.updateWorkspace(id, { avatar: "preset:fox" })).toMatchObject({
      avatar: "preset:fox",
      avatarImageId,
    });
    expect(service.updateWorkspace(id, { avatar: null }).avatar).toBeUndefined();
    expect(await readAvatarImage(id, avatarImageId!)).not.toBeNull();
    expect(service.updateWorkspace(id, { avatar: "image" }).avatar).toBe("image");
  });

  it("removes the earlier image when it is replaced", async () => {
    const id = add();
    const first = await service.setWorkspaceAvatarImage(id, png("one"));
    const second = await service.setWorkspaceAvatarImage(id, png("two"));
    expect(await readAvatarImage(id, first.avatarImageId!)).toBeNull();
    expect(readdirSync(getWorkspacePaths(id).assetsDir)).toEqual([
      `avatar-${second.avatarImageId}`,
    ]);
  });

  it("refuses what isn't an image, is too heavy, or was never added", async () => {
    const id = add();
    await expect(service.setWorkspaceAvatarImage(id, Buffer.from("<svg/>"))).rejects.toThrow(
      "couldn't read",
    );
    await expect(
      service.setWorkspaceAvatarImage(id, Buffer.alloc(MAX_WORKSPACE_AVATAR_BYTES + 1)),
    ).rejects.toThrow("too large");
    expect(() => service.updateWorkspace(id, { avatar: "image" })).toThrow("no image");
  });

  it("falls back to the name when a stored picture isn't known", () => {
    const id = createUuidV7();
    getAppDatabase()
      .insert(workspaces)
      .values({ id, name: "Later", avatar: "preset:from-the-future", settings: {} })
      .run();
    expect(service.listWorkspaces().find((info) => info.id === id)?.avatar).toBeUndefined();
  });

  it("only reads avatar files by a valid workspace and image", async () => {
    const image = "a".repeat(64);
    expect(parseWorkspaceAvatarImageUrl(`hanoki-file://avatar/x/${image}/more`)).toBeNull();
    expect(parseWorkspaceAvatarImageUrl("hanoki-file://avatar/x/../../secret")).toBeNull();
    expect(await readAvatarImage("..", image)).toBeNull();
  });
});
