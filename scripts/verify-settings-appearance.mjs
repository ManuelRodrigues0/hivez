import assert from "node:assert/strict";
import fs from "node:fs/promises";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs", import.meta.url).href;
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/settings-minecraft";
const { seedDesignData, openAppSession, origin, output } = await import("../tests/browser/app-session.mjs");
await seedDesignData();
await fs.mkdir(output, { recursive: true });
const report = { checks: [], errors: [], layouts: [], note: "Actual application and Firebase SDK with synthetic local emulator data only." };
const pass = text => { console.log("PASS", text); report.checks.push(text); };
const session = await openAppSession({ width: 1536, height: 960, theme: "dark", reducedMotion: false, preservePreferences: true });
const { page, browser, evidence } = session;
async function layout(label) {
  const state = await page.evaluate(() => {
    const brand = document.querySelector(".settings-brand");
    const overview = document.querySelector('.settings-sidebar-link[href="/settings"]');
    const visible = brand && brand.getBoundingClientRect().width > 0;
    return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, sidebar: visible, gap: visible ? overview.getBoundingClientRect().top - brand.getBoundingClientRect().bottom : null };
  });
  report.layouts.push({ label, ...state });
  assert(state.scrollWidth <= state.width + 1, JSON.stringify(state));
  if (state.sidebar) assert(state.gap >= 22, JSON.stringify(state));
}
async function capture(name) { await page.screenshot({ path: `${output}/${name}.png` }); }
async function mode(name) { await page.getByRole("button", { name: name === "dark" ? /Dark A softer glow/ : /Light A fresh start/ }).click(); }
async function signature(name) {
  await page.waitForFunction(() => !document.querySelector(".theme-action-effect"));
  await page.getByRole("button", { name: "Try Minecraft signature effect", exact: true }).click();
  const effect = page.locator('.theme-action-effect[data-effect-theme="minecraft"]').last();
  await effect.locator(".mc-tap-signature").waitFor();
  assert.equal(await effect.evaluate(el => getComputedStyle(el).pointerEvents), "none");
  const state = await effect.evaluate(el => {
    const r = el.getBoundingClientRect();
    const animations = el.getAnimations({ subtree: true });
    animations.forEach(animation => { animation.pause(); animation.currentTime = 520; });
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: innerWidth, height: innerHeight, animations: animations.length };
  });
  assert(state.left >= 0 && state.top >= 0 && state.right <= state.width && state.bottom <= state.height);
  assert(state.animations >= 5);
  await effect.screenshot({ path: `${output}/${name}.png` });
  await effect.evaluate(el => el.getAnimations({ subtree: true }).forEach(animation => animation.play()));
  await effect.waitFor({ state: "detached", timeout: 4000 });
}
try {
  await page.goto(origin + "/settings");
  await page.locator(".settings-brand").waitFor();
  await layout("default sidebar");
  await page.getByRole("button", { name: "Collapse navigation", exact: true }).click();
  await page.mouse.move(750, 400); await page.waitForTimeout(350);
  await layout("collapsed app navigation");
  await capture("settings-overview-fixed");
  for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 960 }); await page.waitForTimeout(200);
    await layout(`overview ${width}`);
  }
  pass("Settings title and Overview stay separated, with no horizontal overflow across phone/tablet/desktop");

  await page.setViewportSize({ width: 1536, height: 960 });
  await page.goto(origin + "/settings/appearance");
  await page.getByRole("button", { name: "Preview Minecraft", exact: true }).click();
  await page.getByRole("button", { name: "Apply Minecraft from preview", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.dataset.hivezTheme === "minecraft");
  assert.equal(await page.evaluate(() => localStorage.getItem("hivez-appearance-theme")), "minecraft");
  assert.equal(await page.locator('.edition-feature [data-scene="minecraft"] .mc-block').count(), 4);
  await page.locator(".edition-feature").scrollIntoViewIfNeeded();
  await capture("minecraft-light");
  await signature("minecraft-signature-light");
  await mode("dark");
  await layout("Minecraft dark");
  await page.locator(".edition-feature").scrollIntoViewIfNeeded();
  await capture("minecraft-dark");
  await signature("minecraft-signature-dark");
  pass("Minecraft keeps its identity and selection, with shared grass-block art and a nonblocking signature that cleans up in both modes");

  await page.getByRole("button", { name: "Preview Minecraft loader", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Minecraft loader preview", exact: true });
  await dialog.waitFor();
  assert.equal(await dialog.locator('.theme-scene[data-scene="minecraft"] .mc-block').count(), 4);
  await capture("minecraft-loader");
  await dialog.getByRole("button", { name: "Close loader preview", exact: true }).click();
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await layout("large font");
  await page.getByRole("button", { name: "Default", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Minecraft is your current theme", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.hivezTheme), "minecraft");
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), true);
  pass("Loader uses the same art, large-font spacing stays clear and theme/mode survive reload");

  await page.getByRole("switch", { name: "Reduce motion", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Try Minecraft signature effect", exact: true }).isDisabled(), true);
  assert.equal(await page.locator(".theme-effects").count(), 0);
  await page.getByRole("switch", { name: "Reduce motion", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => !document.querySelector(".theme-effects"));
  assert.equal(await page.getByRole("button", { name: "Try Minecraft signature effect", exact: true }).isDisabled(), true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  pass("Reduced motion settings and system preference suppress the signature");

  for (const [width, height] of [[390,844], [320,720], [768,1024], [844,390]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(200); await layout(`appearance ${width}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".edition-feature").scrollIntoViewIfNeeded();
  await capture("minecraft-mobile");
  await signature("minecraft-signature-mobile");
  await page.goto(origin + "/settings");
  await page.locator(".settings-page-heading").waitFor(); await capture("settings-mobile");
  await page.setViewportSize({ width: 1536, height: 960 });
  await page.goto(origin + "/search");
  await page.locator(".hv-explore-tile").first().waitFor();
  await capture("minecraft-explore");
  pass("The refreshed theme and signature fit narrow phones, landscape and tablet, and carry through Explore");
  report.errors.push(...evidence.errors);
  assert.deepEqual(report.errors, []);
} catch (error) {
  report.errors.push(error.stack || error.message);
  throw error;
} finally {
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
