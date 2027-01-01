import { expect, test, type Page } from "@playwright/test";

const CONTROLS =
  "button, a[href], input, textarea, [role=switch], [role=radio], [role=combobox], [role=option], [role=menuitem], [role=tab]";

// A control mid-zoom reads smaller than it is, so nothing is measured until the
// page is still.
const settle = (page: Page) =>
  page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dev/components");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await settle(page);
}

// Size and label of every matching element a person can see. Base UI adds
// aria-hidden inputs, which are not controls.
const measure = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements
      .filter(
        (el) => !el.closest('[aria-hidden="true"]') && el.checkVisibility(),
      )
      .map((el) => {
        const { width, height } = el.getBoundingClientRect();
        const name =
          el.getAttribute("aria-label") ??
          (el.textContent?.trim() || el.getAttribute("name") || "");
        return {
          label: `${el.tagName.toLowerCase()} "${name}"`,
          width: Math.round(width * 10) / 10,
          height: Math.round(height * 10) / 10,
        };
      }),
  );

test("every control is at least 44px by 44px", async ({ page }) => {
  await open(page);
  const controls = await measure(page, CONTROLS);
  expect(controls.length).toBeGreaterThanOrEqual(18);
  expect(controls.filter((c) => c.width < 44 || c.height < 44)).toEqual([]);
});

test("primary buttons are 48px tall", async ({ page }) => {
  await open(page);
  const primary = await measure(page, "button[data-variant=default]");
  expect(primary.length).toBeGreaterThanOrEqual(3);
  expect(primary.filter((c) => c.height !== 48)).toEqual([]);
});

test("cards have no border or ring", async ({ page }) => {
  await open(page);
  const cards = await page
    .locator("[data-slot=card], [data-slot=card-footer]")
    .evaluateAll((elements) =>
      elements.map((el) => {
        const style = getComputedStyle(el);
        return {
          shadow: style.boxShadow,
          border: [
            style.borderTopWidth,
            style.borderRightWidth,
            style.borderBottomWidth,
            style.borderLeftWidth,
          ].join(" "),
        };
      }),
    );
  expect(cards.length).toBeGreaterThanOrEqual(3);
  for (const card of cards) {
    expect(card).toEqual({ shadow: "none", border: "0px 0px 0px 0px" });
  }
});

test("primary hover mixes the text colour into the orange", async ({ page }) => {
  await open(page);
  const button = page.locator("button[data-variant=default]:enabled").first();
  await button.hover();
  await settle(page);
  const expected = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor =
      "color-mix(in oklch, var(--primary), var(--foreground) 10%)";
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  });
  await expect
    .poll(() =>
      button.evaluate((el) => getComputedStyle(el).backgroundColor),
    )
    .toBe(expected);
});

// Below 16px iOS zooms in on focus and does not zoom back out.
test("text field font size", async ({ page }) => {
  await open(page);
  const sizes = await page.locator("input, textarea").evaluateAll((elements) =>
    elements
      .filter(
        (el) => !el.closest('[aria-hidden="true"]') && el.checkVisibility(),
      )
      .map((el) => ({
        label: el.id,
        px: parseFloat(getComputedStyle(el).fontSize),
      })),
  );
  expect(sizes.length).toBeGreaterThanOrEqual(10);
  expect(sizes.filter((s) => !(s.px >= 16))).toEqual([]);
});

test("text field height", async ({ page }) => {
  await open(page);
  const fields = await measure(
    page,
    "[data-slot=input], [data-slot=input-group]",
  );
  expect(fields.length).toBeGreaterThanOrEqual(6);
  expect(fields.filter((f) => f.height !== 48)).toEqual([]);
});

test("invalid field description", async ({ page }) => {
  await open(page);
  const invalid = page.locator('[aria-invalid="true"]:visible');
  expect(await invalid.count()).toBeGreaterThanOrEqual(2);
  for (const field of await invalid.all()) {
    const ids = ((await field.getAttribute("aria-describedby")) ?? "")
      .split(/\s+/)
      .filter(Boolean);
    expect(ids, "aria-describedby").not.toEqual([]);
    // Base UI may add ids of its own; one of them has to be the error.
    const error = page.locator(
      ids.map((id) => `[id="${id}"][data-slot=field-error]`).join(", "),
    );
    await expect(error).toBeVisible();
    await expect(error).not.toBeEmpty();
  }
});
