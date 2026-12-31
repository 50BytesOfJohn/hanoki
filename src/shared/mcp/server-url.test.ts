import { expect, it } from "vitest";
import { parseMcpServerUrl } from "./server-url";

it.each([
  [" https://mcp.example.com/mcp#top ", "https://mcp.example.com/mcp"],
  ["http://localhost:3000/mcp", "http://localhost:3000/mcp"],
])("takes %s", (input, value) => {
  expect(parseMcpServerUrl(input)).toEqual({ ok: true, value });
});

it.each([
  "",
  "mcp.example.com",
  "http://mcp.example.com/mcp",
  "http://localhost.example.com/mcp",
  "file:///etc/passwd",
  "https://user:secret@mcp.example.com/mcp",
])("refuses %j", (input) => {
  expect(parseMcpServerUrl(input).ok).toBe(false);
});
