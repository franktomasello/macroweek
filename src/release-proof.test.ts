import { expect, test } from "vitest";

// Fails on purpose, to show that a red commit never reaches the live address.
test("release check proof", () => {
  expect(true).toBe(false);
});
