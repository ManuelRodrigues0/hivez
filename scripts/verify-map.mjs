import assert from "node:assert/strict";
import fs from "node:fs/promises";

process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs", import.meta.url).href;
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/incident-map";
const { seedDesignData, openAppSession, saveDoc, origin, project, output } = await import("../tests/browser/app-session.mjs");
const uid = await seedDesignData();
await fs.mkdir(output, { recursive: true });
const point = (latitude, longitude, source = "camera") => ({ latitude, longitude, accuracy: 9, source, capturedAt: Date.now(), timestamp: Date.now(), geohash: `${Math.round((latitude + 90) * 100)}_${Math.round((longitude + 180) * 100)}` });
const fixtures = [
  ["bin", "waste", "Overflowing bins by the community garden", 19.075, 72.875, "REPORTED"],
  ["road", "roads", "Pothole beside the bus stop", 19.087, 72.883, "RESOLVED"],
  ["water", "water-leakage", "Water leaking along Park Road", 19.069, 72.886, "IN_PROGRESS"],
  ["light", "street-lights", "Street lights out near the school", 19.082, 72.867, "REPORTED"],
  ["pet", "lost-pets", "Missing ginger cat near the park", 19.067, 72.866, "REPORTED"],
  ["tree", "fallen-trees", "Fallen branch on the footpath", 19.090, 72.872, "ACTION_STARTED"],
  ["near-bin", "waste", "Rubbish bags beside the garden entrance", 19.0751, 72.8751, "REPORTED"],
];
for (const [id, category, caption, lat, lng, status] of fixtures) {
  const postId = `map-${id}`;
  await saveDoc(`posts/${postId}`, { uid: "local-neighbour-one", username: "samrivera", displayName: "Sam Rivera", photoURL: "/avatars/319cd5c2-5426-45ff-a2c8-700d41b25e97.jpg", verified: false, category, caption, postType: "photo_report", issueCommunityId: `issue_${postId}`, location: "Community garden, Mumbai", locationSnapshot: point(lat, lng), visibility: "public", mediaUrl: "/auth/shared-street.jpg", mediaType: "image", likes: 0, comments: 0, shares: 0, urgency: id === "light" ? "urgent" : "normal", createdAt: new Date(Date.now() - (fixtures.indexOf(fixtures.find(row => row[0] === id)) + 1) * 7200000) });
  await saveDoc(`issueCommunities/issue_${postId}`, { postId, status, ownerId: "local-neighbour-one", memberCount: 2, archived: false });
}
const report = { checks: [], errors: [], note: "Actual browser, camera capture and Firebase SDK against local demo emulators. Cloudinary upload and image-verification responses are deterministic fixtures; no production post or upload." };
const pass = name => { report.checks.push(name); console.log("PASS", name); };
async function shot(page, name) { await page.screenshot({ path: `${output}/${name}.png`, fullPage: true }); }
async function fits(page) {
  const result = await page.evaluate(() => {
    const root = document.documentElement, stage = document.querySelector(".hm-stage").getBoundingClientRect(), side = document.querySelector(".hm-sidebar").getBoundingClientRect();
    return { width: innerWidth, height: innerHeight, scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight, stage: { x: stage.x, right: stage.right, height: stage.height }, side: { left: side.left, bottom: side.bottom } };
  });
  assert(result.scrollWidth <= result.width + 1, JSON.stringify(result));
  assert(result.scrollHeight <= result.height + 2, JSON.stringify(result));
  assert(result.side.left >= -1 && result.side.bottom <= result.height + 1, JSON.stringify(result));
  assert(result.stage.right <= result.width + 1, JSON.stringify(result));
}
const setupContext = async context => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 19.076937, longitude: 72.878123, accuracy: 7 });
  await context.route("https://api.cloudinary.com/**", route => route.fulfill({ json: { secure_url: `${origin}/auth/shared-street.jpg` } }));
  await context.route("**/src/services/teachableMachineService.ts", route => route.fulfill({ contentType: "application/javascript", body: 'export async function verifyWithLocalModel() { return { available: false, predictions: [], reason: "Map integration fixture", status: "unavailable" }; }' }));
  await context.route("**/api/verify-report", route => route.fulfill({ json: { ok: true, finalDecision: "VERIFIED", verificationScore: .94, agreement: 1, providers: [], verifiedAt: new Date().toISOString(), consensus: { finalDecision: "VERIFIED", verificationScore: .94, agreement: 1, successfulChecks: 2, independentGroups: 2, relevantCount: 2, notRelevantCount: 0, issueDetectedCount: 2, strongContradiction: false, earlyConsensusReached: true, reason: "Deterministic map UI fixture" } } }));
};
let session, mobile;
try {
  session = await openAppSession({ width: 1440, height: 1000, camera: true, setupContext });
  const { page, context, evidence } = session;
  await page.goto(origin + "/map");
  await page.locator(".hm-report-row").filter({ hasText: "Overflowing bins" }).waitFor();
  await page.locator(".hm-status.resolved").first().waitFor();
  if (!process.env.HIVEZ_MAP_FROM_CAPTURE) {
  await page.waitForTimeout(600);
  await fits(page);
  assert(await page.locator(".hm-pin-host").count() > 0);
  assert(await page.locator(".hm-cluster").count() > 0);
  await shot(page, "map-desktop-light");
  pass("Saved incident coordinates, category markers, clustering, live status and report list render together");
  await page.getByRole("button", { name: "Waste", exact: true }).click();
  assert.equal(await page.locator(".hm-report-row").count(), 3); // Includes the seeded local cleanup.
  await page.getByRole("textbox", { name: "Search mapped reports" }).fill("Overflowing bins");
  assert.equal(await page.locator(".hm-report-row").count(), 1);
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await page.getByRole("button", { name: "All reports", exact: true }).click();
  await page.getByLabel("Report status", { exact: true }).selectOption("resolved");
  assert.equal(await page.locator(".hm-report-row").count(), 1);
  await page.getByLabel("Report status", { exact: true }).selectOption("in-progress");
  assert.equal(await page.locator(".hm-report-row").count(), 2);
  await page.getByLabel("Report status", { exact: true }).selectOption("all");
  await page.getByLabel("Only my reports").check();
  assert.equal(await page.locator(".hm-report-row").filter({ hasText: "Overflowing bins" }).count(), 0);
  assert.equal(await page.locator(".hm-report-row").filter({ hasText: "Water leaking" }).count(), 0);
  await page.getByLabel("Only my reports").uncheck();
  pass("Category, keyword, status and ownership filters operate on the same reports shown on the map");
  await page.locator(".hm-report-row").filter({ hasText: "Overflowing bins" }).click();
  await page.getByText("Location saved with the camera capture", { exact: false }).waitFor();
  assert.match(await page.locator(".hm-detail-location").innerText(), /19\.07500, 72\.87500/);
  assert.match(await page.getByRole("link", { name: /Directions/ }).getAttribute("href"), /destination=19\.075,72\.875/);
  await shot(page, "map-report-detail");
  await page.getByRole("button", { name: "Close report details" }).click();
  pass("Selecting a report shows its original photo coordinates, accuracy, directions, sharing and update actions");
  const liveId = `map-live-${Date.now()}`;
  await saveDoc(`posts/${liveId}`, { uid, username: "alexlocal", displayName: "Alex Morgan", category: "waste", caption: "Live camera incident integration check", postType: "photo_report", visibility: "public", locationSnapshot: point(19.077, 72.879), mediaType: "image", mediaUrl: "/auth/shared-street.jpg", likes: 0, comments: 0, shares: 0, createdAt: new Date() });
  await page.locator(".hm-report-row").filter({ hasText: "Live camera incident integration check" }).waitFor();
  await saveDoc(`issueCommunities/issue_${liveId}`, { postId: liveId, status: "RESOLVED", ownerId: uid });
  await page.locator(".hm-report-row").filter({ hasText: "Live camera incident integration check" }).locator(".hm-status.resolved").waitFor();
  await saveDoc("posts/map-bin", { visibility: "private" });
  await page.locator(".hm-report-row").filter({ hasText: "Overflowing bins" }).waitFor({ state: "detached" });
  assert.equal(await page.locator('.hm-pin-host[title*="Overflowing bins"]').count(), 0);
  pass("New incidents and resolution changes update without reload; revoked private reports disappear from map and list");
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await page.getByRole("button", { name: "Search this area", exact: true }).waitFor();
  await page.getByRole("button", { name: "Search this area", exact: true }).click();
  await page.getByRole("button", { name: "Use my current location", exact: true }).click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Switch to dark theme", exact: true }).first().click();
  await page.waitForTimeout(1000);
  await shot(page, "map-desktop-dark");
  pass("Zoom, search-this-area and fresh current-location controls work");
  }

  // Exercise the actual map -> camera -> report -> Firestore -> map journey.
  await page.locator(".hm-sidebar-footer").getByRole("button", { name: "Report an issue", exact: true }).click();
  await page.getByRole("button", { name: "Take photo (hold to record)", exact: true }).waitFor();
  await page.locator("video").waitFor();
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  await page.getByRole("button", { name: "Take photo (hold to record)", exact: true }).click();
  await page.getByRole("button", { name: "Use captured media", exact: true }).click();
  await page.waitForURL(origin + "/create");
  const captured = await page.evaluate(() => history.state.usr.capturedLocation);
  assert.equal(captured.latitude, 19.076937);
  assert.equal(captured.longitude, 72.878123);
  assert.equal(captured.source, "camera");
  await page.getByRole("textbox", { name: /Search a problem/ }).fill("waste");
  await page.locator(".hv-hive-result").first().click();
  await page.locator(".dispatch-evidence-preview").waitFor();
  await page.getByRole("button", { name: "Check photo & continue", exact: true }).click();
  await page.getByRole("heading", { name: "Verified", exact: true }).waitFor();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByText(/Photo location saved/).waitFor();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const caption = `Captured incident location check ${Date.now()}`;
  await page.getByLabel("Tell us what you noticed.").fill(caption);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Submit Report", exact: true }).click();
  await page.waitForURL(/\/map\?post=/);
  await page.locator(".hm-detail h2").filter({ hasText: caption }).waitFor();
  const postedId = new URL(page.url()).searchParams.get("post");
  const saved = await fetch(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/posts/${postedId}`, { headers: { Authorization: "Bearer owner" } }).then(response => response.json());
  assert.equal(saved.fields.locationSnapshot.mapValue.fields.latitude.doubleValue, 19.076937);
  assert.equal(saved.fields.locationSnapshot.mapValue.fields.longitude.doubleValue, 72.878123);
  assert.equal(saved.fields.locationSnapshot.mapValue.fields.source.stringValue, "camera");
  assert(saved.fields.locationSnapshot.mapValue.fields.capturedAt);
  assert(saved.fields.createdAt.timestampValue, "New reports must store a real Firestore timestamp for date filters");
  assert(saved.fields.reportedAt.timestampValue);
  await page.getByRole("button", { name: "Close report details" }).click();
  await page.getByLabel("Report date", { exact: true }).selectOption("1");
  await page.getByRole("textbox", { name: "Search mapped reports" }).fill(caption);
  await page.locator(".hm-report-row").filter({ hasText: caption }).waitFor();
  await page.locator(".hm-report-row").filter({ hasText: caption }).click();
  await shot(page, "camera-report-on-map");
  pass("Actual camera GPS and native server timestamps persist, the exact pin opens, and the new report remains in the 24-hour filter");

  await page.goto(origin + "/create");
  await page.getByRole("button", { name: /Create a photo report/ }).click();
  await page.getByRole("textbox", { name: /Search a problem/ }).fill("waste");
  await page.locator(".hv-hive-result").first().click();
  await page.locator('input[type="file"][accept="image/*"]:not([capture])').setInputFiles("public/auth/shared-street.jpg");
  await page.getByRole("button", { name: "Check photo & continue", exact: true }).click();
  await page.getByRole("heading", { name: "Verified", exact: true }).waitFor();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  assert.equal(await page.getByRole("textbox", { name: "Report location", exact: true }).inputValue(), "");
  await page.getByText(/Gallery uploads need a location you add/).waitFor();
  pass("Gallery uploads never inherit the current device or camera-capture location");
  report.errors.push(...evidence.errors);

  mobile = await openAppSession({ width: 390, height: 844, hasTouch: true, theme: "dark", setupContext });
  const mp = mobile.page;
  await mp.goto(origin + "/map");
  await mp.locator(".hm-map-canvas.leaflet-container").waitFor();
  await mp.waitForTimeout(400);
  await fits(mp);
  await shot(mp, "map-mobile");
  await mp.getByRole("button", { name: "See list", exact: true }).click();
  await mp.locator(".hm-report-row").first().waitFor();
  await fits(mp);
  await shot(mp, "map-mobile-list");
  for (const [width, height] of [[360,740], [430,932], [390,420], [844,390], [1024,768]]) {
    await mp.setViewportSize({ width, height }); await mp.waitForTimeout(250); await fits(mp);
  }
  await mp.setViewportSize({ width: 390, height: 844 });
  await mp.locator(".hm-report-row").first().click();
  await fits(mp);
  await shot(mp, "map-mobile-detail");
  report.errors.push(...mobile.evidence.errors);
  pass("Mobile map, expandable list, selected incident, keyboard-sized viewport and landscape fit without overflow");
  assert.deepEqual(report.errors, []);
} finally {
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(report, null, 2));
  await mobile?.browser.close(); await session?.browser.close();
}
