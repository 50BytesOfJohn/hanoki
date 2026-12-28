import { describe, expect, it } from "vitest";
import { parseChatMessageMetadata } from "../chat/message-metadata";
import {
  DEFAULT_TRANSLATION_PROMPT,
  buildTranslationInstructions,
  getTranslationLanguage,
  hashTranslationSource,
  normalizeTranslationLanguageCodes,
  normalizeTranslationPrompt,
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

describe("translation prompt", () => {
  const polish = getTranslationLanguage("pl")!;

  it("fills every {{language}} and leaves other placeholders alone", () => {
    expect(
      buildTranslationInstructions(polish, "To {{language}}. Plain {{ Language }}. Keep {{name}}."),
    ).toBe("To Polish. Plain Polish. Keep {{name}}.");
    const byDefault = buildTranslationInstructions(polish);
    expect(byDefault).not.toContain("{{language}}");
    expect(byDefault).toContain("{{name}}");
  });

  it("adds the language when the prompt doesn't name it", () => {
    expect(buildTranslationInstructions(polish, "Be formal.")).toBe(
      "Be formal.\n\nTranslate into Polish.",
    );
  });

  it("uses the default for a blank prompt, and stores the default as empty", () => {
    expect(buildTranslationInstructions(polish, "  \n")).toBe(buildTranslationInstructions(polish));
    expect(normalizeTranslationPrompt(`${DEFAULT_TRANSLATION_PROMPT}\n`)).toBe("");
    expect(normalizeTranslationPrompt("  ")).toBe("");
    expect(normalizeTranslationPrompt(" Be formal. ")).toBe("Be formal.");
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
