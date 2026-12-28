import { test, expect } from "@playwright/test";

// Text below the fold is rendered at opacity 0 and only motion makes it
// visible, so an upgrade that breaks inView or animate would leave the site
// looking blank without a console error.

test.use({ viewport: { width: 1440, height: 900 } });

test("headings below the fold fade in when scrolled to", async ({ page }) => {
  await page.goto("/");
  const words = page.locator(".call-to-action .animated-text .word");
  await expect(words.first()).toHaveCSS("opacity", "0");

  await words.first().scrollIntoViewIfNeeded();

  // Every word, not just the first: the stagger has to reach the last one.
  for (const word of await words.all()) {
    await expect(word).toHaveCSS("opacity", "1");
    await expect(word).toHaveCSS("filter", /^(none|blur\(0px\))$/);
  }
});

test("scrolling slides the background shapes behind the call to action", async ({
  page,
}) => {
  await page.goto("/");
  const shapes = page.locator(".call-to-action .pattern-shape").first();
  const position = () =>
    shapes.evaluate((el) => getComputedStyle(el).transform);
  const before = await position();

  await page.locator(".call-to-action").scrollIntoViewIfNeeded();

  await expect.poll(position).not.toBe(before);
});
