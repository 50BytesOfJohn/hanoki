import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { ReasoningEffort } from "@shared/models/reasoning";

import { closeAppDatabase, getAppDatabase, initializeAppDatabase } from "../../db/database";
import { models, providers } from "../../db/schema";
import {
  getSumiReasoningSettings,
  resolveConfiguredSumiModel,
  withLightestThinking,
} from "./sumi-model";

const testDataDirectory = mkdtempSync(join(tmpdir(), "hanoki-sumi-model-"));

beforeAll(() => {
  process.env["HANOKI_USER_DATA_DIR"] = testDataDirectory;
  initializeAppDatabase();
  for (const catalogId of ["anthropic", "openrouter"]) {
    getAppDatabase()
      .insert(providers)
      .values({ id: catalogId, displayName: catalogId, catalogId })
      .run();
    getAppDatabase()
      .insert(models)
      .values({
        id: `${catalogId}:m`,
        providerId: catalogId,
        providerModelId: "m",
        canonicalModelId: "m",
      })
      .run();
  }
});

afterAll(() => {
  closeAppDatabase();
  rmSync(testDataDirectory, { recursive: true, force: true });
});

function settingsFor(providerId: string, reasoningEffort?: ReasoningEffort) {
  const target = resolveConfiguredSumiModel({ providerId, providerModelId: "m", reasoningEffort });
  return getSumiReasoningSettings(target!, 80);
}

it("leaves a request without an effort as it was", () => {
  expect(settingsFor("openrouter")).toEqual({ maxOutputTokens: 80 });
});

it("sends a picked effort, without the limit sized for the answer", () => {
  expect(settingsFor("anthropic", "none")).toEqual({
    reasoning: "none",
    providerOptions: undefined,
  });
  expect(settingsFor("openrouter", "minimal")).toEqual({
    reasoning: "minimal",
    providerOptions: { openrouter: { reasoning: { effort: "minimal" } } },
  });
});

it("ignores an effort the model does not offer", () => {
  expect(settingsFor("anthropic", "xhigh")).toEqual({ maxOutputTokens: 80 });
});

it("picks the lightest thinking a model's metadata allows", () => {
  const lightestFor = (id: string, reasoning: Record<string, unknown>) => {
    getAppDatabase()
      .insert(models)
      .values({
        id: `openrouter:${id}`,
        providerId: "openrouter",
        providerModelId: id,
        canonicalModelId: id,
        metadata: { reasoning },
      })
      .run();
    return withLightestThinking({
      providerId: "openrouter",
      providerModelId: id,
      reasoningEffort: null,
    }).reasoningEffort;
  };

  expect(lightestFor("off", { mandatory: false, supported_efforts: ["low", "none"] })).toBe("none");
  expect(lightestFor("light", { mandatory: true, supported_efforts: ["high", "minimal"] })).toBe(
    "minimal",
  );
  expect(lightestFor("unlisted", { mandatory: false })).toBe("none");
  expect(lightestFor("always", { mandatory: true })).toBeNull();
});

it("keeps a picked effort and leaves models without metadata alone", () => {
  const target = { providerId: "openrouter", providerModelId: "m", reasoningEffort: null };
  expect(withLightestThinking(target)).toEqual(target);
  expect(withLightestThinking({ ...target, reasoningEffort: "high" }).reasoningEffort).toBe("high");
});
