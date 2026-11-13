import assert from "node:assert/strict";
import fs from "node:fs/promises";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/theme-controls";
const { seedDesignData, openAppSession, origin, output } =
  await import("../tests/browser/app-session.mjs");
await seedDesignData();
await fs.mkdir(`${output}/final`, { recursive: true });
const { browser, page, evidence } = await openAppSession({
  width: 1440,
  height: 1000,
  reducedMotion: false,
  hasTouch: true,
});
const results = [];
async function check(name, fn) {
  console.log("CHECK", name);
  await fn();
  results.push({ name, status: "passed" });
  console.log("PASS", name);
}
async function settings() {
  await page.goto(origin + "/settings/appearance");
  await page.locator(".edition-motion-preview").waitFor();
}
async function toggle(name, on) {
  const control = page.getByRole("switch", { name, exact: true });
  if (((await control.getAttribute("aria-checked")) === "true") !== on)
    await control.click();
}
async function apply(name) {
  await page
    .getByRole("button", {
      name: new RegExp(`^Preview ${name}(, current theme)?$`),
    })
    .click();
  const button = page.getByRole("button", {
    name: `Apply ${name} theme`,
    exact: true,
  });
  if (await button.count()) await button.click();
}
async function preview(name) {
  await page
    .getByRole("button", { name: `Preview ${name} loader`, exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: `${name} loader preview`,
    exact: true,
  });
  await dialog.waitFor();
  return dialog;
}
async function close() {
  await page.keyboard.press("Escape");
  await page.locator(".theme-loader-dialog").waitFor({ state: "hidden" });
}
async function shot(name) {
  await page.screenshot({ path: `${output}/final/${name}.png` });
}
async function noRunningMotion(locator) {
  return locator.evaluate(
    (el) =>
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === "running").length,
  );
}
try {
  await settings();
  await check(
    "Batman has a new short tap wingbeat while its arrival and loader stay unchanged",
    async () => {
      await apply("Batman");
      assert.equal(await page.locator(".theme-arrival .fx-signal").count(), 1);
      await page
        .getByRole("button", {
          name: "Try Batman signature effect",
          exact: true,
        })
        .click();
      const effect = page.locator(".theme-action-effect .bat-tap-signature");
      await effect.waitFor();
      await page.waitForTimeout(320);
      assert((await noRunningMotion(effect)) > 0);
      await shot("batman-wingbeat");
      assert.equal(
        await page.locator(".theme-action-effect .fx-signal").count(),
        0,
      );
      await page.waitForFunction(
        () => !document.querySelector(".theme-action-effect"),
      );
      const dialog = await preview("Batman");
      assert.equal(await dialog.locator(".scene-bat-signal").count(), 1);
      assert.equal(await dialog.locator(".bat-tap-signature").count(), 0);
      await shot("batman-loader-preserved");
      await close();
    },
  );
  await check(
    "New Hivez connection loader animates in both lighting modes without the old video",
    async () => {
      await apply("Hivez original");
      for (const mode of ["Light A fresh start", "Dark A softer glow"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        const dialog = await preview("Hivez original");
        const scene = dialog.locator(".hivez-connection-loader");
        await scene.waitFor();
        assert.equal(await dialog.locator("video").count(), 0);
        assert.equal(await scene.locator(".connection-node").count(), 6);
        await page.waitForTimeout(400);
        const before = await scene.evaluate((el) =>
          el.getAnimations({ subtree: true }).map((a) => Number(a.currentTime)),
        );
        await page.waitForTimeout(250);
        assert(
          await scene.evaluate(
            (el, before) =>
              el
                .getAnimations({ subtree: true })
                .some((a, i) => Number(a.currentTime) > before[i] + 100),
            before,
          ),
        );
        await shot(
          `hivez-loader-${mode.startsWith("Light") ? "light" : "dark"}`,
        );
        await close();
      }
    },
  );
  await check(
    "Tap and arrival switches are independent, and ordinary social controls still work",
    async () => {
      await apply("Batman");
      await toggle("Tap signatures", false);
      assert.equal(
        await page
          .getByRole("button", {
            name: "Try Batman signature effect",
            exact: true,
          })
          .isDisabled(),
        true,
      );
      await page.goto(origin + "/");
      const post = page.locator(".app-feed-card").first();
      await post.waitFor();
      assert.equal(await page.locator(".theme-arrival .fx-signal").count(), 1);
      const liked = await post
        .getByRole("button", { name: "Unlike post", exact: true })
        .count();
      await post
        .getByRole("button", {
          name: liked ? "Unlike post" : "Like post",
          exact: true,
        })
        .click();
      await post
        .getByRole("button", {
          name: liked ? "Like post" : "Unlike post",
          exact: true,
        })
        .waitFor();
      assert.equal(await page.locator(".theme-action-effect").count(), 0);
      await post
        .getByRole("button", {
          name: liked ? "Like post" : "Unlike post",
          exact: true,
        })
        .click();
      await post
        .getByRole("button", {
          name: liked ? "Unlike post" : "Like post",
          exact: true,
        })
        .waitFor();
      await settings();
      await toggle("Tap signatures", true);
      await toggle("Page arrivals", false);
      await page.goto(origin + "/");
      await post.waitFor();
      assert.equal(await page.locator(".theme-arrival").count(), 0);
      await post
        .getByRole("button", {
          name: liked ? "Unlike post" : "Like post",
          exact: true,
        })
        .click();
      await page.locator(".bat-tap-signature").waitFor();
      await post
        .getByRole("button", {
          name: liked ? "Like post" : "Unlike post",
          exact: true,
        })
        .waitFor();
      await post
        .getByRole("button", {
          name: liked ? "Like post" : "Unlike post",
          exact: true,
        })
        .click();
      await post
        .getByRole("button", {
          name: liked ? "Unlike post" : "Like post",
          exact: true,
        })
        .waitFor();
      await settings();
      await toggle("Page arrivals", true);
    },
  );
  await check(
    "Loader switch removes decoration while keeping a usable loading status",
    async () => {
      await toggle("Themed loaders", false);
      let dialog = await preview("Batman");
      let status = dialog.getByRole("status", {
        name: "Loader preview",
        exact: true,
      });
      assert.equal(await status.getAttribute("data-loader-style"), "simple");
      assert.equal(await status.locator("svg").count(), 0);
      assert.equal(await noRunningMotion(status), 0);
      await shot("simple-loader-off");
      await close();
      await toggle("Themed loaders", true);
      dialog = await preview("Batman");
      assert.equal(await dialog.locator(".scene-bat-signal").count(), 1);
      await close();
    },
  );
  await check(
    "Artwork and interface accent switches preserve the page content and palette",
    async () => {
      await page.goto(origin + "/saved");
      await page
        .getByRole("heading", { name: "Nothing saved yet", exact: true })
        .waitFor();
      assert.equal(await page.locator(".theme-vignette").count(), 1);
      const selected = page
        .locator(".hv-sidebar .hv-nav-link.is-active")
        .first();
      assert.notEqual(
        await selected.evaluate(
          (el) => getComputedStyle(el, "::after").content,
        ),
        "none",
      );
      await settings();
      await toggle("Empty-state artwork", false);
      await toggle("Interface accents", false);
      await page.goto(origin + "/saved");
      await page
        .getByRole("heading", { name: "Nothing saved yet", exact: true })
        .waitFor();
      assert.equal(await page.locator(".theme-vignette").count(), 0);
      assert.equal(
        await selected.evaluate(
          (el) => getComputedStyle(el, "::after").content,
        ),
        "none",
      );
      assert.equal(
        await page
          .locator(".hv-edition-art")
          .evaluate((el) => getComputedStyle(el).display),
        "none",
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.hivezTheme),
        "batman",
      );
      await shot("decorations-off-content-preserved");
      await settings();
      await toggle("Empty-state artwork", true);
      await toggle("Interface accents", true);
    },
  );
  await check(
    "Colour transition can be disabled independently of changing mode",
    async () => {
      await toggle("Colour transitions", false);
      await page.evaluate(() => {
        window.__themeTransitions = 0;
        const start = document.startViewTransition?.bind(document);
        if (start)
          document.startViewTransition = (...args) => {
            window.__themeTransitions++;
            return start(...args);
          };
      });
      const before = await page.evaluate(() =>
        document.documentElement.classList.contains("dark"),
      );
      await page
        .getByRole("button", { name: /^Switch to (light|dark) theme$/ })
        .first()
        .click();
      await page.waitForFunction(
        (before) =>
          document.documentElement.classList.contains("dark") !== before,
        before,
      );
      assert.equal(await page.evaluate(() => window.__themeTransitions), 0);
      assert.equal(
        await page.locator("#hivez-theme-transition-overlay.is-active").count(),
        0,
      );
      await toggle("Colour transitions", true);
      await page
        .getByRole("button", { name: /^Switch to (light|dark) theme$/ })
        .first()
        .click();
      await page.waitForTimeout(700);
      assert.equal(await page.evaluate(() => window.__themeTransitions), 1);
    },
  );
  await check(
    "Master pause and individual choices survive reload and a theme change",
    async () => {
      await toggle("Tap signatures", false);
      await toggle("Themed loaders", false);
      const saved = await page.evaluate(() =>
        localStorage.getItem("hivez-theme-effects"),
      );
      await toggle("Theme details", false);
      for (const name of [
        "Tap signatures",
        "Page arrivals",
        "Themed loaders",
        "Empty-state artwork",
        "Interface accents",
        "Colour transitions",
      ])
        assert(
          await page.getByRole("switch", { name, exact: true }).isDisabled(),
        );
      await page.reload();
      await page.locator(".edition-motion-preview").waitFor();
      assert.equal(
        await page
          .getByRole("switch", { name: "Theme details", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await toggle("Theme details", true);
      assert.equal(
        await page.evaluate(() => localStorage.getItem("hivez-theme-effects")),
        saved,
      );
      await apply("Minecraft");
      assert.equal(
        await page
          .getByRole("switch", { name: "Tap signatures", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      assert.equal(
        await page
          .getByRole("switch", { name: "Themed loaders", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      await toggle("Tap signatures", true);
      await toggle("Themed loaders", true);
    },
  );
  await check(
    "Mobile controls, keyboard toggles and reduced motion remain usable",
    async () => {
      await apply("Batman");
      await page.setViewportSize({ width: 390, height: 844 });
      const taps = page.getByRole("switch", {
        name: "Tap signatures",
        exact: true,
      });
      await taps.focus();
      await page.keyboard.press("Space");
      assert.equal(await taps.getAttribute("aria-checked"), "false");
      assert(await taps.evaluate((el) => el === document.activeElement));
      await page.keyboard.press("Space");
      await taps.evaluate((el) =>
        el.closest("section").scrollIntoView({ block: "center" }),
      );
      await shot("mobile-effect-controls");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page
        .getByRole("button", {
          name: "Try Batman signature effect",
          exact: true,
        })
        .tap();
      await page.locator(".bat-tap-signature").waitFor();
      await page.waitForTimeout(300);
      await shot("mobile-batman-tap");
      await page.waitForFunction(
        () => !document.querySelector(".theme-action-effect"),
      );
      await toggle("Reduce motion", true);
      assert.equal(await page.locator(".theme-effects").count(), 0);
      let dialog = await preview("Batman");
      assert.equal(await noRunningMotion(dialog.getByRole("status")), 0);
      await close();
      await toggle("Reduce motion", false);
      await page.emulateMedia({ reducedMotion: "reduce" });
      dialog = await preview("Batman");
      assert.equal(await noRunningMotion(dialog.getByRole("status")), 0);
      await close();
      await page.emulateMedia({ reducedMotion: "no-preference" });
    },
  );
  assert.deepEqual(evidence.errors, []);
  assert.deepEqual(evidence.console, []);
} catch (error) {
  await shot("failure");
  results.push({ name: "Execution", status: "failed", error: String(error) });
  throw error;
} finally {
  await fs.writeFile(
    `${output}/browser-results.json`,
    JSON.stringify({ origin, results, evidence }, null, 2),
  );
  await browser.close();
}
console.log(JSON.stringify({ passed: results.length, evidence }, null, 2));
