import { describe, expect, it } from "vitest";

import {
  formatProviderModelId,
  getModelName,
  getModelNameFromId,
  parseModelId,
} from "./model-name";

describe("getModelName", () => {
  it("uses the provider's name", () => {
    expect(
      getModelName({ displayName: " Claude Opus 5.6 ", providerModelId: "claude-opus-5-6" }),
    ).toBe("Claude Opus 5.6");
  });

  it.each([null, "", "  ", "kimi-k3-uncensored"])("doesn't show the id for %j", (displayName) => {
    expect(getModelName({ displayName, providerModelId: "kimi-k3-uncensored" })).toBe(
      "Kimi K3 Uncensored",
    );
  });
});

it("never shows the provider's database id", () => {
  const modelId = "019cb351-a613-7213-a474-eb45b3feedc9:openai/gpt-5.4";
  expect(getModelNameFromId(modelId)).toBe("GPT-5.4");
});

it("splits an app model id at the first colon only", () => {
  expect(parseModelId("p1:llama3.2:3b")).toEqual({
    providerId: "p1",
    providerModelId: "llama3.2:3b",
  });
  expect(parseModelId("gpt-5.4")).toBeNull();
});

it.each([
  ["claude-fable-5-2", "Claude Fable 5.2"],
  ["claude-haiku-4-5-20251001", "Claude Haiku 4.5 20251001"],
  ["gpt-4o-2024-11-20", "GPT-4o 2024-11-20"],
  ["gpt-oss-20b", "GPT OSS 20B"],
  ["gemini-2.5-pro-preview-05-06", "Gemini 2.5 Pro Preview 05 06"],
  ["o3-mini", "o3 Mini"],
  ["kimi-k3-1", "Kimi K3.1"],
  ["deepseek-v4.1-flash", "DeepSeek V4.1 Flash"],
  ["qwen3-coder-480b-a35b-instruct", "Qwen3 Coder 480B A35B Instruct"],
  ["glm-5.3-tee", "GLM 5.3 TEE"],
  ["gemma-4-31b-it", "Gemma 4 31B IT"],
  ["qwen3.8-2.4t-a95b", "Qwen3.8 2.4T A95B"],
  ["zai-org/GLM-5.3", "GLM-5.3"],
  ["openai/gpt-5.4:free", "GPT-5.4 (free)"],
  ["llama3.2:latest", "Llama3.2"],
])("formats %s as %s", (id, name) => {
  expect(formatProviderModelId(id)).toBe(name);
});
