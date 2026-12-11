import { describe, expect, it } from "vitest";
import { parseChatMessageMetadata } from "../chat/message-metadata";
import {
  buildTranslationInstructions,
  getTranslationLanguage,
  hashTranslationSource,
  normalizeTranslationLanguageCodes,
} from "./translation";

describe("translation languages", () => {
  it("keeps known codes once, in order", () => {
    expect(normalizeTranslationLanguageCodes(["zh-Hans", "xx", "pl", "zh-Hans", 3])).toEqual([
      "zh-Hans",
      "pl",
    ]);
  });

  it("names the target language in the prompt, not a source language", () => {
    const polish = getTranslationLanguage("pl");
    expect(polish).not.toBeNull();
    const instructions = buildTranslationInstructions(polish!);
    expect(instructions).toContain("natural, fluent Polish");
    expect(instructions).not.toContain("English into");
  });
});

describe("hashTranslationSource", () => {
  it("is stable and changes when the text does", () => {
    expect(hashTranslationSource("Hello")).toBe(hashTranslationSource("Hello"));
    expect(hashTranslationSource("Hello")).not.toBe(hashTranslationSource("Hello!"));
  });
});

describe("message metadata with translations", () => {
  it("parses, so the rest of the metadata is kept", () => {
    const parsed = parseChatMessageMetadata({
      parentId: "parent",
      pinned: true,
      translations: {
        pl: { text: "Cześć", sourceHash: "5-abc", model: "some-model", createdAt: 1 },
      },
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.value.pinned).toBe(true);
    expect(parsed.ok && parsed.value.translations?.pl?.text).toBe("Cześć");
  });
});
