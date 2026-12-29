import { beforeEach, describe, expect, it } from "vitest";
import { useShellPreferences } from "./shell-store";

describe("right sidebar panels", () => {
  beforeEach(() => useShellPreferences.setState({ rightOpen: false, rightPanel: "this-chat" }));

  it("opens on a panel, switches between panels, and closes the one showing", () => {
    const { toggleRightPanel } = useShellPreferences.getState();
    toggleRightPanel("chat-settings");
    expect(useShellPreferences.getState()).toMatchObject({
      rightOpen: true,
      rightPanel: "chat-settings",
    });
    toggleRightPanel("pinned");
    expect(useShellPreferences.getState()).toMatchObject({
      rightOpen: true,
      rightPanel: "pinned",
    });
    toggleRightPanel("this-chat");
    expect(useShellPreferences.getState()).toMatchObject({
      rightOpen: true,
      rightPanel: "this-chat",
    });
    toggleRightPanel("this-chat");
    expect(useShellPreferences.getState().rightOpen).toBe(false);
  });

  it("keeps a note's panel apart from a chat's", () => {
    useShellPreferences.getState().toggleNotePanel("refine");
    expect(useShellPreferences.getState()).toMatchObject({
      rightOpen: true,
      notePanel: "refine",
      rightPanel: "this-chat",
    });
    useShellPreferences.getState().toggleNotePanel("refine");
    expect(useShellPreferences.getState().rightOpen).toBe(false);
  });
});
