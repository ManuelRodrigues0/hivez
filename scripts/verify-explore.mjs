import assert from "node:assert/strict";
import fs from "node:fs/promises";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs", import.meta.url).href;
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/explore-original";
const { seedDesignData, openAppSession, saveDoc, origin, project, output } = await import("../tests/browser/app-session.mjs");
const uid = await seedDesignData();
await fs.mkdir(output, { recursive: true });
const captions = ["Neighbours giving a little care to our shared green.", "A safer walk starts with our shared streets.", "A little time together can make a difference.", "Saturday mornings in the neighbourhood.", "Small acts. A little local change.", "Our corner, our community."];
for (let i = 0; i < captions.length; i++) await saveDoc(`posts/original-explore-${i}`, {
  uid: i % 2 ? "local-neighbour-two" : "local-neighbour-one", username: i % 2 ? "jamiechen" : "samrivera", displayName: i % 2 ? "Jamie Chen" : "Sam Rivera", photoURL: "/avatars/319cd5c2-5426-45ff-a2c8-700d41b25e97.jpg", caption: captions[i], category: i % 2 ? "roads" : "waste", hashtags: i === 0 ? ["cleanup"] : ["community"],
  mediaUrl: `/auth/${["people-together", "shared-street", "local-action"][i % 3]}.jpg`, mediaType: "image", likes: i * 3, comments: i, shares: 0, visibility: "public", sensitive: false, createdAt: new Date(Date.now() - i * 3600000),
});
await saveDoc("posts/original-explore-sensitive", { uid: "local-neighbour-one", username: "samrivera", displayName: "Sam Rivera", caption: "Sensitive discovery fixture", category: "waste", mediaUrl: "/auth/local-action.jpg", mediaType: "image", likes: 0, comments: 0, shares: 0, visibility: "public", sensitive: true, createdAt: new Date(Date.now() - 9000000) });
function field(value) {
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, field(entry)])) } };
}
async function patchDoc(path, values) {
  const mask = new URLSearchParams(); Object.keys(values).forEach(key => mask.append("updateMask.fieldPaths", key));
  const response = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/${path}?${mask}`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, field(value)])) }) });
  assert(response.ok, await response.text());
}
const report = { checks: [], errors: [], note: "Original Explore/Topics structure retained, with visual refinements. Actual application and Firebase SDK; synthetic local emulator data only." };
const pass = name => { report.checks.push(name); console.log("PASS", name); };
async function shot(page, name) { await page.screenshot({ path: `${output}/${name}.png`, fullPage: true }); }
async function fits(page) {
  const state = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, columns: getComputedStyle(document.querySelector(".hv-explore-grid")).gridTemplateColumns.split(" ").length }));
  assert(state.scrollWidth <= state.width + 1, JSON.stringify(state)); assert.equal(state.columns, 3);
}
let desktop, mobile;
try {
  desktop = await openAppSession({ width: 1440, height: 1000 });
  const { page } = desktop;
  await page.goto(origin + "/search");
  await page.locator(".hv-explore-tile").first().waitFor();
  await page.getByRole("heading", { name: "Find a little common ground." }).waitFor();
  assert.equal(await page.locator(".hv-explore-tabs > button").count(), 2);
  assert(await page.locator(".hv-explore-tile.col-span-2").count() > 0);
  assert(await page.locator(".hv-explore-text").count() > 0);
  const search = page.getByRole("searchbox", { name: "Search people, posts, and hives" });
  assert.equal(await search.evaluate(el => el === document.activeElement), false);
  await fits(page); await shot(page, "explore-desktop-light");
  const card = page.locator(".hv-explore-tile").filter({ has: page.getByRole("button", { name: `Open post by samrivera: ${captions[0]}`, exact: true }) });
  await card.hover();
  await card.getByRole("button", { name: "Like post", exact: true }).click();
  await card.getByRole("button", { name: "Unlike post", exact: true }).waitFor();
  await card.getByRole("button", { name: "Unlike post", exact: true }).click();
  await card.getByRole("button", { name: "Like post", exact: true }).waitFor();
  await card.getByRole("button", { name: /^Open post by/ }).click();
  await page.waitForURL(origin + "/post/original-explore-0");
  pass("Original mixed photo/text mosaic, featured tiles and inline actions retained; like and open-post flows work");

  await page.goto(origin + "/search");
  await page.locator(".hv-explore-tile").first().waitFor();
  await page.getByRole("button", { name: "topics", exact: true }).click();
  await page.getByRole("heading", { name: "Trending Hives", exact: true }).waitFor();
  await shot(page, "explore-topics");
  await page.getByRole("button", { name: "Lost Pets", exact: true }).click();
  assert.equal(await search.inputValue(), "Lost Pets");
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await page.getByRole("button", { name: "explore", exact: true }).click();
  await page.locator(".hv-explore-tile").first().waitFor();
  pass("Original Explore and Topics tabs and topic-to-search navigation retained");

  await search.fill("Sam");
  await page.getByRole("button").filter({ hasText: "Sam Rivera" }).waitFor();
  await page.getByRole("button", { name: "users", exact: true }).click();
  await page.getByRole("button").filter({ hasText: "Sam Rivera" }).click();
  await page.waitForURL(/\/profile\?uid=local-neighbour-one/);
  await page.goto(origin + "/search");
  await search.fill("#cleanup");
  await page.getByRole("button", { name: `Open post by Sam Rivera: ${captions[0]}`, exact: true }).waitFor();
  await page.getByRole("button", { name: "posts", exact: true }).click();
  await page.getByRole("button", { name: `Open post by Sam Rivera: ${captions[0]}`, exact: true }).click();
  await page.waitForURL(origin + "/post/original-explore-0");
  await page.goto(origin + "/search");
  await search.fill("not-found-explore-fixture");
  await page.getByText("No results found", { exact: true }).waitFor();
  await search.fill("Sam");
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await page.getByRole("button", { name: "explore", exact: true }).click();
  await page.locator(".hv-explore-tile").first().waitFor();
  await page.waitForTimeout(400); assert.equal(await search.inputValue(), "");
  pass("Original people and post search works, including hashtags, empty results and clearing pending searches");

  await patchDoc(`users/${uid}`, { preferences: { sensitiveContent: "blur" } });
  await page.locator(".hv-explore-sensitive-label").first().waitFor();
  await patchDoc(`users/${uid}`, { preferences: { sensitiveContent: "hide" } });
  await page.getByRole("button", { name: /Open post by samrivera: Sensitive discovery fixture/ }).waitFor({ state: "detached" });
  await patchDoc("posts/original-explore-1", { visibility: "private" });
  await page.getByRole("button", { name: `Open post by jamiechen: ${captions[1]}`, exact: true }).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Switch to dark theme", exact: true }).first().click();
  await page.waitForTimeout(600); await page.mouse.move(0, 0); await shot(page, "explore-desktop-dark");
  report.errors.push(...desktop.evidence.errors);
  pass("Live privacy and sensitive-content preferences still update correctly");

  mobile = await openAppSession({ width: 390, height: 844, hasTouch: true, theme: "dark" });
  const mp = mobile.page;
  await mp.goto(origin + "/search");
  await mp.locator(".hv-explore-tile").first().waitFor();
  await fits(mp); await shot(mp, "explore-mobile");
  for (const [width, height] of [[320,720], [360,740], [430,932], [844,390], [768,1024]]) {
    await mp.setViewportSize({ width, height }); await mp.waitForTimeout(200); await fits(mp);
    const clipped = await mp.locator(".hv-explore-tile").evaluateAll(cards => cards.some(card => {
      const r = card.getBoundingClientRect();
      return [...card.querySelectorAll(".hv-explore-actions button")].some(button => { const b = button.getBoundingClientRect(); return b.right > r.right + 1 || b.left < r.left - 1; });
    }));
    assert.equal(clipped, false, `Clipped post actions at ${width}px`);
  }
  await mp.setViewportSize({ width: 390, height: 844 });
  await mp.getByRole("searchbox", { name: "Search people, posts, and hives" }).fill("Sam");
  await mp.getByRole("button").filter({ hasText: "Sam Rivera" }).waitFor();
  await shot(mp, "explore-mobile-search");
  report.errors.push(...mobile.evidence.errors);
  pass("Original layout fits phone, narrow phone, tablet and landscape; post actions stay within tiles");
  assert.deepEqual(report.errors, []);
} catch (error) {
  report.errors.push(error.stack || error.message);
  throw error;
} finally {
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(report, null, 2));
  await mobile?.browser.close(); await desktop?.browser.close();
}
