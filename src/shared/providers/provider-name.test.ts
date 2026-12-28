import { expect, it } from "vitest";

import { parseProviderName, PROVIDER_NAME_MAX_LENGTH } from "./provider-name";

it("trims a name and refuses blank or overlong ones", () => {
  expect(parseProviderName("  Work key ")).toEqual({ ok: true, value: "Work key" });
  expect(parseProviderName("   ").ok).toBe(false);
  expect(parseProviderName("a".repeat(PROVIDER_NAME_MAX_LENGTH)).ok).toBe(true);
  expect(parseProviderName("a".repeat(PROVIDER_NAME_MAX_LENGTH + 1)).ok).toBe(false);
});
