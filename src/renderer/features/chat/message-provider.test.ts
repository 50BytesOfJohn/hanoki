import { expect, it } from "vitest";
import type { ProviderInfo } from "@shared/ipc";

import { findMessageProvider } from "./message-provider";

const home: ProviderInfo = { id: "p1", displayName: "Home", catalogId: "openrouter" };
const work: ProviderInfo = { id: "p2", displayName: "Work", catalogId: "openrouter" };

it("tells two providers of the same type apart by the model", () => {
  const metadata = { provider: "openrouter", model: "p2:openai/gpt-5.6" };
  expect(findMessageProvider([home, work], metadata)).toBe(work);
});

it("doesn't name another provider when the one used was removed", () => {
  const metadata = { provider: "openrouter", model: "gone:openai/gpt-5.6" };
  expect(findMessageProvider([home], metadata)).toBeUndefined();
});

it("falls back to the type only when one provider has it", () => {
  expect(findMessageProvider([home], { provider: "openrouter" })).toBe(home);
  expect(findMessageProvider([home, work], { provider: "openrouter" })).toBeUndefined();
});
