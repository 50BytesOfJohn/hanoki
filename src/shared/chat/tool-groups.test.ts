import { describe, expect, it } from "vitest";

import { DEFAULT_TOOL_DEFAULTS, resolveChatTools } from "./tool-groups";

describe("resolveChatTools", () => {
  it("follows the app-wide defaults until the chat chooses", () => {
    expect(resolveChatTools({}, DEFAULT_TOOL_DEFAULTS)).toEqual({
      web: true,
      files: true,
      terminal: true,
      hanoki: false,
    });
  });

  it("keeps a chat's own choice either way", () => {
    expect(
      resolveChatTools({ terminalEnabled: false, hanokiEnabled: true }, DEFAULT_TOOL_DEFAULTS),
    ).toEqual({ web: true, files: true, terminal: false, hanoki: true });
  });
});
