import fs from "node:fs/promises";
import assert from "node:assert/strict";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/account-backup";
const { seedDesignData, openAppSession, saveDoc, project, origin, output } =
  await import("../tests/browser/app-session.mjs");
const uid = await seedDesignData();
const base = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
async function remove(path) {
  const response = await fetch(`${base}/${path}`, {
    method: "DELETE",
    headers: { Authorization: "Bearer owner" },
  });
  assert(response.ok);
}
async function read(path) {
  const response = await fetch(`${base}/${path}`, {
    headers: { Authorization: "Bearer owner" },
  });
  return response.status === 404 ? null : response.json();
}
async function patch(path, fields) {
  const params = new URLSearchParams();
  for (const key of Object.keys(fields))
    params.append("updateMask.fieldPaths", key);
  const response = await fetch(`${base}/${path}?${params}`, {
    method: "PATCH",
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [
          key,
          typeof value === "boolean"
            ? { booleanValue: value }
            : { stringValue: value },
        ]),
      ),
    }),
  });
  assert(response.ok);
}
const date = new Date("2026-02-03T09:45:06.123Z");
const common = {
  uid,
  username: "alexlocal",
  displayName: "Alex Morgan",
  photoURL: "/avatars/1958311d-8559-4a64-9203-dc3fb355a8d6.jpg",
  verified: false,
  category: "waste",
  visibility: "public",
  sensitive: false,
  likes: 0,
  comments: 0,
  shares: 0,
  reHives: 0,
  saves: 0,
  createdAt: date,
};
await saveDoc("posts/backup-photo", {
  ...common,
  caption: "Backup photo test",
  mediaType: "image",
  mediaUrl: "/auth/people-together.jpg",
  mediaUrls: ["/auth/people-together.jpg"],
  mediaItems: [
    { url: "/auth/people-together.jpg", type: "image", muted: false },
  ],
});
await saveDoc("posts/backup-text", {
  ...common,
  caption: "Backup text test",
  mediaType: "text",
  mediaUrl: "",
});
await saveDoc("posts/backup-report", {
  ...common,
  caption: "Backup report test",
  mediaType: "image",
  mediaUrl: "/auth/shared-street.jpg",
  postType: "photo_report",
  issueCategory: "garbage",
  verificationStatus: "verified",
  aiVerification: { finalDecision: "VERIFIED" },
});
for (const [id, parentId, depth] of [
  ["backup-parent", null, 0],
  ["backup-reply", "backup-parent", 1],
])
  await saveDoc(`posts/local-cleanup/comments/${id}`, {
    uid,
    username: "alexlocal",
    displayName: "Alex Morgan",
    photoURL: "",
    text: id,
    parentId,
    depth,
    likes: 0,
    createdAt: date,
  });
await saveDoc("posts/backup-photo/comments/backup-own-reply", {
  uid,
  username: "alexlocal",
  displayName: "Alex Morgan",
  photoURL: "",
  text: "A reply on my photo",
  parentId: null,
  depth: 0,
  createdAt: date,
});
await saveDoc("posts/local-cleanup/comments/backup-not-owned", {
  uid: "local-neighbour-one",
  text: "Another person's comment",
  createdAt: date,
});
await saveDoc(`savedPosts/${uid}_local-cleanup`, {
  userId: uid,
  postId: "local-cleanup",
  postAuthorId: "local-neighbour-one",
  createdAt: date,
});
await saveDoc(`reHives/${uid}_local-street`, {
  userId: uid,
  postId: "local-street",
  postAuthorId: "local-neighbour-two",
  createdAt: date,
});
await saveDoc("chats/local-chat/messages/backup-sent", {
  senderId: uid,
  text: "My original sent message",
  messageType: "TEXT",
  readBy: [uid],
  createdAt: date,
});
await saveDoc(`follows/${uid}_local-neighbour-one`, {
  followerId: uid,
  followingId: "local-neighbour-one",
  createdAt: date,
});
const { browser, page, evidence } = await openAppSession({
  width: 1440,
  height: 1000,
  reducedMotion: true,
});
const results = [];
let backup;
let downloadPath;
async function check(name, fn) {
  console.log("CHECK", name);
  await fn();
  results.push({ name, status: "passed" });
  console.log("PASS", name);
}
async function data() {
  await page.goto(origin + "/settings/data");
  await page
    .getByRole("button", { name: "Choose backup", exact: true })
    .waitFor();
}
async function choose(value) {
  await page.getByLabel("Choose Hivez backup", { exact: true }).setInputFiles({
    name: "hivez-test-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      typeof value === "string" ? value : JSON.stringify(value),
    ),
  });
}
async function preview(value = backup) {
  await choose(value);
  await page
    .getByRole("heading", { name: "Your backup, unpacked.", exact: true })
    .waitFor();
}
async function restore() {
  await page
    .getByRole("button", { name: "Restore selected data", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "You're back in your hive.", exact: true })
    .waitFor({ timeout: 60000 });
}
async function shot(name) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const capture = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    await fs.writeFile(
      `${output}/${name}.png`,
      Buffer.from(capture.data, "base64"),
    );
  } finally {
    await cdp.detach();
  }
}
try {
  await data();
  await page.evaluate((uid) => {
    localStorage.setItem("hivez-appearance-theme", "minecraft");
    localStorage.setItem(
      "hivez-theme-effects",
      JSON.stringify({
        taps: false,
        arrivals: true,
        loaders: false,
        illustrations: true,
        accents: true,
        transitions: false,
      }),
    );
    localStorage.setItem(
      `hivez-local-chats:${uid}`,
      JSON.stringify([
        {
          id: [uid, "local-neighbour-one"].sort().join("_"),
          participants: [uid, "local-neighbour-one"],
          participantProfiles: {},
          lastMessage: "Local backup test",
          lastMessageAt: 1700000000000,
        },
      ]),
    );
    localStorage.setItem(
      `hivez-local-messages:${uid}`,
      JSON.stringify({
        [[uid, "local-neighbour-one"].sort().join("_")]: [
          {
            id: "local-backup-message",
            text: "Saved local message",
            senderId: uid,
            createdAt: 1700000000000,
          },
        ],
      }),
    );
  }, uid);
  await page.reload();
  await page.getByRole("button", { name: "Export", exact: true }).waitFor();
  await check(
    "Actual export downloads a validated backup including nested replies, media, conversations and device choices",
    async () => {
      const pending = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export", exact: true }).click();
      const download = await pending;
      downloadPath = `${output}/exported-backup.json`;
      await download.saveAs(downloadPath);
      backup = JSON.parse(await fs.readFile(downloadPath, "utf8"));
      assert.equal(backup.format, "hivez-backup");
      assert.equal(backup.ownerUid, uid);
      assert(
        backup.content.posts.some(
          (item) =>
            item.id === "backup-photo" &&
            item.data.mediaUrl === "/auth/people-together.jpg",
        ),
      );
      assert(
        backup.content.comments.some(
          (item) =>
            item.postId === "local-cleanup" && item.id === "backup-reply",
        ),
      );
      assert(
        !backup.content.comments.some((item) => item.id === "backup-not-owned"),
      );
      assert(
        backup.content.conversations.some((chat) =>
          chat.messages.some((message) => message.id === "backup-sent"),
        ),
      );
      assert.equal(
        backup.content.device["hivez-appearance-theme"],
        "minecraft",
      );
      assert(
        !JSON.stringify(backup.content.device).includes("firebase:authUser"),
      );
      await shot("export-complete");
    },
  );
  await check(
    "Invalid, changed and foreign-account files are rejected before any cloud writes",
    async () => {
      await choose("{broken");
      await page
        .getByRole("alert")
        .filter({ hasText: "not valid JSON" })
        .waitFor();
      let tampered = structuredClone(backup);
      tampered.content.posts[0].data.caption = "tampered";
      await choose(tampered);
      await page
        .getByRole("alert")
        .filter({ hasText: "changed or is damaged" })
        .waitFor();
      tampered = structuredClone(backup);
      tampered.ownerUid = "some-other-account";
      await choose(tampered);
      await page
        .getByRole("alert")
        .filter({ hasText: "another account" })
        .waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Restore selected data", exact: true })
          .count(),
        0,
      );
      await preview();
      await shot("restore-preview");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      assert.equal(
        await page
          .getByRole("button", { name: "Restore selected data", exact: true })
          .count(),
        0,
      );
    },
  );
  await check(
    "Round-trip restores missing posts, threaded comments, references, sent messages and local data without changing existing content",
    async () => {
      for (const path of [
        "posts/backup-photo",
        "posts/backup-text",
        "posts/backup-report",
        "posts/local-cleanup/comments/backup-parent",
        "posts/local-cleanup/comments/backup-reply",
        "posts/backup-photo/comments/backup-own-reply",
        `savedPosts/${uid}_local-cleanup`,
        `reHives/${uid}_local-street`,
        "chats/local-chat/messages/backup-sent",
      ])
        await remove(path);
      await patch("posts/local-help", { caption: "Keep my newer post text" });
      await patch(`users/${uid}`, {
        bio: "Changed since backup",
        username: "currenthandle",
        isAdmin: false,
        verified: false,
      });
      await page.evaluate((uid) => {
        localStorage.setItem("hivez-appearance-theme", "espresso");
        localStorage.setItem(
          `hivez-local-messages:${uid}`,
          JSON.stringify({
            [[uid, "local-neighbour-one"].sort().join("_")]: [
              {
                id: "new-local-message",
                text: "New message to keep",
                senderId: uid,
                createdAt: 1800000000000,
              },
            ],
          }),
        );
      }, uid);
      await data();
      await preview();
      await restore();
      await shot("restore-complete");
      assert.equal(
        (await read("posts/backup-photo")).fields.mediaUrl.stringValue,
        "/auth/people-together.jpg",
      );
      assert.equal(
        (await read("posts/backup-text")).fields.createdAt.timestampValue,
        date.toISOString(),
      );
      assert.equal(
        (await read("posts/local-cleanup/comments/backup-reply")).fields
          .parentId.stringValue,
        "backup-parent",
      );
      assert.equal(
        (await read("posts/local-cleanup/comments/backup-reply")).fields.depth
          .integerValue,
        "1",
      );
      assert.equal(
        (await read("posts/local-help")).fields.caption.stringValue,
        "Keep my newer post text",
      );
      assert(await read(`savedPosts/${uid}_local-cleanup`));
      assert(await read(`reHives/${uid}_local-street`));
      assert(await read("chats/local-chat/messages/backup-sent"));
      assert.equal(
        (await read("posts/backup-report")).fields.verificationStatus
          .stringValue,
        "pending",
      );
      assert.equal(
        (await read(`users/${uid}`)).fields.username.stringValue,
        "currenthandle",
      );
      assert.equal(
        (await read(`users/${uid}`)).fields.isAdmin.booleanValue,
        false,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.hivezTheme),
        "minecraft",
      );
      const local = await page.evaluate(
        (uid) =>
          JSON.parse(localStorage.getItem(`hivez-local-messages:${uid}`)),
        uid,
      );
      assert(
        Object.values(local)
          .flat()
          .some((item) => item.id === "new-local-message"),
      );
      assert(
        Object.values(local)
          .flat()
          .some((item) => item.id === "local-backup-message"),
      );
    },
  );
  await check(
    "Repeating the restore does not duplicate records, inflate save/ReHive counts or overwrite changed messages",
    async () => {
      await patch("chats/local-chat/messages/backup-sent", {
        text: "Keep my newer message",
      });
      const beforeSaved = (await read("posts/local-cleanup")).fields.saves
        .integerValue;
      const beforeRehive = (await read("posts/local-street")).fields.reHives
        .integerValue;
      await preview();
      await restore();
      assert.equal(
        (await read("chats/local-chat/messages/backup-sent")).fields.text
          .stringValue,
        "Keep my newer message",
      );
      assert.equal(
        (await read("posts/local-cleanup")).fields.saves.integerValue,
        beforeSaved,
      );
      assert.equal(
        (await read("posts/local-street")).fields.reHives.integerValue,
        beforeRehive,
      );
    },
  );
  await check(
    "Selective restore skips unselected data and reports inaccessible originals honestly",
    async () => {
      await patch(`users/${uid}`, { bio: "Keep this bio" });
      await remove("posts/backup-text");
      await preview();
      for (const label of [
        "Profile & account preferences",
        "Comments & replies",
        "Saved posts & ReHives",
        "Your sent messages",
        "Appearance & local chats",
      ])
        await page
          .getByRole("checkbox", {
            name: new RegExp(
              "^" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            ),
          })
          .uncheck();
      await restore();
      assert.equal(
        (await read(`users/${uid}`)).fields.bio.stringValue,
        "Keep this bio",
      );
      assert(await read("posts/backup-text"));
      const missing = structuredClone(backup);
      missing.content.savedPosts.push({
        id: `${uid}_missing-post`,
        data: {
          userId: uid,
          postId: "missing-post",
          postAuthorId: "local-neighbour-one",
        },
      });
      const resealed = await page.evaluate(async (input) => {
        const { sealBackup } = await import("/src/services/backupFormat.ts");
        return sealBackup(input.content, input.ownerUid, input.notes);
      }, missing);
      await preview(resealed);
      await page
        .getByRole("button", { name: "Restore selected data", exact: true })
        .click();
      await page
        .getByRole("heading", {
          name: "Restore finished with some items to review.",
          exact: true,
        })
        .waitFor({ timeout: 60000 });
      await page
        .getByText("Review items that weren't restored", { exact: true })
        .click();
      await shot("partial-restore-report");
    },
  );
  await check(
    "Mobile preview and actual restored photo/post views render without overflow",
    async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await preview();
      await shot("mobile-restore-preview");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const button = page.getByRole("button", { name: "Cancel", exact: true });
      await button.focus();
      await page.keyboard.press("Enter");
      await page.goto(origin + "/post/backup-photo");
      await page
        .locator(".hv-post-caption")
        .filter({ hasText: "Backup photo test" })
        .waitFor();
      await page
        .locator('img[src="/auth/people-together.jpg"]:visible')
        .first()
        .waitFor();
      await shot("restored-photo-mobile");
      assert(
        await page
          .locator('img[src="/auth/people-together.jpg"]:visible')
          .first()
          .evaluate((img) => img.complete && img.naturalWidth > 0),
      );
    },
  );
  assert.deepEqual(evidence.errors, []);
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
