import { expect, it } from "vitest";
import { isMcpToolName } from "@shared/mcp/tool-name";
import { createMcpToolPrefix, getMcpToolName } from "./tool-names";

const id = "0192f0c1-2b3c-7d4e-8f5a-6b7c8d9e0f1a";

it("names tools after their server", () => {
  const prefix = createMcpToolPrefix("Field Notes!", id);
  expect(prefix).toBe("mcp_field_notes_9e0f1a_");
  expect(getMcpToolName(prefix, "list_notes")).toBe("mcp_field_notes_9e0f1a_list_notes");
});

it("keeps every name one that providers take, and different", () => {
  const prefix = createMcpToolPrefix("日本語", id);
  const long = "x".repeat(80);
  const names = ["a.b", "a/b", "a_b", long, `${long}y`].map((name) => getMcpToolName(prefix, name));
  expect(new Set(names).size).toBe(names.length);
  expect(names.every((name) => name.length <= 64 && isMcpToolName(name))).toBe(true);
});
