// Local-only functional audit. Production Firebase/network access is blocked by app-session.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/settings-functional";
const { seedDesignData, openAppSession, saveDoc, project, origin, output } =
  await import("../tests/browser/app-session.mjs");
const uid = await seedDesignData();
const base = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
const headers = {
  Authorization: "Bearer owner",
  "Content-Type": "application/json",
};
await fs.mkdir(output, { recursive: true });
const results = [];
async function read(path) {
  const response = await fetch(`${base}/${path}`, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}
function value(v) {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(value) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, value(x)]),
      ),
    },
  };
}
async function patch(path, data) {
  const mask = new URLSearchParams();
  Object.keys(data).forEach((k) => mask.append("updateMask.fieldPaths", k));
  const response = await fetch(`${base}/${path}?${mask}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      fields: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, value(v)]),
      ),
    }),
  });
  assert(response.ok);
}
async function remove(path) {
  const response = await fetch(`${base}/${path}`, {
    method: "DELETE",
    headers,
  });
  assert(response.ok || response.status === 404);
}
async function eventually(fn) {
  let error;
  for (let n = 0; n < 50; n++) {
    try {
      return await fn();
    } catch (e) {
      error = e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw error;
}
const { browser, context, page, evidence } = await openAppSession({
  preservePreferences: true,
});
page.setDefaultTimeout(12000);
async function shot(name) {
  const cdp = await context.newCDPSession(page);
  const cap = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
  });
  await fs.writeFile(`${output}/${name}.png`, Buffer.from(cap.data, "base64"));
  await cdp.detach();
}
async function go(section = "") {
  const path = `/settings${section ? "/" + section : ""}`;
  if (
    new URL(page.url()).pathname.startsWith("/settings") &&
    (await page.locator(".hivez-settings").count())
  ) {
    const mobile = page.getByLabel("Settings category", { exact: true });
    if (page.viewportSize().width <= 680) await mobile.selectOption(path);
    else await page.locator(`.settings-sidebar-link[href="${path}"]`).click();
    await page.waitForURL(origin + path, { waitUntil: "domcontentloaded" });
  } else {
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  }
  await page.locator(".hivez-settings").waitFor();
  await page.getByLabel("Find a setting").waitFor();
}
async function check(name, fn) {
  if (
    process.env.HIVEZ_AUDIT_GROUP &&
    !new RegExp(process.env.HIVEZ_AUDIT_GROUP).test(name)
  )
    return;
  console.log("CHECK", name);
  try {
    await fn();
    results.push({ name, status: "passed" });
    console.log("PASS", name);
    await fs.writeFile(
      `${output}/progress.json`,
      JSON.stringify({ results, evidence }, null, 2),
    );
  } catch (e) {
    results.push({ name, status: "failed", error: e.message });
    await shot("failure").catch(() => {});
    throw e;
  }
}
async function choose(group, label) {
  const button = page
    .getByRole("group", { name: group, exact: true })
    .getByRole("button", { name: label, exact: true });
  await button.click();
  await eventually(async () =>
    assert.equal(await button.getAttribute("aria-pressed"), "true"),
  );
  await eventually(async () => assert.equal(await button.isDisabled(), false));
}
async function toggle(label, expected) {
  const control = page.getByRole("switch", { name: label, exact: true });
  if ((await control.getAttribute("aria-checked")) !== String(expected))
    await control.click();
  await eventually(async () =>
    assert.equal(await control.getAttribute("aria-checked"), String(expected)),
  );
  await eventually(async () => assert.equal(await control.isDisabled(), false));
}
async function privacyProbe() {
  return page.evaluate(
    async ({ uid }) => {
      const p = await import("/src/services/privacy.ts");
      const actor = "local-neighbour-one";
      return {
        message: await p.canMessageUser(actor, uid),
        mention: await p.canMentionUser(actor, uid),
        comment: await p.canCommentOnPost(actor, { uid }),
        search: (await p.searchUsers("alexlocal", actor)).some(
          (u) => u.uid === uid,
        ),
      };
    },
    { uid },
  );
}
const originalPassword = "Local-Design-Only-2026!";
async function changePassword(current, next) {
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await page.getByLabel("Current password", { exact: true }).fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password", { exact: true }).fill(next);
  await page
    .getByRole("button", { name: "Update password", exact: true })
    .click();
  await page
    .getByText("Password updated successfully.", { exact: true })
    .waitFor();
}
try {
  await check(
    "Compact overview, directory search and real navigation",
    async () => {
      await go();
      assert.equal(await page.locator(".settings-welcome").count(), 0);
      assert.equal(
        await page.getByText("Make yourself right at home.").count(),
        0,
      );
      assert(
        await page
          .getByRole("heading", { name: "Settings", exact: true })
          .isVisible(),
      );
      await shot("overview-desktop");
      const search = page.getByLabel("Find a setting");
      await page.keyboard.press("Control+k");
      assert.equal(
        await search.evaluate((el) => el === document.activeElement),
        true,
      );
      await search.fill("backup");
      assert(await page.getByRole("link", { name: /Data/ }).last().isVisible());
      await search.fill("zzzz-unmatched");
      await page.getByText(/No settings/).waitFor();
      await page
        .getByRole("button", { name: "Clear search", exact: true })
        .first()
        .click();
      await search.fill("privacy");
      await search.press("Escape");
      assert.equal(await search.inputValue(), "");
      await page.getByRole("button", { name: /Account Personal info/ }).click();
      await page.waitForURL("**/settings/account");
      await page.getByRole("button", { name: /Personal information/ }).click();
      await page.waitForURL("**/profile/edit");
      await go("account");
      await page.getByRole("button", { name: /Username @/ }).click();
      await page.waitForURL("**/profile/edit");
      await go("account");
      assert.equal(await page.getByText(/Coming soon/i).count(), 0);
    },
  );
  await check(
    "Privacy choices persist and gate actual message, mention, comment and search services",
    async () => {
      await remove(`follows/local-neighbour-one_${uid}`);
      await remove(`follows/${uid}_local-neighbour-one`);
      await remove(`users/${uid}/following/local-neighbour-one`);
      await go("privacy");
      await choose("Account privacy", "Private");
      await eventually(async () =>
        assert.equal(
          (await read(`users/${uid}`)).fields.isPrivate.booleanValue,
          true,
        ),
      );
      await choose("Account privacy", "Public");
      await eventually(async () =>
        assert.equal(
          (await read(`users/${uid}`)).fields.privateAccount.booleanValue,
          false,
        ),
      );
      for (const label of [
        "Nobody",
        "Everyone",
        "Followers",
        "Following",
        "Mutuals",
      ]) {
        await choose("Messages", label);
        assert.equal((await privacyProbe()).message, label === "Everyone");
      }
      await saveDoc(`follows/local-neighbour-one_${uid}`, {
        followerId: "local-neighbour-one",
        followingId: uid,
        createdAt: new Date(),
      });
      await choose("Messages", "Followers");
      assert.equal((await privacyProbe()).message, true);
      await choose("Messages", "Following");
      assert.equal((await privacyProbe()).message, false);
      await saveDoc(`follows/${uid}_local-neighbour-one`, {
        followerId: uid,
        followingId: "local-neighbour-one",
        createdAt: new Date(),
      });
      await choose("Messages", "Mutuals");
      assert.equal((await privacyProbe()).message, true);
      for (const name of ["Mentions", "Comments"]) {
        const key = name === "Mentions" ? "mention" : "comment";
        for (const label of ["Nobody", "Followers", "Everyone"]) {
          await choose(name, label);
          assert.equal((await privacyProbe())[key], label !== "Nobody");
        }
      }
      await toggle("Discoverability", false);
      assert.equal((await privacyProbe()).search, false);
      await toggle("Discoverability", true);
      assert.equal((await privacyProbe()).search, true);
      await toggle("Use saved location", true);
      await page.reload();
      await page
        .getByRole("switch", { name: "Use saved location", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("switch", { name: "Use saved location", exact: true })
          .getAttribute("aria-checked"),
        "true",
      );
      await toggle("Use saved location", false);
      await choose("Messages", "Everyone");
      await shot("privacy-desktop");
    },
  );
  await check(
    "Notification master and all six individual preferences persist independently",
    async () => {
      await go("notifications");
      await toggle("Likes", false);
      await toggle("In-app notifications", false);
      assert(
        await page
          .getByRole("switch", { name: "Comments", exact: true })
          .isDisabled(),
      );
      await page.reload();
      await page
        .getByRole("switch", { name: "In-app notifications", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("switch", { name: "In-app notifications", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      await toggle("In-app notifications", true);
      assert.equal(
        await page
          .getByRole("switch", { name: "Likes", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      for (const [label, key] of [
        ["Likes", "likes"],
        ["Comments", "comments"],
        ["ReHives", "reHives"],
        ["Mentions", "mentions"],
        ["Follow requests", "follows"],
        ["Messages", "messages"],
      ]) {
        await toggle(label, false);
        await eventually(async () =>
          assert.equal(
            (await read(`users/${uid}`)).fields.notificationPreferences.mapValue
              .fields[key].booleanValue,
            false,
          ),
        );
        await toggle(label, true);
      }
      await shot("notifications-desktop");
    },
  );
  await check(
    "Content chips persist and change actual feed-ranking affinity",
    async () => {
      await go("content");
      for (const label of ["Environment", "Volunteering"]) {
        const chip = page
          .locator(".settings-choice-chip")
          .filter({ hasText: new RegExp(`^${label}$`) });
        await chip.click();
        await page.waitForTimeout(400);
        if (!(await chip.count())) {
          console.log(
            "CONTENT DIAGNOSTIC",
            page.url(),
            evidence.errors,
            await page.locator("body").innerText(),
          );
          throw new Error("Content chip disappeared after saving");
        }
        await eventually(async () =>
          assert.equal(await chip.isDisabled({ timeout: 500 }), false),
        );
        assert.equal(await chip.getAttribute("aria-pressed"), "true");
      }
      await page.reload();
      await page
        .locator(".settings-choice-chip")
        .filter({ hasText: /^Environment$/ })
        .waitFor();
      assert.equal(
        await page
          .locator(".settings-choice-chip")
          .filter({ hasText: /^Environment$/ })
          .getAttribute("aria-pressed"),
        "true",
      );
      const prefs = (await read(`users/${uid}`)).fields.preferences.mapValue
        .fields;
      const preferences = {
        topics: prefs.topics.arrayValue.values.map((v) => v.stringValue),
        interests: prefs.interests.arrayValue.values.map((v) => v.stringValue),
      };
      const scores = await Promise.race([
        page.evaluate(
          async ({ uid, preferences }) => {
            const ranking = await import("/src/services/feedRanking.ts");
            const { bundle, recent } = await ranking.loadFeedBundle({
              uid,
              preferences,
            });
            const post = recent.find((p) => p.id === "local-cleanup");
            const picked = ranking.rankPostWithBundle(post, bundle);
            const plain = ranking.rankPostWithBundle(post, {
              ...bundle,
              preferences: { topics: [], interests: [] },
            });
            return { picked: picked.ranking.score, plain: plain.ranking.score };
          },
          { uid, preferences },
        ),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("Ranking consumer exceeded 30s")),
            30000,
          ),
        ),
      ]);
      assert(scores.picked > scores.plain, JSON.stringify(scores));
    },
  );
  await check(
    "Accessibility controls affect the document and survive reload",
    async () => {
      await go("accessibility");
      await toggle("Reduce motion", false);
      await toggle("High contrast", true);
      await choose("Text size", "Large");
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).fontSize,
        ),
        "18px",
      );
      await page.reload();
      await page
        .getByRole("switch", { name: "High contrast", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("switch", { name: "High contrast", exact: true })
          .getAttribute("aria-checked"),
        "true",
      );
      assert.equal(
        await page
          .getByRole("switch", { name: "Reduce motion", exact: true })
          .getAttribute("aria-checked"),
        "false",
      );
      for (const [label, size] of [
        ["Small", "14px"],
        ["Default", "16px"],
      ]) {
        await choose("Text size", label);
        assert.equal(
          await page.evaluate(
            () => getComputedStyle(document.documentElement).fontSize,
          ),
          size,
        );
      }
      await toggle("Reduce motion", true);
      await toggle("High contrast", false);
    },
  );
  await check(
    "Language offers supported English only and resets a legacy unsupported preference",
    async () => {
      const current =
        (await read(`users/${uid}`)).fields.preferences?.mapValue?.fields || {};
      const currentPrefs = Object.fromEntries(
        Object.entries(current).map(([k, v]) => [
          k,
          v.arrayValue
            ? (v.arrayValue.values || []).map((x) => x.stringValue)
            : v.stringValue,
        ]),
      );
      await patch(`users/${uid}`, {
        preferences: { ...currentPrefs, language: "hi-IN" },
      });
      await go("language");
      assert.equal(await page.getByText(/Hindi|Tamil|Coming soon/).count(), 0);
      await page.getByRole("button", { name: "Select", exact: true }).click();
      await eventually(async () =>
        assert.equal(
          (await read(`users/${uid}`)).fields.preferences.mapValue.fields
            .language.stringValue,
          "en-US",
        ),
      );
    },
  );
  await check(
    "Credentials: validation, real password change/restore, pending email verification",
    async () => {
      await go("account");
      await page
        .getByRole("button", { name: "Change password", exact: true })
        .click();
      await page
        .getByLabel("Current password", { exact: true })
        .fill(originalPassword);
      await page.getByLabel("New password", { exact: true }).fill("short");
      await page
        .getByLabel("Confirm new password", { exact: true })
        .fill("short");
      await page
        .getByRole("button", { name: "Update password", exact: true })
        .click();
      await page
        .getByText("New password must be at least 6 characters.", {
          exact: true,
        })
        .waitFor();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await changePassword(originalPassword, "Changed-Local-Only-2026!");
      await changePassword("Changed-Local-Only-2026!", originalPassword);
      await page
        .getByRole("button", { name: "Change email", exact: true })
        .click();
      await page
        .getByLabel("New email address", { exact: true })
        .fill("design-test-updated@example.invalid");
      await page
        .getByLabel("Current password", { exact: true })
        .fill(originalPassword);
      await page
        .getByRole("button", { name: "Send verification email", exact: true })
        .click();
      await page
        .getByRole("status")
        .filter({
          hasText: "Verification sent to design-test-updated@example.invalid",
        })
        .waitFor();
      assert(
        await page
          .getByText("design-test@example.invalid", { exact: true })
          .isVisible(),
      );
      const outbox = await (
        await fetch(
          `http://127.0.0.1:9099/emulator/v1/projects/${project}/oobCodes`,
        )
      ).json();
      assert(
        outbox.oobCodes.some(
          (c) => c.requestType === "VERIFY_AND_CHANGE_EMAIL",
        ),
      );
      await shot("email-verification");
      // Initiation is verified without changing the synthetic account email (the user's inbox step).
    },
  );
  await check(
    "Security shows a real recorded sign-in and working credential destination",
    async () => {
      await go("security");
      await page.getByText("This browser", { exact: true }).waitFor();
      await page
        .getByText("Email and password", { exact: true })
        .first()
        .waitFor();
      assert.equal(
        await page
          .getByRole("link", { name: /Manage your password/ })
          .getAttribute("href"),
        "/settings/account",
      );
      const history = await read(`users/${uid}/sessions`);
      assert(history.documents?.length > 0);
      await shot("security-desktop");
    },
  );
  await check(
    "Data export downloads a versioned backup; cache confirmation preserves user content",
    async () => {
      await page.evaluate(() => {
        localStorage.setItem("hivez.last-map-center", "test-cache");
        localStorage.setItem("hivez.audit-keep", "test-personal-data");
      });
      await go("data");
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export", exact: true }).click();
      const file = await download;
      const path = await file.path();
      const backup = JSON.parse(await fs.readFile(path, "utf8"));
      assert.equal(backup.format, "hivez-backup");
      assert.equal(backup.ownerUid, uid);
      await page
        .getByLabel("Choose Hivez backup", { exact: true })
        .setInputFiles({
          name: "invalid.json",
          mimeType: "application/json",
          buffer: Buffer.from("{invalid"),
        });
      await page
        .getByRole("alert")
        .filter({ hasText: /JSON|read|valid/i })
        .waitFor();
      await page
        .getByRole("button", { name: "Clear cache", exact: true })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      assert.equal(
        await page.evaluate(() =>
          localStorage.getItem("hivez.last-map-center"),
        ),
        "test-cache",
      );
      await page
        .getByRole("button", { name: "Clear cache", exact: true })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Clear cache", exact: true })
        .click();
      await eventually(async () =>
        assert.equal(
          await page.evaluate(() =>
            localStorage.getItem("hivez.last-map-center"),
          ),
          null,
        ),
      );
      assert.equal(
        await page.evaluate(() => localStorage.getItem("hivez.audit-keep")),
        "test-personal-data",
      );
      await shot("data-desktop");
    },
  );
  await check(
    "All non-Appearance sections fit 320, 390, 768 and 1440px viewports",
    async () => {
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const section of [
          "",
          "account",
          "privacy",
          "security",
          "notifications",
          "content",
          "accessibility",
          "language",
          "data",
          "delete",
        ]) {
          await go(section);
          const dimensions = await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            width: innerWidth,
          }));
          assert(
            dimensions.scroll <= dimensions.width + 1,
            `${width}px ${section}: ${JSON.stringify(dimensions)}`,
          );
        }
        if (width === 390) {
          await go();
          await shot("overview-mobile");
          await go("privacy");
          await shot("privacy-mobile");
        }
      }
    },
  );
  await check(
    "Saved/activity aliases navigate, and sign-out has cancel + real logout",
    async () => {
      await page.goto(origin + "/settings/saved");
      await page.waitForURL("**/saved");
      await page.goto(origin + "/settings/activity");
      await page.waitForURL("**/activity");
      await go("delete");
      assert.equal(
        await page.getByRole("button", { name: /deactivate|delete/i }).count(),
        0,
      );
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      assert(await page.locator(".hivez-settings").isVisible());
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Sign out", exact: true })
        .click();
      await page.waitForURL("**/login");
      assert(await read(`users/${uid}`));
    },
  );
} finally {
  await fs.writeFile(
    `${output}/results.json`,
    JSON.stringify(
      {
        results,
        evidence,
        scope:
          "Local emulators; Appearance excluded; native FCM delivery not tested",
      },
      null,
      2,
    ),
  );
  await browser.close();
}
