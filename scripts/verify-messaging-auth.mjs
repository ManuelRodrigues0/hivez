import assert from "node:assert/strict";
import fs from "node:fs/promises";

process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs", import.meta.url).href;
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/messaging-auth";
const { seedDesignData, openAppSession, saveDoc, output, origin } = await import("../tests/browser/app-session.mjs");
await fs.mkdir(output, { recursive: true });
// This endpoint exists only on the local demo emulator; reset its synthetic fixtures.
const reset = await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-hivez-design/databases/(default)/documents", { method: "DELETE" });
assert(reset.ok, "Local emulator fixtures could not be reset");
const uid = await seedDesignData();
const chatId = [uid, "local-neighbour-one"].sort().join("_");
const profile = (id, name, username, photo) => ({ uid: id, displayName: name, username, photoURL: `/avatars/${photo}.jpg` });
const me = profile(uid, "Alex Morgan", "alexlocal", "1958311d-8559-4a64-9203-dc3fb355a8d6");
const sam = profile("local-neighbour-one", "Sam Rivera", "samrivera", "319cd5c2-5426-45ff-a2c8-700d41b25e97");
const jamie = profile("local-neighbour-two", "Jamie Chen", "jamiechen", "569bdb7b-c5d4-4db9-a086-3825c01a10a9");
await saveDoc(`chats/${chatId}`, { participants: [uid, sam.uid], participantProfiles: { [uid]: me, [sam.uid]: sam }, lastMessage: "Perfect. See you there!", lastMessageAt: new Date(), lastMessageSenderId: sam.uid, unreadCounts: { [uid]: 2 } });
await saveDoc("chats/local-chat", { participants: [uid, jamie.uid], participantProfiles: { [uid]: me, [jamie.uid]: jamie }, lastMessage: "Are we still on for Saturday?", lastMessageAt: new Date(Date.now() - 3600000), lastMessageSenderId: jamie.uid, unreadCounts: { [uid]: 1 } });
const transcript = [
  [sam.uid, "Hey Alex! A few of us are heading to the community garden this weekend. Want to join?"],
  [uid, "I'd love to! What time are you thinking?"],
  [sam.uid, "Around 9 on Saturday. Coffee first, then a little planting. 🌱"],
  [sam.uid, "Bring a friend if you like. The more hands, the better."],
  [uid, "That sounds like the perfect start to the weekend. I'll bring some extra gloves too."],
  [sam.uid, "Perfect. See you there!"],
];
for (const [index, [senderId, text]] of transcript.entries()) await saveDoc(`chats/${chatId}/messages/demo-${index}`, { senderId, text, messageType: "TEXT", createdAt: new Date(Date.now() - (transcript.length - index) * 90000), readBy: [uid, sam.uid] });

const report = { checks: [], screenshots: [], errors: [], note: "Real app and Firebase SDK against local demo emulators. No production account or message used." };
const check = name => { report.checks.push(name); console.log("PASS", name); };
async function shot(page, name) { await page.screenshot({ path: `${output}/${name}.png`, fullPage: true }); report.screenshots.push(name); }
async function fits(page) {
  const state = await page.evaluate(() => {
    const root = document.documentElement;
    const composer = document.querySelector(".msg-composer")?.getBoundingClientRect();
    const thread = document.querySelector(".msg-thread")?.getBoundingClientRect();
    const send = document.querySelector(".msg-send")?.getBoundingClientRect();
    const inbox = document.querySelector(".msg-inbox")?.getBoundingClientRect();
    const sidebar = document.querySelector(".hv-sidebar")?.getBoundingClientRect();
    return { width: innerWidth, height: innerHeight, scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight, inboxLeft: inbox?.left, sidebarRight: sidebar?.right, composer: composer && { top: composer.top, bottom: composer.bottom }, thread: thread && { top: thread.top, bottom: thread.bottom }, send: send && { left: send.left, right: send.right } };
  });
  assert(state.scrollWidth <= state.width + 1, JSON.stringify(state));
  assert(state.scrollHeight <= state.height + 2, JSON.stringify(state));
  if (state.width >= 1024) assert(state.inboxLeft >= state.sidebarRight - 1, JSON.stringify(state));
  if (state.composer) {
    assert(state.composer.bottom <= state.height + 1, JSON.stringify(state));
    assert(state.composer.top >= 0, JSON.stringify(state));
    assert(state.send.left >= 0 && state.send.right <= state.width, JSON.stringify(state));
  }
}
let session;
let mobile;
try {
  session = await openAppSession({ width: 1440, height: 1000, theme: "dark", reducedMotion: false });
  const { page, evidence } = session;
  check("Email login lands directly on home");
  for (const route of ["/login", "/signup", "/complete-profile"]) {
    await page.goto(origin + route);
    await page.waitForURL(origin + "/");
    await page.locator(".hv-app").waitFor();
  }
  check("Signed-in auth and completed-onboarding URLs redirect home");
  await page.goto(origin + "/chats");
  await page.locator(".msg-conversation").filter({ hasText: "Sam Rivera" }).click();
  await page.locator(".msg-bubble").filter({ hasText: "See you there" }).waitFor();
  for (const [width, height] of [[1440,1000], [1100,800], [1024,768], [900,800], [768,850]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    await fits(page);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(350);
  await shot(page, "chats-desktop-dark");
  check("Desktop and tablet chat fits at 1440, 1100, 1024, 900 and 768 pixels");
  const search = page.getByRole("textbox", { name: "Search conversations", exact: true });
  await search.fill("Jamie");
  assert.equal(await page.locator(".msg-conversation").count(), 1);
  await search.fill("does not exist");
  await page.getByText("No conversations found.", { exact: true }).waitFor();
  await search.fill("");
  await page.getByRole("button", { name: /^Unread/ }).click();
  assert(await page.locator(".msg-conversation").count() >= 1);
  await page.getByRole("button", { name: "All messages", exact: true }).click();
  check("Conversation search, empty results and unread filters work");
  const composer = page.getByRole("textbox", { name: "Message Sam Rivera", exact: true });
  await composer.fill("Draft for Sam");
  await page.locator(".msg-conversation").filter({ hasText: "Jamie Chen" }).click();
  await page.locator(".msg-conversation").filter({ hasText: "Sam Rivera" }).click();
  assert.equal(await composer.inputValue(), "Draft for Sam");
  const sentText = `See you Saturday! Local check ${Date.now()}`;
  await composer.fill(sentText);
  await composer.press("Enter");
  const sent = page.locator(".msg-entry").filter({ has: page.locator(".msg-bubble p", { hasText: sentText }) });
  await sent.locator('svg[aria-label="Sent"], svg[aria-label="Read"]').waitFor();
  assert.equal(await composer.inputValue(), "");
  assert.equal(await page.locator(".msg-bubble p").filter({ hasText: sentText }).count(), 1);
  await sent.getByRole("button", { name: "React to message", exact: true }).click();
  await sent.getByRole("button", { name: "Remove heart reaction", exact: true }).waitFor();
  await page.reload();
  await page.locator(".msg-conversation").filter({ hasText: "Sam Rivera" }).click();
  await page.locator(".msg-bubble p").filter({ hasText: sentText }).waitFor();
  assert.equal(await page.locator(".msg-bubble p").filter({ hasText: sentText }).count(), 1);
  check("Drafts survive switching threads; Enter sends once; delivery, reactions and reload persistence work");
  await page.getByRole("button", { name: "New conversation", exact: true }).click();
  const finder = page.getByRole("textbox", { name: "Find people to message" });
  assert.equal(await finder.evaluate(el => el === document.activeElement), true);
  await finder.fill("Jamie");
  await page.locator(".msg-person").filter({ hasText: "Jamie Chen" }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".msg-dialog").evaluate(el => el.open), false);
  check("New conversation uses a keyboard-accessible dialog and live people search");
  await page.getByRole("button", { name: "Switch to light theme", exact: true }).first().click();
  await page.waitForTimeout(1200);
  await shot(page, "chats-desktop-light");
  report.errors.push(...evidence.errors);

  mobile = await openAppSession({ width: 390, height: 844, theme: "dark", hasTouch: true, reducedMotion: false });
  const mp = mobile.page;
  await mp.goto(origin + "/chats");
  await mp.locator(".msg-inbox").waitFor();
  await fits(mp);
  await shot(mp, "chats-mobile-inbox");
  await mp.locator(".msg-conversation").filter({ hasText: "Sam Rivera" }).click();
  for (const [width, height] of [[390,844], [360,740], [430,932], [390,420], [767,700], [844,390]]) {
    await mp.setViewportSize({ width, height });
    await mp.waitForTimeout(300);
    await fits(mp);
    const remaining = await mp.locator(".msg-history").evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight);
    assert(remaining < 4, `Newest message lost after resizing to ${width}x${height}: ${remaining}px`);
  }
  await mp.setViewportSize({ width: 390, height: 844 });
  await shot(mp, "chats-mobile-thread");
  await mp.locator(".msg-history").hover();
  await mp.mouse.wheel(0, -600);
  await mp.waitForTimeout(350);
  const readingPosition = await mp.locator(".msg-history").evaluate(el => el.scrollTop);
  await saveDoc(`chats/${chatId}/messages/reading-check`, { senderId: sam.uid, text: "One more local test reply.", createdAt: new Date(), readBy: [sam.uid] });
  await mp.locator(".msg-bubble p").filter({ hasText: "One more local test reply." }).waitFor({ state: "attached" });
  assert(Math.abs(await mp.locator(".msg-history").evaluate(el => el.scrollTop) - readingPosition) < 5, "An incoming message interrupted reading older messages");
  check("Rotation keeps the newest message visible, while incoming replies preserve a scrolled reading position");
  const mc = mp.getByRole("textbox", { name: "Message Sam Rivera", exact: true });
  await mc.fill("First line");
  await mc.press("Enter");
  assert.equal(await mc.inputValue(), "First line\n");
  await mc.fill("LongWord".repeat(75));
  assert((await mc.boundingBox()).height > 50);
  await fits(mp);
  await mp.getByRole("button", { name: "Send message", exact: true }).click();
  await mp.locator(".msg-bubble p").filter({ hasText: "LongWord".repeat(75) }).waitFor();
  await fits(mp);
  await mp.getByRole("button", { name: "Back to conversations" }).click();
  await mp.locator(".msg-inbox").waitFor({ state: "visible" });
  check("Mobile inbox/back flow, portrait, landscape, keyboard-sized viewport, long words and multiline composer work");
  report.errors.push(...mobile.evidence.errors);

  const authPage = await session.context.newPage();
  // Sign out only the local emulator session in this isolated context.
  await authPage.goto(origin + "/login");
  await authPage.evaluate(async () => { const { auth } = await import("/src/firebase/firebase.ts"); await auth.signOut(); });
  await authPage.goto(origin + "/login");
  await authPage.locator(".ha-bee").waitFor();
  await authPage.waitForTimeout(2000);
  const mascot = authPage.getByRole("img", { name: "Hivez bee mascot" });
  const before = await mascot.boundingBox();
  const source = await mascot.getAttribute("src");
  await authPage.getByRole("button", { name: "Say hi to the Hivez bee" }).click();
  assert.equal(await authPage.locator(".ha-bee").getAttribute("data-bee-clip"), "wave");
  assert.match(await authPage.locator(".ha-bee video").getAttribute("src"), /bee-wave\.webm/);
  await authPage.waitForTimeout(250);
  await shot(authPage, "login-bee-greeting");
  await authPage.getByRole("textbox", { name: "Email address", exact: true }).focus();
  await authPage.getByLabel("Password", { exact: true }).focus();
  await authPage.waitForTimeout(250);
  assert.equal(await authPage.locator(".ha-bee").getAttribute("data-bee-clip"), "shy");
  assert.equal(await mascot.getAttribute("src"), source);
  const after = await mascot.boundingBox();
  assert(Math.abs(before.width - after.width) < 1 && Math.abs(before.height - after.height) < 1);
  assert.match(await authPage.locator(".ha-bee video").getAttribute("src"), /bee-shy\.webm/);
  await shot(authPage, "login-bee-privacy");
  await authPage.goto(origin + "/signup");
  await authPage.locator(".ha-bee").waitFor();
  assert.equal(await authPage.locator(".ha-bee img").getAttribute("src"), source);
  await authPage.setViewportSize({ width: 390, height: 844 });
  await shot(authPage, "signup-mobile");
  await authPage.emulateMedia({ reducedMotion: "reduce" });
  await authPage.waitForTimeout(100);
  assert.equal(await authPage.locator(".ha-bee").getAttribute("data-bee-clip"), "still");
  assert.equal(await authPage.locator(".ha-bee video").count(), 0);
  check("Login/signup use the restored original greeting and privacy clips; reduced motion uses the original still image");
  assert.deepEqual(report.errors, []);
} finally {
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(report, null, 2));
  await mobile?.browser.close();
  await session?.browser.close();
}
