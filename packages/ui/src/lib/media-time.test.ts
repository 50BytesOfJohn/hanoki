import { expect, it } from "vitest";

import { formatMediaTime } from "./media-time";

it.each([
  [0, "0:00"],
  [9.6, "0:10"],
  [75, "1:15"],
  [3675, "1:01:15"],
])("writes %s seconds as %s", (seconds, text) => {
  expect(formatMediaTime(seconds)).toBe(text);
});
