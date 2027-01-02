import { expect, test, type Locator, type Page } from "@playwright/test";

const CONTROLS =
  "button, a[href], input, select, textarea, [role=switch], [role=radio], [role=combobox], [role=option], [role=menuitem], [role=tab]";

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
  expect(controls.length).toBeGreaterThanOrEqual(50);
  expect(controls.filter((c) => c.width < 44 || c.height < 44)).toEqual([]);
});

test("primary buttons are 48px tall", async ({ page }) => {
  await open(page);
  const primary = await measure(
    page,
    "[data-slot=button][data-variant=default]",
  );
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

test("primary hover mixes the text colour into the orange", async ({
  page,
}) => {
  await open(page);
  const button = page
    .locator("[data-slot=button][data-variant=default]:enabled")
    .first();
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
    .poll(() => button.evaluate((el) => getComputedStyle(el).backgroundColor))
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
  // A group with a line above or below, or a textarea, is taller on purpose.
  const fields = await measure(
    page,
    "[data-slot=input], [data-slot=input-group]:not(:has([data-align^=block], textarea))",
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

const tooSmall = (controls: Awaited<ReturnType<typeof measure>>) =>
  controls.filter((c) => c.width < 44 || c.height < 44);

test("one-character buttons", async ({ page }) => {
  await open(page);
  const buttons = await measure(page, "[data-slot=button-group] button");
  expect(buttons.length).toBeGreaterThanOrEqual(6);
  expect(tooSmall(buttons)).toEqual([]);
});

test("input with a line above or below", async ({ page }) => {
  await open(page);
  const inputs = await measure(page, "#group-above, #group-below");
  expect(inputs).toHaveLength(2);
  expect(tooSmall(inputs)).toEqual([]);
});

test("only a disabled field dims its group", async ({ page }) => {
  await open(page);
  const painted = (id: string) =>
    page.locator(`[data-slot=input-group]:has(#${id})`).evaluate((el) => {
      const { opacity, backgroundColor } = getComputedStyle(el);
      return { opacity, backgroundColor };
    });
  const normal = await painted("group-button");
  expect(normal.opacity).toBe("1");
  expect(await painted("group-empty")).toEqual(normal);
  expect((await painted("group-disabled")).opacity).toBe("0.5");
});

// The group fades, so a field that also faded itself would end up at 25%.
test("a disabled field in a group fades once", async ({ page }) => {
  await open(page);
  for (const id of ["group-disabled", "group-textarea"]) {
    const strength = await page.locator(`#${id}`).evaluate((el) => {
      (el as HTMLInputElement | HTMLTextAreaElement).disabled = true;
      let product = 1;
      for (let n: Element | null = el; n; n = n.parentElement) {
        product *= Number(getComputedStyle(n).opacity);
      }
      return product;
    });
    expect(strength, id).toBe(0.5);
  }
});

test("a tap on the line under a textarea focuses it", async ({ page }) => {
  await open(page);
  await page.getByText("Seen only by you", { exact: true }).click();
  await expect(page.locator("#group-textarea")).toBeFocused();
});

const size = (controls: Awaited<ReturnType<typeof measure>>) =>
  controls.map(({ width, height }) => `${width}x${height}`);

async function openSelect(page: Page) {
  const trigger = page.getByRole("combobox", { name: "Day type, chosen" });
  // Mid-screen, so that the list has room on both sides of the trigger.
  await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await trigger.click();
  const list = page.locator("[data-slot=select-content]");
  await expect(list).toBeVisible();
  await settle(page);
  return { trigger, list };
}

test("select sizes", async ({ page }) => {
  await open(page);
  const triggers = await measure(page, "[data-slot=select-trigger]");
  expect(triggers.length).toBeGreaterThanOrEqual(4);
  expect(tooSmall(triggers)).toEqual([]);

  const { list } = await openSelect(page);
  const options = await measure(page, "[role=option]");
  expect(options.length).toBeGreaterThanOrEqual(3);
  expect(tooSmall(options)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
});

test("select list position", async ({ page }) => {
  await open(page);
  const { trigger, list } = await openSelect(page);
  const above = (await trigger.boundingBox())!;
  const below = (await list.boundingBox())!;
  expect(below.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(below.width).toBeGreaterThanOrEqual(192);
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
});

test("toggle sizes", async ({ page }) => {
  await open(page);
  const toggles = await measure(
    page,
    "[data-slot=toggle], [data-slot=toggle-group-item]",
  );
  expect(toggles.length).toBeGreaterThanOrEqual(9);
  expect(tooSmall(toggles)).toEqual([]);
});

test("tabs sizes", async ({ page }) => {
  await open(page);
  const tabs = await measure(page, "[role=tab]");
  expect(tabs.length).toBeGreaterThanOrEqual(3);
  expect(tooSmall(tabs)).toEqual([]);
});

test("switch size", async ({ page }) => {
  await open(page);
  const controls = await measure(page, "[data-slot=switch]");
  expect(controls.length).toBeGreaterThanOrEqual(4);
  expect(tooSmall(controls)).toEqual([]);
  const tracks = await measure(page, "[data-slot=switch-track]");
  expect(size(tracks)).toEqual(controls.map(() => "52x32"));
});

test("radio size", async ({ page }) => {
  await open(page);
  const controls = await measure(page, "[data-slot=radio-group-item]");
  expect(controls.length).toBeGreaterThanOrEqual(6);
  expect(tooSmall(controls)).toEqual([]);
  const circles = await measure(page, "[data-slot=radio-group-circle]");
  expect(size(circles)).toEqual(controls.map(() => "24x24"));
});

// What each control paints when it is selected.
const SELECTED = {
  toggle: "[data-slot=toggle][aria-pressed=true]",
  "toggle group item": "[data-slot=toggle-group-item][aria-pressed=true]",
  tab: "[role=tab][aria-selected=true]",
  "switch track": "[role=switch][aria-checked=true] [data-slot=switch-track]",
  "radio circle":
    "[role=radio][aria-checked=true] [data-slot=radio-group-circle]",
};

for (const scheme of ["light", "dark"] as const) {
  // Soft assertions, so that one run names every control that is wrong.
  test(`selected colours ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    const foreground = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--foreground)";
      document.body.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    });
    for (const [name, selector] of Object.entries(SELECTED)) {
      const colours = await page
        .locator(selector)
        .evaluateAll((elements) =>
          elements.map((el) => getComputedStyle(el).backgroundColor),
        );
      expect.soft(colours.length, `${name} is on the page`).toBeGreaterThan(0);
      expect.soft(colours, name).toEqual(colours.map(() => foreground));
    }
  });
}

// Each overlay is opened and measured on its own: a modal one hides the rest of
// the page from the passes above.
const OVERLAYS = [
  { name: "menu", slot: "dropdown-menu-content", controls: 3 },
  { name: "dialog", slot: "dialog-content", controls: 4 },
  { name: "sheet", slot: "sheet-content", controls: 4 },
  { name: "drawer", slot: "drawer-popup", controls: 4 },
];

async function openOverlay(
  page: Page,
  name: string,
  slot: string,
  block: ScrollLogicalPosition = "center",
) {
  const trigger = page.getByRole("button", { name: `Open ${name}` });
  await trigger.evaluate((el, at) => el.scrollIntoView({ block: at }), block);
  await trigger.click();
  const popup = page.locator(`[data-slot=${slot}]`);
  await expect(popup).toBeVisible();
  // A sheet or drawer starts off its place and moves in.
  await expect(popup).not.toHaveAttribute("data-starting-style");
  await settle(page);
  return popup;
}

async function closeOverlay(page: Page, popup: Locator) {
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
}

// The short ones are what Safari leaves between its toolbars, on a current
// iPhone and on an iPhone SE.
const FULL = { width: 390, height: 844 };
const SCREENS = [
  FULL,
  { width: 360, height: 844 },
  { width: 393, height: 659 },
  { width: 375, height: 553 },
];

// An overlay is fixed, so one that is too large never makes the page scroll. Its
// own box is measured instead.
async function expectOnScreen(
  popup: Locator,
  { width, height }: typeof FULL,
  where = "",
) {
  const box = await popup.evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const overflow = el.scrollWidth - el.clientWidth;
    return { left, right, top, bottom, overflow };
  });
  const at = `at ${width}x${height} ${where}`;
  expect(box.left, `left edge ${at}`).toBeGreaterThanOrEqual(0);
  expect(box.right, `right edge ${at}`).toBeLessThanOrEqual(width);
  expect(box.top, `top edge ${at}`).toBeGreaterThanOrEqual(0);
  expect(box.bottom, `bottom edge ${at}`).toBeLessThanOrEqual(height);
  expect(box.overflow, `overflow ${at}`).toBeLessThanOrEqual(0);
}

for (const { name, slot, controls } of OVERLAYS) {
  test(`${name} sizes`, async ({ page }) => {
    await open(page);
    const popup = await openOverlay(page, name, slot);
    const inside = await measure(page, `[data-slot=${slot}] :is(${CONTROLS})`);
    expect(inside.length).toBeGreaterThanOrEqual(controls);
    expect(tooSmall(inside)).toEqual([]);
    await closeOverlay(page, popup);
  });

  test(`${name} fits the screen`, async ({ page }) => {
    for (const screen of SCREENS) {
      await page.setViewportSize(screen);
      await open(page);
      const popup = await openOverlay(page, name, slot);
      await expectOnScreen(popup, screen);
      await closeOverlay(page, popup);
    }
  });
}

// No browser here has an on-screen keyboard. This does what iOS Safari does when
// one opens: the visual viewport gets shorter and the page keeps its size.
const addKeyboard = (page: Page, keyboard: number) =>
  page.evaluate((height) => {
    const view = window.visualViewport!;
    const typing = () => document.activeElement instanceof HTMLInputElement;
    Object.defineProperty(view, "height", {
      get: () => window.innerHeight - (typing() ? height : 0),
    });
    for (const type of ["focusin", "focusout"]) {
      document.addEventListener(type, () =>
        setTimeout(() => view.dispatchEvent(new Event("resize"))),
      );
    }
  }, keyboard);

// Lowest edge of an element, or Infinity while anything covers or clips it.
const uncoveredBottom = (target: Locator) =>
  target.evaluate((el) => {
    const { left, width, top, bottom } = el.getBoundingClientRect();
    const seen = [top + 2, bottom - 2].every((y) =>
      el.contains(document.elementFromPoint(left + width / 2, y)),
    );
    return seen ? bottom : Infinity;
  });

test("drawer stays above the keyboard", async ({ page }) => {
  for (const [screen, keyboard] of [
    [{ width: 393, height: 659 }, 340],
    [{ width: 375, height: 553 }, 260],
  ] as const) {
    await page.setViewportSize(screen);
    await open(page);
    await addKeyboard(page, keyboard);
    const popup = await openOverlay(page, "drawer", "drawer-popup");
    const limit = screen.height - keyboard;
    for (const label of ["Label", "Calories burned", "Label"]) {
      const field = popup.getByLabel(label, { exact: true });
      await field.click();
      await expect(field).toBeFocused();
      const at = `${label} at ${screen.width}x${screen.height}`;
      await expect
        .poll(() => uncoveredBottom(field), at)
        .toBeLessThanOrEqual(limit);
      const save = popup.getByRole("button", { name: "Add session" });
      expect(await uncoveredBottom(save), `save, ${at}`).toBeLessThanOrEqual(
        limit,
      );
      await expectOnScreen(popup, screen, at);
    }
    // Back down once the keyboard has gone.
    await popup.getByText("Log cardio").click();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expect(popup).toHaveCSS("padding-bottom", "0px");
    await closeOverlay(page, popup);
  }
});

test("drawer closes on a swipe down", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can send a real swipe");
  await open(page);
  const popup = await openOverlay(page, "drawer", "drawer-popup");
  const box = (await popup.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y === undefined ? [] : [{ x: box.x + box.width / 2, y }],
    });
  await touch("touchStart", box.y + 20);
  for (let step = 1; step <= 12; step++) {
    await touch("touchMove", box.y + 20 + step * 20);
  }
  await touch("touchEnd");
  await expect(popup).toBeHidden();
});

const openCalendar = (page: Page, block?: ScrollLogicalPosition) =>
  openOverlay(page, "calendar", "popover-content", block);

test("calendar sizes", async ({ page }) => {
  await open(page);
  const popup = await openCalendar(page);
  const buttons = await measure(page, "[data-slot=calendar] button");
  // Five weeks of days and the two month arrows.
  expect(buttons.length).toBeGreaterThanOrEqual(37);
  expect(buttons.filter((b) => b.width !== 44 || b.height !== 44)).toEqual([]);
  const calendar = await measure(page, "[data-slot=calendar]");
  expect(calendar.map((c) => c.width)).toEqual([324]);
  await closeOverlay(page, popup);
});

test("calendar starts Monday", async ({ page }) => {
  await open(page);
  await openCalendar(page);
  await expect(page.locator("[data-slot=calendar] th").first()).toHaveAttribute(
    "aria-label",
    "Monday",
  );
});

for (const scheme of ["light", "dark"] as const) {
  // Hovered too: a touch screen leaves the tapped day in its hover state.
  test(`calendar selected day ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    await openCalendar(page);
    const expected = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--foreground)";
      probe.style.color = "var(--background)";
      document.body.append(probe);
      const { backgroundColor, color } = getComputedStyle(probe);
      probe.remove();
      return { backgroundColor, color };
    });
    const day = page.locator(
      "[data-slot=calendar] [data-selected-single=true]",
    );
    const painted = () =>
      day.evaluate((el) => {
        const { backgroundColor, color } = getComputedStyle(el);
        return { backgroundColor, color };
      });
    await expect.poll(painted).toEqual(expected);
    await day.hover();
    await settle(page);
    await expect.poll(painted).toEqual(expected);
  });
}

test("month and year dropdown sizes", async ({ page }) => {
  await open(page);
  const popup = await openOverlay(page, "month picker", "popover-content");
  const dropdowns = await measure(page, "[data-slot=calendar] select");
  expect(dropdowns).toHaveLength(2);
  expect(tooSmall(dropdowns)).toEqual([]);
  // Nothing may lie over them: the month arrows share their row.
  for (const dropdown of await popup.locator("select").all()) {
    expect(
      await dropdown.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [2, width / 2, width - 2].every(
          (dx) => document.elementFromPoint(x + dx, y + height / 2) === el,
        );
      }),
    ).toBe(true);
  }
  await expectOnScreen(popup, FULL);
  await closeOverlay(page, popup);
});

test("submenu is at least 192px wide", async ({ page }) => {
  await open(page);
  await openOverlay(page, "menu", "dropdown-menu-content");
  await page.getByRole("menuitem", { name: "Move to" }).click();
  const submenu = page.locator("[data-slot=dropdown-menu-sub-content]");
  await expect(submenu).toBeVisible();
  await settle(page);
  expect((await submenu.boundingBox())!.width).toBeGreaterThanOrEqual(192);
  expect(tooSmall(await measure(page, "[role=menuitem]"))).toEqual([]);
});

for (const { name, slot, button } of [
  { name: "long dialog", slot: "dialog-content", button: "Save long targets" },
  { name: "long sheet", slot: "sheet-content", button: "Save long notes" },
]) {
  test(`${name} scrolls to its last button`, async ({ page }) => {
    await open(page);
    const popup = await openOverlay(page, name, slot);
    const last = popup.getByRole("button", { name: button });
    // The wheel, not scrollIntoView: that also moves a box a person cannot.
    await popup.hover();
    await page.mouse.wheel(0, 5000);
    await expect(last).toBeInViewport({ ratio: 1 });
    const box = (await last.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    await expectOnScreen(popup, FULL);
  });
}

// The button can be anywhere on the screen when it is tapped. In the middle of a
// short one there is room for the calendar neither below nor above it.
test("calendar fits the screen", async ({ page }) => {
  for (const screen of SCREENS) {
    await page.setViewportSize(screen);
    await open(page);
    for (const block of ["start", "center", "end"] as const) {
      const popup = await openCalendar(page, block);
      await expectOnScreen(popup, screen, `button at ${block}`);
      await closeOverlay(page, popup);
    }
  }
});

async function raiseToast(page: Page, button: string, title: string) {
  const trigger = page.getByRole("button", { name: button });
  // By keyboard: a toast already up can lie over the trigger.
  await trigger.press("Enter");
  const toast = page.locator("[data-sonner-toast]", { hasText: title });
  await expect(toast).toHaveAttribute("data-mounted", "true");
  await settle(page);
  return toast;
}

test("toast button size", async ({ page }) => {
  await open(page);
  // Each is measured while it is in front: the ones behind are drawn smaller.
  for (const [button, title, count] of [
    ["Show message", "Targets saved", 0],
    ["Show error", "Your targets were not saved.", 0],
    ["Show choice", "Copy last week?", 2],
    ["Show undo", "Cardio session deleted", 1],
  ] as const) {
    const toast = await raiseToast(page, button, title);
    await expectOnScreen(toast, FULL);
    const buttons = await measure(
      page,
      `[data-sonner-toast]:has-text("${title}") button`,
    );
    expect(buttons).toHaveLength(count);
    expect.soft(tooSmall(buttons)).toEqual([]);
  }
});

test("toast description colour dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  const toast = await raiseToast(page, "Show message", "Targets saved");
  const muted = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.color = "var(--muted-foreground)";
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  await expect
    .poll(() =>
      toast
        .locator("[data-description]")
        .evaluate((el) => getComputedStyle(el).color),
    )
    .toBe(muted);
});
