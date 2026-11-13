import assert from "node:assert/strict";
import fs from "node:fs/promises";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5175";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/hivez-tap";
const { seedDesignData, openAppSession, origin, output } = await import(
  "../tests/browser/app-session.mjs"
);
await seedDesignData();
const { browser, context, page, evidence } = await openAppSession({
  reducedMotion: false,
  preservePreferences: true,
  hasTouch: true,
});
const results = [];
async function check(name, fn) {
  console.log("CHECK", name);
  try {
    await fn();
    results.push({ name, status: "passed" });
    console.log("PASS", name);
  } catch (error) {
    results.push({ name, status: "failed", error: error.message });
    throw error;
  }
}
async function shot(name) {
  const cdp = await context.newCDPSession(page);
  const cap = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
  });
  await fs.writeFile(`${output}/${name}.png`, Buffer.from(cap.data, "base64"));
  await cdp.detach();
}
async function settings() {
  await page.goto(origin + "/settings/appearance", {
    waitUntil: "domcontentloaded",
  });
  await page
    .getByRole("button", {
      name: "Try Hivez original signature effect",
      exact: true,
    })
    .waitFor();
}
async function toggle(name, on) {
  const control = page.getByRole("switch", { name, exact: true });
  if ((await control.getAttribute("aria-checked")) !== String(on))
    await control.click();
}
async function captureFlight(name) {
  const effect = page.locator(
    '.theme-action-effect[data-effect-theme="hivez"]',
  );
  await effect.locator(".hivez-tap-signature").waitFor();
  await effect.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((a) => {
      a.pause();
      a.currentTime = 230;
    }),
  );
  assert.equal(await effect.locator(".hivez-tap-pollen").count(), 3);
  assert.equal(
    await effect.evaluate((el) => getComputedStyle(el).pointerEvents),
    "none",
  );
  await shot(name);
  await effect.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((a) => a.play()),
  );
  await effect.waitFor({ state: "detached" });
}
try {
  await check(
    "Hivez no longer mounts the recurring corner graphic on home, profile, settings or composer",
    async () => {
      for (const path of ["/", "/profile", "/settings", "/create", "/saved"]) {
        await page.goto(origin + path, { waitUntil: "domcontentloaded" });
        await page
          .locator('.theme-effects[data-active-signature="hivez"]')
          .waitFor();
        assert.equal(
          await page.locator(".theme-arrival-glyph").count(),
          0,
          path,
        );
        assert.equal(await page.locator(".fx-hex").count(), 0, path);
        assert.equal(
          await page.locator(".theme-arrival-trace").count(),
          1,
          path,
        );
      }
      await page.goto(origin + "/", { waitUntil: "domcontentloaded" });
      await page.locator(".app-feed-card").first().waitFor();
      await shot("home-without-corner-hexagons");
    },
  );
  await check(
    "The new flight progresses, cleans up and accompanies a real like/keyboard unlike",
    async () => {
      const card = page
        .locator(".app-feed-card")
        .filter({ hasText: "A little care goes a long way" })
        .first();
      await card
        .getByRole("button", { name: "Like post", exact: true })
        .click();
      const flight = page.locator(".hivez-tap-flight");
      await flight.waitFor();
      const before = await flight.evaluate(
        (el) => getComputedStyle(el).strokeDashoffset,
      );
      await page.waitForTimeout(120);
      const after = await flight.evaluate(
        (el) => getComputedStyle(el).strokeDashoffset,
      );
      assert.notEqual(before, after);
      await captureFlight("tap-light");
      const unlike = card.getByRole("button", {
        name: "Unlike post",
        exact: true,
      });
      await unlike.waitFor();
      await unlike.focus();
      await page.keyboard.press("Enter");
      await page.locator(".hivez-tap-signature").waitFor();
      await card
        .getByRole("button", { name: "Like post", exact: true })
        .waitFor();
      await page.locator(".theme-action-effect").waitFor({ state: "detached" });
    },
  );
  await check(
    "The gallery demo uses the same signature in light, dark and mobile",
    async () => {
      await settings();
      await page
        .getByRole("heading", { name: "Good goes around", exact: true })
        .waitFor();
      await page
        .getByRole("button", { name: "Dark A softer glow", exact: true })
        .click();
      await page
        .getByRole("button", {
          name: "Try Hivez original signature effect",
          exact: true,
        })
        .click();
      await captureFlight("tap-dark");
      await page.setViewportSize({ width: 390, height: 844 });
      await page
        .getByRole("button", {
          name: "Try Hivez original signature effect",
          exact: true,
        })
        .tap();
      const effect = page.locator(
        '.theme-action-effect[data-effect-theme="hivez"]',
      );
      assert.equal(
        await effect.evaluate((el) => getComputedStyle(el).width),
        "86px",
      );
      await captureFlight("tap-mobile");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.setViewportSize({ width: 1440, height: 1000 });
    },
  );
  await check(
    "Tap/arrival switches, master pause and reduced motion remain independent",
    async () => {
      await toggle("Tap signatures", false);
      assert(
        await page
          .getByRole("button", {
            name: "Try Hivez original signature effect",
            exact: true,
          })
          .isDisabled(),
      );
      await page.goto(origin + "/");
      await page.locator(".app-feed-card").first().waitFor();
      await page
        .locator(".app-feed-card")
        .filter({ hasText: "A little care goes a long way" })
        .first()
        .getByRole("button", { name: "Like post", exact: true })
        .click();
      assert.equal(await page.locator(".theme-action-effect").count(), 0);
      assert.equal(await page.locator(".theme-arrival-glyph").count(), 0);
      await settings();
      await toggle("Tap signatures", true);
      await toggle("Page arrivals", false);
      await page.goto(origin + "/");
      await page.locator(".app-feed-card").first().waitFor();
      assert.equal(await page.locator(".theme-arrival").count(), 0);
      await settings();
      await toggle("Page arrivals", true);
      await toggle("Reduce motion", true);
      assert(
        await page
          .getByRole("button", {
            name: "Try Hivez original signature effect",
            exact: true,
          })
          .isDisabled(),
      );
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await toggle("Reduce motion", false);
      await toggle("Theme details", false);
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await toggle("Theme details", true);
    },
  );
  await check(
    "Other editions retain their arrival art and tap identity",
    async () => {
      await page
        .getByRole("button", { name: /^Preview Batman(, current theme)?$/ })
        .click();
      await page
        .getByRole("button", { name: "Apply Batman theme", exact: true })
        .click();
      assert.equal(await page.locator(".theme-arrival .fx-signal").count(), 1);
      await page
        .getByRole("button", {
          name: "Try Batman signature effect",
          exact: true,
        })
        .click();
      await page.locator(".bat-tap-signature").waitFor();
      assert.equal(await page.locator(".hivez-tap-signature").count(), 0);
    },
  );
  assert.deepEqual(evidence.errors, []);
} finally {
  await fs.writeFile(
    `${output}/results.json`,
    JSON.stringify({ origin, results, evidence }, null, 2),
  );
  await browser.close();
}
