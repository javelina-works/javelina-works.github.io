import { test, expect } from "@playwright/test";

// posthog.astro holds errors raised before the PostHog SDK arrives, then hands
// them over. This pins which of them are worth handing over. The SDK is
// replaced by a stand-in, so nothing is sent anywhere.

const FAKE_SDK = `
  const fail = (init) => window.dispatchEvent(new ErrorEvent("error", init));
  fail({ message: "Script error." });
  fail({ message: "" });
  fail({
    message: "Uncaught Error: runtime.sendMessage",
    filename: "chrome-extension://abc/content.js",
    error: new Error("runtime.sendMessage"),
  });
  fail({ message: "Uncaught TypeError: ours", error: new TypeError("ours") });
  fail({ message: "Unexpected token", filename: "/_astro/x.js", lineno: 3, colno: 7 });
  window.__held = [];
  window.posthog._i[0][1].loaded({
    register() {},
    has_opted_out_capturing: () => false,
    captureException: (e, props) => window.__held.push([e.message, props]),
  });
`;

test.use({ timezoneId: "America/Chicago" });

test("early errors: ours are reported, hidden and extension ones are not", async ({
  page,
}) => {
  await page.route(/\/static\/array\.js/, (r) =>
    r.fulfill({
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: FAKE_SDK,
    }),
  );
  await page.goto("/");
  test.skip(
    await page.evaluate(() => !("posthog" in window)),
    "PostHog is only in production builds",
  );
  await page.waitForFunction(() => "__held" in window);
  expect(
    await page.evaluate(
      () => (window as unknown as { __held: unknown[] }).__held,
    ),
  ).toEqual([
    ["ours", { $early_error: true }],
    [
      "Unexpected token",
      { $early_error: true, filename: "/_astro/x.js", lineno: 3, colno: 7 },
    ],
  ]);
});
