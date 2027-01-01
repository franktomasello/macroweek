import { expect, test } from "@playwright/test";

test("the public page says MacroWeek is still being built", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("MacroWeek");
  await expect(
    page.getByText("A weekly fitness planner, still being built.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("There is nothing to use here yet.", { exact: true }),
  ).toBeVisible();
});

test("the public page has no link, button or image", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator(
      'a, button, input, img, picture, svg, [role="link"], [role="button"], [role="img"]',
    ),
  ).toHaveCount(0);
});

for (const [name, path] of [
  ["public", "/"],
  ["test", "/dev/components"],
] as const) {
  for (const width of [390, 360]) {
    test(`the ${name} page does not scroll sideways at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

for (const directive of ["noindex", "nofollow"]) {
  test(`the test page tells search engines ${directive}`, async ({ page }) => {
    await page.goto("/dev/components");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      new RegExp(`\\b${directive}\\b`),
    );
  });
}
