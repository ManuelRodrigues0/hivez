import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { APPEARANCE_THEMES } from "../src/theme/themes.ts";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/theme-motion";
const { seedDesignData, openAppSession, origin, output } =
  await import("../tests/browser/app-session.mjs");
await seedDesignData();
await fs.mkdir(`${output}/final`, { recursive: true });
const { browser, context, page, evidence } = await openAppSession({
  width: 1440,
  height: 1000,
  reducedMotion: false,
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
async function apply(id) {
  const item = APPEARANCE_THEMES.find((t) => t.id === id);
  await page
    .getByRole("button", {
      name: new RegExp(`^Preview ${item.name}(, current theme)?$`),
    })
    .click();
  const button = page.getByRole("button", {
    name: `Apply ${item.name} from preview`,
    exact: true,
  });
  if (await button.count()) await button.click();
  await page.waitForFunction(
    (id) => document.documentElement.dataset.hivezTheme === id,
    id,
  );
}
async function openLoader(name) {
  await page
    .getByRole("button", { name: `Preview ${name} loader`, exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: `${name} loader preview`,
    exact: true,
  });
  await dialog.waitFor();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  assert(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width &&
      box.y + box.height <= viewport.height,
    "Loader preview must fit the screen",
  );
  assert(
    Math.abs(box.x + box.width / 2 - viewport.width / 2) < 2 &&
      Math.abs(box.y + box.height / 2 - viewport.height / 2) < 2,
    "Loader preview must be centred",
  );
  return dialog;
}
async function shot(name) {
  await page.screenshot({ path: `${output}/final/${name}.png` });
}
try {
  await settings();
  await check(
    "All thirteen theme loaders render and actually animate in the real preview",
    async () => {
      for (const item of APPEARANCE_THEMES) {
        await apply(item.id);
        const dialog = await openLoader(item.name);
        const loader = dialog.getByRole("status", {
          name: "Loader preview",
          exact: true,
        });
        assert.equal(await loader.getAttribute("data-loader-theme"), item.id);
        await page.waitForTimeout(350);
        {
          const before = await loader.locator(".theme-scene").evaluate((el) =>
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.playState === "running")
              .map((a) => Number(a.currentTime)),
          );
          assert(before.length > 0, item.id + " has no scene animation");
          await page.waitForTimeout(250);
          const after = await loader.locator(".theme-scene").evaluate((el) =>
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.playState === "running")
              .map((a) => Number(a.currentTime)),
          );
          assert(
            after.some((t, i) => t > before[i] + 100),
            item.id + " animation time did not advance",
          );
        }
        await shot(`${item.id}-loader`);
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.equal(
          await page
            .getByRole("button", {
              name: `Preview ${item.name} loader`,
              exact: true,
            })
            .evaluate((el) => el === document.activeElement),
          true,
        );
      }
    },
  );
  await check(
    "Rebuilt Spider-Man and Aurora effects draw their complete geometry and clean up",
    async () => {
      for (const id of ["spider-man", "aurora"]) {
        await apply(id);
        const name = APPEARANCE_THEMES.find((t) => t.id === id).name;
        await page
          .getByRole("button", {
            name: `Try ${name} signature effect`,
            exact: true,
          })
          .click();
        const effect = page.locator(
          `.theme-action-effect[data-effect-theme="${id}"]`,
        );
        await effect.waitFor();
        await page.waitForTimeout(400);
        await shot(`${id}-new-signature`);
        assert.equal(
          await effect.locator("svg").getAttribute("viewBox"),
          "0 0 240 180",
        );
        if (id === "spider-man") {
          assert.equal(await effect.locator(".scene-web-ring").count(), 4);
          assert.equal(await effect.locator(".scene-web-spoke").count(), 8);
        } else assert.equal(await effect.locator(".scene-curtain").count(), 3);
        await page.waitForFunction(
          () => !document.querySelector(".theme-action-effect"),
        );
      }
    },
  );
  await check(
    "Motion preferences leave an accessible stationary loader",
    async () => {
      await page
        .getByRole("switch", { name: "Reduce motion", exact: true })
        .click();
      const dialog = await openLoader("Aurora");
      const loader = dialog.getByRole("status", {
        name: "Loader preview",
        exact: true,
      });
      assert.equal(await loader.getAttribute("data-motion"), "still");
      assert.equal(
        await loader
          .locator("svg")
          .evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter((a) => a.playState === "running").length,
          ),
        0,
      );
      await page.keyboard.press("Escape");
      await apply("hivez");
      const original = await openLoader("Hivez original");
      assert.equal(
        await original
          .locator(".hivez-connection-loader")
          .evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter((a) => a.playState === "running").length,
          ),
        0,
      );
      await page.keyboard.press("Escape");
      await page
        .getByRole("switch", { name: "Reduce motion", exact: true })
        .click();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await apply("aurora");
      const system = await openLoader("Aurora");
      assert.equal(
        await system.locator(".theme-load-status").getAttribute("data-motion"),
        "still",
      );
      await page.keyboard.press("Escape");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page
        .getByRole("switch", { name: "Theme details", exact: true })
        .click();
      const paused = await openLoader("Aurora");
      assert.equal(
        await paused.locator(".theme-load-status").getAttribute("data-motion"),
        "still",
      );
      await page.keyboard.press("Escape");
      await page
        .getByRole("switch", { name: "Theme details", exact: true })
        .click();
      await page.goto(origin + "/settings/accessibility");
      await page
        .getByRole("switch", { name: "High contrast", exact: true })
        .click();
      await settings();
      const contrast = await openLoader("Aurora");
      assert.equal(
        await contrast
          .locator(".theme-load-status")
          .getAttribute("data-motion"),
        "still",
      );
      await page.keyboard.press("Escape");
      await page.goto(origin + "/settings/accessibility");
      await page
        .getByRole("switch", { name: "High contrast", exact: true })
        .click();
      await settings();
    },
  );
  await check(
    "Loader previews and focus controls fit small screens and both lighting modes",
    async () => {
      await apply("spider-man");
      await page.setViewportSize({ width: 320, height: 680 });
      await page.waitForTimeout(300);
      let dialog = await openLoader("Spider-Man");
      let box = await dialog.boundingBox();
      assert(box.x >= 0 && box.x + box.width <= 320);
      await shot("spider-loader-mobile");
      await dialog
        .getByRole("button", { name: "Close loader preview", exact: true })
        .click();
      await apply("aurora");
      await page
        .getByRole("button", { name: "Light A fresh start", exact: true })
        .click();
      dialog = await openLoader("Aurora");
      await shot("aurora-light-mobile");
      await page.keyboard.press("Escape");
      await page
        .getByRole("button", { name: "Dark A softer glow", exact: true })
        .click();
      dialog = await openLoader("Aurora");
      await shot("aurora-dark-mobile");
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 1440, height: 1000 });
    },
  );
  await check(
    "Real pending Firebase reads show the selected loader and resolve into the themed empty state",
    async () => {
      await settings();
      await apply("minecraft");
      await page.route("http://127.0.0.1:8080/**", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1100));
        await route.continue().catch(() => {});
      });
      await page.goto(origin + "/saved", { waitUntil: "domcontentloaded" });
      const pending = page
        .locator('.theme-load-status[data-loader-theme="minecraft"]')
        .first();
      await pending.waitFor({ timeout: 15000 });
      await shot("minecraft-real-pending");
      await page
        .getByRole("heading", { name: "Nothing saved yet", exact: true })
        .waitFor({ timeout: 30000 });
      assert.equal(
        await page.locator('.theme-vignette [data-scene="minecraft"]').count(),
        1,
      );
      await shot("minecraft-saved-empty");
      await page.unroute("http://127.0.0.1:8080/**");
    },
  );
  await check(
    "Composer focus ornament and ordinary post input remain functional",
    async () => {
      await settings();
      await apply("aurora");
      await page.goto(origin + "/create");
      await page.getByRole("button", { name: /Write a post/ }).click();
      const input = page.getByRole("textbox", {
        name: "Post text",
        exact: true,
      });
      await input.fill("A local motion test draft.");
      assert.equal(await input.inputValue(), "A local motion test draft.");
      assert.notEqual(
        await page
          .locator(".dispatch-canvas")
          .evaluate((el) => getComputedStyle(el).boxShadow),
        "none",
      );
      await shot("aurora-focused-composer");
    },
  );
  assert.deepEqual(evidence.errors, []);
  assert.deepEqual(evidence.console, []);
} catch (error) {
  await page.screenshot({ path: `${output}/failure.png`, fullPage: true });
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
