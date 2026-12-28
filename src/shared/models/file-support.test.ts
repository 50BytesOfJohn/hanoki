import { describe, expect, it } from "vitest";

import { getModelFileSupport, getToolFileSupport, getToolResultFileSupport } from "./file-support";

describe("getModelFileSupport", () => {
  it.each([
    [
      "OpenRouter with files",
      "openrouter",
      { architecture: { input_modalities: ["text", "image", "file"] } },
      true,
      true,
    ],
    [
      "OpenRouter with images",
      "openrouter",
      { architecture: { input_modalities: ["text", "image"] } },
      true,
      false,
    ],
    [
      "OpenRouter, text only",
      "openrouter",
      { architecture: { input_modalities: ["text"] } },
      false,
      false,
    ],
    [
      "an image generator",
      "openrouter",
      { architecture: { modality: "text->image", output_modalities: ["image"] } },
      false,
      false,
    ],
    [
      "Anthropic",
      "anthropic",
      { capabilities: { image_input: { supported: true }, pdf_input: { supported: true } } },
      true,
      true,
    ],
    [
      "Mistral without vision",
      "mistral",
      { capabilities: { vision: false, function_calling: true } },
      false,
      false,
    ],
    ["Ollama without vision", "ollama", { capabilities: ["completion", "tools"] }, false, false],
    ["Ollama with vision", "ollama", { capabilities: ["completion", "vision"] }, true, false],
    ["Featherless without vision", "featherless", { features: { tool_use: true } }, false, false],
    ["Featherless with vision", "featherless", { features: { image_input: true } }, true, false],
    ["Codex", "codex", { input_modalities: ["text", "image"] }, true, false],
    ["a provider that doesn't say", "openai-compatible", { id: "x" }, true, false],
    ["Google, which doesn't say", "google", {}, true, true],
  ] as const)("%s", (_name, provider, metadata, images, pdf) => {
    expect(getModelFileSupport(provider, "model", metadata)).toEqual({ images, pdf });
  });

  it("knows OpenAI's text-only models", () => {
    expect(getModelFileSupport("openai", "gpt-3.5-turbo", {})).toEqual({
      images: false,
      pdf: false,
    });
    expect(getModelFileSupport("openai", "gpt-4-0613", {}).images).toBe(false);
    expect(getModelFileSupport("openai", "gpt-4o", {})).toEqual({ images: true, pdf: true });
    expect(getModelFileSupport("openai", "gpt-4-turbo", {}).images).toBe(true);
  });
});

describe("getToolResultFileSupport", () => {
  const seesPictures = { architecture: { input_modalities: ["text", "image", "file"] } };

  it.each([
    ["anthropic", "claude-opus-5-6", null, { images: true, pdf: true }],
    ["codex", "gpt-6", null, { images: true, pdf: false }],
    ["google", "gemini-3-pro", null, { images: true, pdf: true }],
    ["google", "gemini-2.5-pro", null, { images: false, pdf: false }],
    ["openrouter", "anthropic/claude-opus-5.6", seesPictures, { images: true, pdf: false }],
    ["openrouter", "qwen/qwen-vl", seesPictures, { images: false, pdf: false }],
    ["ollama", "llava", null, { images: false, pdf: false }],
  ] as const)("%s %s", (provider, model, metadata, expected) => {
    expect(getToolResultFileSupport(provider, model, metadata)).toEqual(expected);
  });
});

describe("getToolFileSupport", () => {
  const seesPictures = { architecture: { input_modalities: ["text", "image"] } };

  it.each([
    ["openrouter", "qwen/qwen-vl", seesPictures, { images: true, pdf: false }],
    [
      "openrouter",
      "qwen/qwen",
      { architecture: { input_modalities: ["text"] } },
      { images: false, pdf: false },
    ],
    ["ollama", "llava", { capabilities: ["completion", "vision"] }, { images: true, pdf: false }],
    ["google", "gemini-2.5-pro", null, { images: true, pdf: true }],
    ["anthropic", "claude-opus-5-6", null, { images: true, pdf: true }],
    ["openai-compatible", "unknown", { id: "unknown" }, { images: false, pdf: false }],
  ] as const)("%s %s", (provider, model, metadata, expected) => {
    expect(getToolFileSupport(provider, model, metadata)).toEqual(expected);
  });
});
