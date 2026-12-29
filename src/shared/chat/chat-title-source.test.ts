import { describe, expect, it } from "vitest";
import { buildChatTitleSource, firstUserTitleLine } from "./chat-title-source";

describe("Chat title source", () => {
  it("packs the opening message and the next three, and nothing else", () => {
    expect(
      buildChatTitleSource([
        { role: "system", text: "You are a tool dump" },
        { role: "user", text: "Rewrite the bridge collapse." },
        { role: "assistant", text: "Here it is." },
        { role: "user", text: "Keep the archivist." },
        { role: "user", text: "Cut the weather." },
        { role: "user", text: "End on the lantern." },
        { role: "user", text: "Now a new chapter." },
        { role: "tool", text: "search results" },
      ]),
    ).toBe(
      "<chat>\nUser: Rewrite the bridge collapse.\nUser: Keep the archivist.\nUser: Cut the weather.\nUser: End on the lantern.\n</chat>\n\nName this chat.",
    );
  });

  it("reaches past a long setup and keeps both ends of a long paste", () => {
    const setup = "Shared rules. ".repeat(150);
    expect(buildChatTitleSource([{ role: "user", text: `${setup}Kael stays.` }])).toContain(
      "Kael stays.",
    );

    const source = buildChatTitleSource([
      { role: "user", text: `Translate this: ${"x".repeat(20_000)} Into Polish.` },
    ]);
    expect(source).toContain("Translate this:");
    expect(source).toContain("Into Polish.");
    expect(source!.length).toBeLessThan(4_100);
  });

  it("falls back to the reply and rejects empty transcripts", () => {
    expect(buildChatTitleSource([{ role: "assistant", text: "Welcome." }])).toBe(
      "<chat>\nAssistant: Welcome.\n</chat>\n\nName this chat.",
    );
    expect(buildChatTitleSource([{ role: "user", text: "  " }])).toBeNull();
    expect(firstUserTitleLine([{ role: "user", text: "Fix the ending." }])).toBe("Fix the ending.");
  });
});
