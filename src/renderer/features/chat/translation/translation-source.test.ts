import { describe, expect, it } from "vitest";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { hashTranslationSource } from "@shared/sumi/translation";
import { getCurrentTranslations, getMessageTranslationSource } from "./translation-source";

function message(text: string, translations?: Record<string, string>): HanokiUiMessage {
  const sourceHash = hashTranslationSource(text);
  return {
    id: "m1",
    role: "assistant",
    parts: [
      { type: "reasoning", text: "thinking", state: "done" },
      { type: "text", text, state: "done" },
    ],
    metadata: {
      parentId: null,
      translations: Object.fromEntries(
        Object.entries(translations ?? {}).map(([language, value]) => [
          language,
          { text: value, sourceHash, createdAt: 1 },
        ]),
      ),
    },
  };
}

describe("getMessageTranslationSource", () => {
  it("takes the reply text and leaves out reasoning", () => {
    expect(getMessageTranslationSource(message("**Hello** there"))).toBe("**Hello** there");
  });
});

describe("getCurrentTranslations", () => {
  it("keeps translations of the current text only", () => {
    const original = message("Hello", { pl: "Cześć" });
    const source = getMessageTranslationSource(original);
    expect(getCurrentTranslations(original, hashTranslationSource(source))).toHaveProperty("pl");

    const edited = { ...original, parts: [{ type: "text" as const, text: "Hello, edited" }] };
    const editedHash = hashTranslationSource(getMessageTranslationSource(edited));
    expect(getCurrentTranslations(edited, editedHash)).toEqual({});
  });
});
