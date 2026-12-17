import assert from "node:assert/strict";
import fs from "node:fs/promises";

process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs", import.meta.url).href;
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/logout-fix";
const { seedDesignData, openAppSession, origin, output } = await import("../tests/browser/app-session.mjs");
await seedDesignData();
await fs.mkdir(output, { recursive: true });
const report = { checks: [], errors: [], note: "Local Firebase demo emulators only; no production account used." };
const pass = name => { report.checks.push(name); console.log("PASS", name); };
const setupContext = context => context.addInitScript(() => {
  window.__sawNotFound = false;
  new MutationObserver(() => {
    if (document.getElementById("not-found-title")) window.__sawNotFound = true;
  }).observe(document, { childList: true, subtree: true });
});
async function signIn(page) {
  await page.goto(origin + "/login");
  await page.getByLabel("Email address", { exact: true }).fill("design-test@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("Local-Design-Only-2026!");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(origin + "/");
  await page.locator(".hv-app").waitFor();
}
async function homeAfterLogout(page) {
  await page.waitForURL(origin + "/");
  await page.locator(".hv-app").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.__sawNotFound), false, "Logout briefly rendered the 404 page");
}
let desktop, mobile;
try {
  desktop = await openAppSession({ reducedMotion: false, setupContext });
  const { page } = desktop;
  for (const route of ["/chats", "/profile"]) {
    await page.goto(origin + route);
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await homeAfterLogout(page);
    pass(`Navigation logout from ${route} opens public home without a 404 flash`);
    await signIn(page);
  }
  await page.goto(origin + "/settings");
  await page.getByRole("button", { name: "Sign out of Hivez", exact: true }).click();
  await homeAfterLogout(page);
  pass("Settings sign-out opens public home without a 404 flash");
  await signIn(page);
  await page.goto(origin + "/settings/delete");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out", exact: true }).click();
  await homeAfterLogout(page);
  pass("Account access sign-out confirmation opens public home without a 404 flash");
  for (const route of ["/chats", "/settings/privacy", "/profile/edit", "/camera", "/create", "/admin/users", "/hive/demo", "/issue-community/demo/details"]) {
    await page.goto(origin + route);
    await page.waitForURL(origin + "/");
    assert.equal(await page.evaluate(() => window.__sawNotFound), false);
  }
  pass("Signed-out account links redirect safely; stale account URLs do not display a 404");
  await page.goto(origin + "/this-page-does-not-exist");
  await page.getByRole("heading", { name: "Page not found", exact: true }).waitFor();
  pass("Genuinely unknown URLs retain the 404 page");

  await page.goto(origin + "/login");
  await page.locator(".ha-bee").waitFor();
  assert.match(await page.locator(".ha-bee img").getAttribute("src"), /newbee2\.png/);
  await page.getByRole("button", { name: "Say hi to the Hivez bee" }).click();
  assert.match(await page.locator(".ha-bee video").getAttribute("src"), /bee-wave\.webm/);
  await page.waitForFunction(() => document.querySelector(".ha-bee video")?.readyState >= 2);
  await page.screenshot({ path: `${output}/original-login-bee.png`, fullPage: true });
  await page.getByLabel("Password", { exact: true }).focus();
  assert.match(await page.locator(".ha-bee video").getAttribute("src"), /bee-shy\.webm/);
  await page.waitForFunction(() => document.querySelector(".ha-bee video")?.dataset.privacyHeld === "true");
  await page.goto(origin + "/signup");
  await page.locator(".ha-bee").waitFor();
  assert.match(await page.locator(".ha-bee video").getAttribute("src"), /bee-fly\.webm/);
  pass("Login and signup use the original bee artwork, greeting, flight and held privacy animation");
  report.errors.push(...desktop.evidence.errors);

  mobile = await openAppSession({ width: 390, height: 844, hasTouch: true, setupContext });
  await mobile.page.goto(origin + "/chats");
  await mobile.page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await mobile.page.getByRole("dialog", { name: "Navigation" }).getByRole("button", { name: "Log out", exact: true }).click();
  await homeAfterLogout(mobile.page);
  pass("Mobile menu logout opens public home without a 404 flash");
  report.errors.push(...mobile.evidence.errors);
  assert.deepEqual(report.errors, []);
} finally {
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(report, null, 2));
  await mobile?.browser.close();
  await desktop?.browser.close();
}
