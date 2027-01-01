import { expect, test, type Page } from "@playwright/test";

const DARK_CLASS = /(^|\s)dark(\s|$)/;

// The body background next to both --background tokens, read from a probe so
// that no colour string is written down here.
const backgrounds = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    const token = (dark: boolean) => {
      const had = root.classList.contains("dark");
      root.classList.toggle("dark", dark);
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--background)";
      document.body.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      root.classList.toggle("dark", had);
      return value;
    };
    return {
      body: getComputedStyle(document.body).backgroundColor,
      dark: token(true),
      light: token(false),
    };
  });

async function expectTheme(page: Page, theme: "light" | "dark") {
  const html = page.locator("html");
  if (theme === "dark") await expect(html).toHaveClass(DARK_CLASS);
  else await expect(html).not.toHaveClass(DARK_CLASS);

  const colours = await backgrounds(page);
  expect(colours.dark).not.toBe(colours.light);
  expect(colours.body).toBe(colours[theme]);
}

// With every script chunk aborted React never runs. The inline theme script is
// part of the HTML, so what shows here is what the first frame shows.
for (const scheme of ["dark", "light"] as const) {
  test(`is ${scheme} before hydration when the OS is ${scheme}`, async ({
    page,
  }) => {
    let aborted = 0;
    await page.route(/\/_next\/static\/.*\.js/, (route) => {
      aborted += 1;
      return route.abort();
    });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");

    // Fails if the chunk path changes and nothing is being blocked any more.
    expect(aborted).toBeGreaterThan(0);
    await expectTheme(page, scheme);
  });
}

for (const [from, to] of [
  ["light", "dark"],
  ["dark", "light"],
] as const) {
  test(`follows the OS from ${from} to ${to} without a reload`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: from });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expectTheme(page, from);
    await page.evaluate(() => {
      (window as Window & { stayed?: boolean }).stayed = true;
    });

    await page.emulateMedia({ colorScheme: to });

    await expectTheme(page, to);
    // A reload would have dropped the marker.
    expect(
      await page.evaluate(
        () => (window as Window & { stayed?: boolean }).stayed,
      ),
    ).toBe(true);
  });
}

test("declares both colour schemes to the browser", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
    "content",
    "light dark",
  );
});
