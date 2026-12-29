import { describe, expect, it } from "vitest";
import {
  CHAT_TITLE_MAX_LENGTH,
  GENERATED_TITLE_MAX_LENGTH,
  parseChatTitle,
  sanitizeGeneratedTitle,
  titleFromModelText,
} from "./chat-title";

describe("titleFromModelText", () => {
  it("reads JSON and strips quotes, emoji, and trailing punctuation", () => {
    expect(titleFromModelText('{"title":"\\"Bridge collapse for Kael.\\" 🌧️"}', "chat")).toBe(
      "Bridge collapse for Kael",
    );
  });

  it("caps the title and makes note titles filename-safe", () => {
    expect(sanitizeGeneratedTitle("a".repeat(80), "chat")).toHaveLength(GENERATED_TITLE_MAX_LENGTH);
    expect(sanitizeGeneratedTitle("Ch 03 / The Bridge:", "note")).toBe("Ch 03 The Bridge");
  });

  it("keeps apostrophes inside words", () => {
    expect(sanitizeGeneratedTitle("'Theo’s don't-wake-me list'")).toBe("Theo’s don't-wake-me list");
  });

  it("rejects an answer or refusal in place of a title", () => {
    expect(titleFromModelText("I'm not able to write this story. ".repeat(5), "chat")).toBeNull();
  });

  it("rejects an empty title", () => {
    expect(titleFromModelText("   ", "chat")).toBeNull();
    expect(titleFromModelText('{"title":""}', "note")).toBeNull();
  });
});

describe("parseChatTitle", () => {
  it("says which rule a title breaks", () => {
    expect(parseChatTitle("a".repeat(CHAT_TITLE_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: `must be at most ${CHAT_TITLE_MAX_LENGTH} characters`,
    });
  });
});
