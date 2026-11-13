import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { APPEARANCE_THEMES } from "../src/theme/themes.ts";
import { THEME_SIGNATURES } from "../src/theme/signatures.ts";

process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/theme-signatures";
const { seedDesignData, openAppSession, origin, output } =
  await import("../tests/browser/app-session.mjs");
await seedDesignData();
await fs.mkdir(`${output}/final`, { recursive: true });
const session = await openAppSession({
  width: 1600,
  height: 1100,
  reducedMotion: false,
});
const { page, context, browser, evidence } = session;
const results = [];
const resultFile = process.env.HIVEZ_SIGNATURE_CHECK_ONLY ? "focused-browser-results.json" : "browser-results.json";
const drawings = new Set();
async function check(name, fn) {
  if (
    process.env.HIVEZ_SIGNATURE_CHECK_ONLY &&
    !new RegExp(process.env.HIVEZ_SIGNATURE_CHECK_ONLY).test(name)
  )
    return;
  console.log("CHECK", name);
  await fn();
  results.push({ name, status: "passed" });
  console.log("PASS", name);
}
async function settings(p = page) {
  await p.goto(origin + "/settings/appearance");
  await p.locator(".edition-signature-lab").waitFor();
  await enableMotion(p);
}
async function enableMotion(p = page) {
  const motion = p.getByRole("switch", { name: "Reduce motion", exact: true });
  if ((await motion.getAttribute("aria-checked")) === "true")
    await motion.click();
}
async function apply(id, p = page) {
  const item = APPEARANCE_THEMES.find((t) => t.id === id);
  await p
    .getByRole("button", {
      name: new RegExp(`^Preview ${item.name}(, current theme)?$`),
    })
    .click();
  const action = p.getByRole("button", {
    name: `Apply ${item.name} from preview`,
    exact: true,
  });
  if (await action.count()) await action.click();
  await p.waitForFunction(
    (id) => document.documentElement.dataset.hivezTheme === id,
    id,
  );
}
async function screenshot(name, p = page) {
  await p.screenshot({ path: `${output}/final/${name}.png` });
}
async function waitForCleanup(p = page) {
  await p.waitForFunction(
    () => !document.querySelector(".theme-action-effect"),
  );
}
try {
  await settings();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enableMotion();
  await check(
    "All thirteen editions have unique, working action and arrival signatures",
    async () => {
      assert.equal(APPEARANCE_THEMES.length, 13);
      for (const item of APPEARANCE_THEMES) {
        await apply(item.id);
        assert.equal(
          await page.locator(".edition-signature-lab h3").textContent(),
          THEME_SIGNATURES[item.id].name,
        );
        await page
          .getByRole("button", {
            name: `Try ${item.name} signature effect`,
            exact: true,
          })
          .click();
        const effect = page.locator(
          `.theme-action-effect[data-effect-theme="${item.id}"]`,
        );
        await effect.waitFor();
        drawings.add(await effect.locator("svg").innerHTML());
        assert.equal(
          await effect.evaluate((el) => getComputedStyle(el).pointerEvents),
          "none",
        );
        await page.waitForTimeout(220);
        await screenshot(`${item.id}-signature-demo`);
        await waitForCleanup();
        await page
          .locator(".hv-nav-links")
          .getByRole("link", { name: "Your feed", exact: true })
          .click();
        await page
          .locator(`.theme-arrival[data-effect-theme="${item.id}"]`)
          .waitFor();
        await page.locator(".app-feed-card").first().waitFor();
        await page.waitForTimeout(100);
        await screenshot(`${item.id}-feed-arrival`);
        await settings();
      }
      assert.equal(drawings.size, 13);
    },
  );
  await check(
    "Action effects clean up, stay bounded and never intercept buttons",
    async () => {
      await apply("ocean");
      await page
        .locator(".hv-nav-links")
        .getByRole("link", { name: "Your feed", exact: true })
        .click();
      const post = page.locator(".app-feed-card").first();
      await post.waitFor();
      await page.locator(".theme-effects").waitFor();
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
      assert((await page.locator(".theme-action-effect").count()) <= 3);
      await waitForCleanup();
      const c = page.getByRole("button", {
        name: "Collapse navigation",
        exact: true,
      });
      await c.click();
      await page.waitForFunction(() =>
        document.querySelector(".theme-action-effect"),
      );
      const point = await page
        .locator(".theme-action-effect")
        .first()
        .boundingBox();
      assert(point.x >= 0 && point.y >= 0);
      await page
        .getByRole("button", { name: "Expand navigation", exact: true })
        .click();
      await waitForCleanup();
    },
  );
  await check(
    "Theme details can be disabled and the choice survives a reload",
    async () => {
      await settings();
      await page
        .getByRole("switch", { name: "Theme details", exact: true })
        .click();
      assert.equal(await page.locator(".theme-effects").count(), 0);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.dataset.themeDetails,
        ),
        "false",
      );
      await page.reload();
      await page
        .getByRole("switch", { name: "Theme details", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("switch", { name: "Theme details", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await page
        .getByRole("switch", { name: "Theme details", exact: true })
        .click();
      await enableMotion();
    },
  );
  await check(
    "Reduced motion, operating-system motion preference and high contrast suppress effects",
    async () => {
      await page
        .getByRole("switch", { name: "Reduce motion", exact: true })
        .click();
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await page
        .getByRole("switch", { name: "Reduce motion", exact: true })
        .click();
      await page.locator(".theme-effects").waitFor();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(
        () => !document.querySelector(".theme-effects"),
      );
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.locator(".theme-effects").waitFor();
      assert.equal(await page.locator("[data-theme-detail-demo]").isDisabled(),false);
      await page.emulateMedia({forcedColors:"active"});
      await page.waitForFunction(() => !document.querySelector(".theme-effects"));
      assert.equal(await page.locator("[data-theme-detail-demo]").isDisabled(),true);
      await page.emulateMedia({forcedColors:"none"});
      await page.locator(".theme-effects").waitFor();
      await page.goto(origin + "/settings/accessibility");
      const contrast = page.getByRole("switch", {
        name: "High contrast",
        exact: true,
      });
      await contrast.click();
      assert.equal(await page.locator(".theme-effects").count(), 0);
      await contrast.click();
    },
  );
  await check(
    "Keyboard demo keeps focus and text entry never triggers decoration",
    async () => {
      await settings();
      await apply("lavender");
      const demo = page.getByRole("button", {
        name: "Try Lavender signature effect",
        exact: true,
      });
      await demo.focus();
      await page.keyboard.press("Enter");
      await page
        .locator('.theme-action-effect[data-effect-theme="lavender"]')
        .waitFor();
      assert.equal(
        await demo.evaluate((el) => el === document.activeElement),
        true,
      );
      await waitForCleanup();
      await page.goto(origin + "/create");
      await page.getByRole("button", { name: /Write a post/ }).click();
      const text = page.getByRole("textbox", {
        name: "Post text",
        exact: true,
      });
      await text.fill("Local signature test draft.");
      await page.waitForTimeout(1400);
      assert.equal(await page.locator(".theme-action-effect").count(), 0);
      assert.equal(await text.inputValue(), "Local signature test draft.");
      await screenshot("lavender-composer");
    },
  );
  await check(
    "Minecraft has a light and dark voxel UI and responsive controls",
    async () => {
      await settings();
      await apply("minecraft");
      for (const mode of ["Light A fresh start", "Dark A softer glow"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        await page.waitForTimeout(800);
        await page.evaluate(() => scrollTo({top:0,behavior:"instant"}));
        await page.locator(".edition-feature").screenshot({path:`${output}/final/minecraft-${mode.startsWith("Light") ? "light" : "dark"}-hero.png`});
        await screenshot(
          `minecraft-${mode.startsWith("Light") ? "light" : "dark"}-settings`,
        );
      }
      for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(350);
        const dimensions = await page.evaluate(() => ({
          viewport: innerWidth,
          content: document.documentElement.scrollWidth,
        }));
      assert(dimensions.content <= dimensions.viewport + 1, JSON.stringify(dimensions));
        await page
          .getByRole("button", {
            name: "Try Minecraft signature effect",
            exact: true,
          })
          .click();
        await page.waitForTimeout(220);
        await screenshot(`minecraft-${width}-effect`);
        await waitForCleanup();
      }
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
    `${output}/${resultFile}`,
    JSON.stringify({ origin, results, evidence }, null, 2),
  );
  await browser.close();
}

const touch = await openAppSession({
  width: 390,
  height: 844,
  hasTouch: true,
  reducedMotion: false,
});
try {
  await settings(touch.page);
  await enableMotion(touch.page);
  await apply("minecraft", touch.page);
  const demo = touch.page.getByRole("button", {
    name: "Try Minecraft signature effect",
    exact: true,
  });
  await demo.scrollIntoViewIfNeeded();
  const box = await demo.boundingBox();
  await touch.page.touchscreen.tap(
    box.x + box.width / 2,
    box.y + box.height / 2,
  );
  await touch.page
    .locator('.theme-action-effect[data-effect-theme="minecraft"]')
    .waitFor();
  await touch.page.waitForTimeout(220);
  await screenshot("minecraft-touch", touch.page);
  await waitForCleanup(touch.page);
  assert.deepEqual(touch.evidence.errors, []);
  results.push({
    name: "Real touch emulation triggers Minecraft effects and cleanup",
    status: "passed",
  });
} finally {
  await touch.browser.close();
  await fs.writeFile(
    `${output}/${resultFile}`,
    JSON.stringify(
      { origin, results, evidence, touch: touch.evidence },
      null,
      2,
    ),
  );
}
console.log(JSON.stringify({ passed: results.length, evidence }, null, 2));
