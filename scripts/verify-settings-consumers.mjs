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
async function read(path) {
  const r = await fetch(`${base}/${path}`, { headers });
  if (r.status === 404) return null;
  assert(r.ok);
  return r.json();
}
function field(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "string") return { stringValue: v };
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, field(x)]),
      ),
    },
  };
}
async function patch(path, data) {
  const mask = new URLSearchParams();
  Object.keys(data).forEach((k) => mask.append("updateMask.fieldPaths", k));
  const r = await fetch(`${base}/${path}?${mask}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      fields: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, field(v)]),
      ),
    }),
  });
  assert(r.ok);
}
async function eventually(fn) {
  let err;
  for (let i = 0; i < 40; i++) {
    try {
      return await fn();
    } catch (e) {
      err = e;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw err;
}
const results = [];
const { browser, context, page, evidence } = await openAppSession({
  preservePreferences: true,
  setupContext: async (ctx) => {
    await ctx.grantPermissions(["notifications"], { origin });
    // Only FCM transport is replaced. Native permission and owner-rule-protected Firestore writes stay real.
    await ctx.route("**/src/services/pushNotifications.ts*", async (route) => {
      const response = await route.fetch();
      const body = (await response.text())
        .split("//# sourceMappingURL=")[0]
        .replace(
          /await navigator\.serviceWorker\.register\([\s\S]*?\);/,
          "await Promise.resolve({});",
        )
        .replace(
          /await getToken\(messaging,\s*\{[\s\S]*?\}\)/g,
          '"synthetic-settings-fcm-token"',
        )
        .replace(
          /await deleteToken\(messaging\)/,
          "await Promise.resolve(true)",
        );
      await route.fulfill({ response, body });
    });
  },
});
page.setDefaultTimeout(12000);
async function go(path) {
  await page.goto(origin + path, { waitUntil: "domcontentloaded" });
}
async function shot(name) {
  const s = await context.newCDPSession(page);
  const r = await s.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
  });
  await fs.writeFile(`${output}/${name}.png`, Buffer.from(r.data, "base64"));
  await s.detach();
}
async function check(name, fn) {
  console.log("CHECK", name);
  try {
    await fn();
    results.push({ name, status: "passed" });
    console.log("PASS", name);
  } catch (e) {
    results.push({ name, status: "failed", error: e.message });
    await shot("consumer-failure").catch(() => {});
    throw e;
  }
}
async function privacyLocation(enabled) {
  await go("/settings/privacy");
  const sw = page.getByRole("switch", {
    name: "Use saved location",
    exact: true,
  });
  await sw.waitFor();
  if ((await sw.getAttribute("aria-checked")) !== String(enabled))
    await sw.click();
  await eventually(async () =>
    assert.equal(
      (await read(`users/${uid}`)).fields.privacy.mapValue.fields
        .locationSharing?.booleanValue ?? false,
      enabled,
    ),
  );
}
async function compose() {
  await go("/create");
  await page.getByRole("button", { name: /Write a post/ }).click();
  await page.getByLabel("Post text", { exact: true }).waitFor();
}
async function latestOwnPost(caption) {
  const posts = await read("posts");
  return posts.documents.find(
    (p) =>
      p.fields.uid.stringValue === uid &&
      p.fields.caption.stringValue === caption,
  );
}
try {
  await check(
    "Saved location controls the composer default; clearing a place removes stored coordinates",
    async () => {
      await privacyLocation(false);
      await compose();
      assert.equal(await page.getByLabel(/Add a place/).inputValue(), "");
      const first = `Settings audit no location ${Date.now()}`;
      await page.getByLabel("Post text", { exact: true }).fill(first);
      await page
        .getByRole("button", { name: "Share post", exact: true })
        .click();
      await page.waitForURL(origin + "/");
      let post = await latestOwnPost(first);
      assert(post);
      assert(post.fields.locationSnapshot.nullValue === null);
      await privacyLocation(true);
      await compose();
      assert.match(await page.getByLabel(/Add a place/).inputValue(), /Mumbai/);
      await page.getByLabel(/Add a place/).fill("");
      const second = `Settings audit cleared location ${Date.now()}`;
      await page.getByLabel("Post text", { exact: true }).fill(second);
      await page
        .getByRole("button", { name: "Share post", exact: true })
        .click();
      await page.waitForURL(origin + "/");
      post = await latestOwnPost(second);
      assert(post);
      assert(post.fields.locationSnapshot.nullValue === null);
      await privacyLocation(false);
    },
  );
  await check(
    "Sensitive-media Show, Blur/reveal and Hide affect the real post page",
    async () => {
      await patch("posts/local-cleanup", { sensitive: true });
      for (const pref of ["Blur", "Hide", "Show"]) {
        await go("/settings/content");
        const b = page
          .getByRole("group", { name: "Sensitive media", exact: true })
          .getByRole("button", { name: pref, exact: true });
        await b.click();
        await eventually(async () =>
          assert.equal(await b.isDisabled({ timeout: 500 }), false),
        );
        await go("/post/local-cleanup");
        if (pref === "Blur") {
          await page
            .getByRole("button", {
              name: "Reveal sensitive content",
              exact: true,
            })
            .waitFor();
          await page
            .getByRole("button", {
              name: "Reveal sensitive content",
              exact: true,
            })
            .click();
          await page
            .getByRole("button", {
              name: "Open media full screen",
              exact: true,
            })
            .waitFor();
        } else if (pref === "Hide") {
          await page
            .getByRole("img", {
              name: "Sensitive content hidden by your content settings",
              exact: true,
            })
            .waitFor();
          assert.equal(
            await page
              .getByRole("button", {
                name: "Open media full screen",
                exact: true,
              })
              .count(),
            0,
          );
          assert(
            (
              await Promise.all(
                (
                  await page.getByText(/A little care goes a long way/).all()
                ).map((p) => p.isVisible()),
              )
            ).some(Boolean),
          );
          await shot("sensitive-media-hidden");
        } else
          await page
            .getByRole("button", {
              name: "Open media full screen",
              exact: true,
            })
            .waitFor();
      }
      await patch("posts/local-cleanup", { sensitive: false });
    },
  );
  await check(
    "Push: native granted/denied states plus real registration persistence and deletion (FCM transport stub)",
    async () => {
      await go("/settings/notifications");
      const enable = page.getByRole("button", {
        name: "Enable push notifications",
        exact: true,
      });
      await enable.waitFor();
      await eventually(async () =>
        assert.equal(await enable.isDisabled({ timeout: 500 }), false),
      );
      await enable.click();
      await page
        .getByRole("button", {
          name: "Disable push notifications",
          exact: true,
        })
        .waitFor();
      assert(
        await read(`users/${uid}/pushTokens/synthetic-settings-fcm-token`),
      );
      await page.reload();
      await page
        .getByRole("button", {
          name: "Disable push notifications",
          exact: true,
        })
        .waitFor();
      await page
        .getByRole("button", {
          name: "Disable push notifications",
          exact: true,
        })
        .click();
      await eventually(async () =>
        assert.equal(
          await read(`users/${uid}/pushTokens/synthetic-settings-fcm-token`),
          null,
        ),
      );
      await context.clearPermissions();
      await page.reload();
      assert.equal(
        await page.evaluate(() => Notification.permission),
        "default",
      );
      await page
        .getByRole("button", { name: "Enable push notifications", exact: true })
        .click();
      await page.getByText(/Blocked by your browser/).waitFor();
      assert(
        await page
          .getByRole("button", {
            name: "Enable push notifications",
            exact: true,
          })
          .isDisabled(),
      );
      await page.getByText(/Blocked by your browser/).scrollIntoViewIfNeeded();
      await shot("push-browser-blocked");
    },
  );
  await check(
    "Native verification action changes email only after approval, and can be restored",
    async () => {
      await go("/settings/account");
      async function requestEmail(newEmail) {
        await page
          .getByRole("button", { name: "Change email", exact: true })
          .click();
        await page
          .getByLabel("New email address", { exact: true })
          .fill(newEmail);
        await page
          .getByLabel("Current password", { exact: true })
          .fill("Local-Design-Only-2026!");
        await page
          .getByRole("button", { name: "Send verification email", exact: true })
          .click();
        await page
          .getByRole("status")
          .filter({ hasText: `Verification sent to ${newEmail}` })
          .waitFor();
        const outbox = await (
          await fetch(
            `http://127.0.0.1:9099/emulator/v1/projects/${project}/oobCodes`,
          )
        ).json();
        const code = outbox.oobCodes
          .filter(
            (c) =>
              c.requestType === "VERIFY_AND_CHANGE_EMAIL" &&
              c.newEmail === newEmail,
          )
          .at(-1)?.oobCode;
        assert(code, "Missing emulator verification action");
        await page.evaluate(async (code) => {
          const { auth } = await import("/src/firebase/firebase.ts");
          const url = performance
            .getEntriesByType("resource")
            .map((r) => r.name)
            .find((n) => n.includes("/firebase_auth.js?"));
          const sdk = await import(url);
          await sdk.applyActionCode(auth, code);
          await sdk.reload(auth.currentUser);
          await auth.currentUser.getIdToken(true);
          window.dispatchEvent(new Event("focus"));
        }, code);
        await page.getByText(newEmail, { exact: true }).waitFor();
      }
      await requestEmail("settings-verified@example.invalid");
      await requestEmail("design-test@example.invalid");
    },
  );
  await check(
    "Actual notification creation respects master and all six recipient switches",
    async () => {
      const email = "settings-actor@example.invalid",
        password = "Actor-Local-Only-2026!";
      let account;
      for (const action of ["signUp", "signInWithPassword"]) {
        const r = await fetch(
          `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, returnSecureToken: true }),
          },
        );
        account = await r.json();
        if (account.localId) break;
      }
      assert(account.localId);
      const actor = {
        uid: account.localId,
        username: "settingsactor",
        displayName: "Local settings actor",
        photoURL: "",
      };
      await saveDoc(`users/${actor.uid}`, {
        ...actor,
        profileCompleted: true,
        privacy: { account: "public" },
      });
      await page.evaluate(
        async ({ email, password }) => {
          const { login } = await import("/src/services/auth.ts");
          await login(email, password);
        },
        { email, password },
      );
      await go("/");
      await page.locator(".app-shell").waitFor();
      const marker = `settings-prefs-${Date.now()}`;
      async function emit(type, suffix) {
        await page.evaluate(
          async (input) => {
            const { createNotification } = await import(
              "/src/services/notifications.ts"
            );
            await createNotification(input);
          },
          {
            recipientId: uid,
            actor,
            type,
            text: `${marker}-${suffix}`,
            link: "/activity",
          },
        );
      }
      async function count() {
        const d = await read("notifications");
        return (d.documents || []).filter((n) =>
          n.fields.text?.stringValue.startsWith(marker),
        ).length;
      }
      let expected = 0;
      await patch(`users/${uid}`, {
        notificationPreferences: { enabled: false },
      });
      await emit("comment", "master-off");
      assert.equal(await count(), expected);
      for (const [type, key] of [
        ["like", "likes"],
        ["comment", "comments"],
        ["rehive", "reHives"],
        ["mention", "mentions"],
        ["follow", "follows"],
        ["message", "messages"],
      ]) {
        await patch(`users/${uid}`, {
          notificationPreferences: { enabled: true, [key]: false },
        });
        await emit(type, `${key}-off`);
        assert.equal(await count(), expected);
        await patch(`users/${uid}`, {
          notificationPreferences: { enabled: true, [key]: true },
        });
        await emit(type, `${key}-on`);
        assert.equal(await count(), ++expected);
      }
    },
  );
} finally {
  await fs.writeFile(
    `${output}/consumer-results.json`,
    JSON.stringify(
      {
        results,
        evidence,
        scope:
          "Auth/Firestore emulators with repository rules. FCM token acquisition/revocation transport stubbed; actual delivery not claimed.",
      },
      null,
      2,
    ),
  );
  await browser.close();
}
