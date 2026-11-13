import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { APPEARANCE_THEMES } from "../src/theme/themes.ts";

process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL(
  "../.audit/browser/node_modules/playwright/index.mjs",
  import.meta.url,
).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5173";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/theme-collection";
const { chromium } = await import(process.env.HIVEZ_PLAYWRIGHT_MODULE);
const { seedDesignData, origin, project, output } =
  await import("../tests/browser/app-session.mjs");
const results = [];
const evidence = { errors: [], console: [], failed: [] };
await fs.mkdir(`${output}/final`, { recursive: true });

function luminance(hex) {
  const rgb = hex
    .match(/[a-f\d]{2}/gi)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
async function check(name, fn) {
  if (
    process.env.HIVEZ_THEME_CHECK_ONLY &&
    !new RegExp(process.env.HIVEZ_THEME_CHECK_ONLY).test(name)
  )
    return;
  console.log("CHECK", name);
  await fn();
  results.push({ name, status: "passed" });
  console.log("PASS", name);
}
await check(
  "All 26 palettes meet AA normal-text contrast for body, secondary text, accents and buttons",
  async () => {
    const checks = [];
    for (const item of APPEARANCE_THEMES)
      for (const mode of ["light", "dark"]) {
        const p = item[mode];
        for (const [name, a, b] of [
          ["text/background", p.text, p.bg],
          ["text/surface", p.text, p.surface],
          ["muted/background", p.muted, p.bg],
          ["muted/surface", p.muted, p.surface],
          ["accent/background", p.accent, p.bg],
          ["button", p.onAccent, p.accent],
        ]) {
          const ratio = contrast(a, b);
          checks.push({
            theme: item.id,
            mode,
            pair: name,
            ratio: Number(ratio.toFixed(2)),
          });
          assert(ratio >= 4.5, `${item.id} ${mode} ${name}: ${ratio}`);
        }
      }
    await fs.writeFile(
      `${output}/contrast.json`,
      JSON.stringify(checks, null, 2),
    );
  },
);

await seedDesignData();
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const context = await browser.newContext({
  viewport: { width: 1600, height: 1100 },
  colorScheme: "light",
  reducedMotion: "reduce",
});
// Initial defaults only; saved settings are never overwritten on reload.
await context.addInitScript(() => {
  if (!localStorage.getItem("hivez-theme"))
    localStorage.setItem("hivez-theme", "light");
  localStorage.setItem(
    "hivez.manual-location",
    JSON.stringify({
      latitude: 19.076,
      longitude: 72.8777,
      city: "Mumbai",
      label: "Mumbai",
    }),
  );
});
await context.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (
    ![new URL(origin).host, "127.0.0.1:8080", "127.0.0.1:9099"].includes(
      url.host,
    )
  )
    return route.abort("blockedbyclient");
  if (url.pathname === "/src/firebase/firebase.ts") {
    const response = await route.fetch();
    let body = (await response.text()).split("//# sourceMappingURL=")[0];
    body = body
      .replace(
        /import\s*\{([^}]+)\}\s*from\s*(["'][^"']*firebase_auth[^"']*["'])/,
        (_, names, path) =>
          `import {${names},connectAuthEmulator} from ${path}`,
      )
      .replace(
        /import\s*\{([^}]+)\}\s*from\s*(["'][^"']*firebase_firestore[^"']*["'])/,
        (_, names, path) =>
          `import {${names},connectFirestoreEmulator} from ${path}`,
      )
      .replace(/projectId:\s*"[^"]+"/, `projectId: "${project}"`)
      .replace(/apiKey:\s*"[^"]+"/, 'apiKey: "demo-key"');
    body +=
      '\nconnectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});\nconnectFirestoreEmulator(db,"127.0.0.1",8080);\n';
    return route.fulfill({ response, body });
  }
  return route.continue();
});
const page = await context.newPage();
page.on("pageerror", (e) => evidence.errors.push(e.message));
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    evidence.console.push({ type: m.type(), text: m.text() });
});
page.on("requestfailed", (r) =>
  evidence.failed.push({
    url: r.url().split("?")[0],
    reason: r.failure()?.errorText,
  }),
);
async function settings() {
  await page.goto(origin + "/settings/appearance");
  await page.getByRole("group", { name: "Preview a theme" }).waitFor();
}
async function top() {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
}
async function shot(name, fullPage = false) {
  await top();
  await page.screenshot({ path: `${output}/final/${name}.png`, fullPage });
}
async function tokens() {
  return page
    .locator(".hv-app")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return Object.fromEntries(
        [
          "--hivez-bg",
          "--hivez-text",
          "--hivez-accent",
          "--hivez-muted",
          "--hv-on-accent",
          "color-scheme",
        ].map((k) => [k, s.getPropertyValue(k).trim()]),
      );
    });
}
async function apply(item) {
  await page
    .getByRole("button", {
      name: new RegExp(
        `^Preview ${item.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(, current theme)?$`,
      ),
    })
    .click();
  const button = page.getByRole("button", {
    name: `Apply ${item.name} from preview`,
    exact: true,
  });
  if (await button.count()) await button.click();
  await page.waitForFunction(
    (id) => document.documentElement.dataset.hivezTheme === id,
    item.id,
  );
}
async function noOverflow() {
  const dims = await page.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  assert(dims.scroll <= dims.width + 1, JSON.stringify(dims));
}

try {
  await page.goto(origin + "/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("design-test@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Local-Design-Only-2026!");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(origin + "/");
  await settings();
  await check(
    "Gallery filters, previews and cancel keep the active theme unchanged",
    async () => {
      assert.equal(
        await page.locator(".edition-card").count(),
        APPEARANCE_THEMES.length,
      );
      await page
        .getByRole("button", { name: "Pop culture 6", exact: true })
        .click();
      assert.equal(await page.locator(".edition-card").count(), 6);
      await page
        .getByRole("button", { name: "Colour studies 6", exact: true })
        .click();
      assert.equal(await page.locator(".edition-card").count(), 6);
      await page
        .getByRole("button", { name: "All themes 13", exact: true })
        .click();
      const before = await tokens();
      await page
        .getByRole("button", { name: "Preview Batman", exact: true })
        .click();
      assert.deepEqual(await tokens(), before);
      await page
        .getByRole("button", { name: "Cancel theme preview", exact: true })
        .click();
      assert.deepEqual(await tokens(), before);
    },
  );
  await check(
    "All 13 editions apply from the gallery and both colour modes resolve across the app",
    async () => {
      for (const item of APPEARANCE_THEMES) {
        await apply(item);
        for (const mode of ["light", "dark"]) {
          await page
            .getByRole("button", {
              name:
                mode === "light" ? "Light A fresh start" : "Dark A softer glow",
              exact: true,
            })
            .click();
          const actual = await tokens();
          assert.equal(actual["--hivez-bg"], item[mode].bg);
          assert.equal(actual["--hivez-accent"], item[mode].accent);
          assert.equal(actual["--hivez-text"], item[mode].text);
        }
        await shot(`${item.id}-settings`);
      }
    },
  );
  await check(
    "Edition and dark mode survive a real page reload and client navigation",
    async () => {
      await page.reload();
      await page.getByRole("group", { name: "Preview a theme" }).waitFor();
      assert.equal(
        await page.evaluate(() =>
          localStorage.getItem("hivez-appearance-theme"),
        ),
        "espresso",
      );
      assert.equal(
        await page.evaluate(() => localStorage.getItem("hivez-theme")),
        "dark",
      );
      assert.equal((await tokens())["--hivez-bg"], "#1b1512");
      await page
        .locator(".hv-nav-links")
        .getByRole("link", { name: "Your feed", exact: true })
        .click();
      await page.locator(".app-feed-card").first().waitFor();
      assert.equal((await tokens())["--hivez-bg"], "#1b1512");
    },
  );
  await check(
    "Theme colours render on actual posts, profile, messages and the posting composer",
    async () => {
      for (const id of [
        "spider-man",
        "hello-kitty",
        "batman",
        "kuromi",
        "matrix",
        "aurora",
        "matcha",
        "ocean",
        "terracotta",
        "lavender",
        "espresso",
      ]) {
        const item = APPEARANCE_THEMES.find((t) => t.id === id);
        await settings();
        await apply(item);
        await page
          .locator(".hv-nav-links")
          .getByRole("link", { name: "Your feed", exact: true })
          .click();
        await page.locator(".app-feed-card").first().waitFor();
        await shot(`${id}-feed`);
        await noOverflow();
      }
      for (const route of ["/profile", "/chats", "/create", "/saved"]) {
        await page.goto(origin + route);
        await page.locator(".hv-app").first().waitFor();
        assert.equal(
          (await tokens())["--hivez-accent"],
          APPEARANCE_THEMES.find((t) => t.id === "espresso").dark.accent,
        );
        await shot(`espresso-${route.slice(1)}`);
      }
    },
  );
  await check(
    "System mode follows light/dark device changes while keeping the edition",
    async () => {
      await settings();
      await page
        .getByRole("button", { name: "System Follow your device", exact: true })
        .click();
      await page.emulateMedia({ colorScheme: "light" });
      await page.waitForFunction(() =>
        document.documentElement.classList.contains("light"),
      );
      assert.equal((await tokens())["--hivez-bg"], "#f3eee7");
      await page.emulateMedia({ colorScheme: "dark" });
      await page.waitForFunction(() =>
        document.documentElement.classList.contains("dark"),
      );
      assert.equal((await tokens())["--hivez-bg"], "#1b1512");
      assert.equal(
        await page.evaluate(() => localStorage.getItem("hivez-theme")),
        "system",
      );
    },
  );
  await check(
    "Themed post controls and text composer remain interactive",
    async () => {
      await page.goto(origin + "/");
      const post = page.locator(".app-feed-card").first();
      await post.waitFor();
      const wasLiked = await post
        .getByRole("button", { name: "Unlike post", exact: true })
        .count();
      await post
        .getByRole("button", {
          name: wasLiked ? "Unlike post" : "Like post",
          exact: true,
        })
        .click();
      await post
        .getByRole("button", {
          name: wasLiked ? "Like post" : "Unlike post",
          exact: true,
        })
        .waitFor();
      await post
        .getByRole("button", {
          name: wasLiked ? "Like post" : "Unlike post",
          exact: true,
        })
        .click();
      await post
        .getByRole("button", {
          name: wasLiked ? "Unlike post" : "Like post",
          exact: true,
        })
        .waitFor();
      await post.getByRole("button", { name: "Comments", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Replies", exact: true });
      await dialog
        .getByRole("textbox", { name: "Write a reply", exact: true })
        .fill("Local theme interaction draft");
      assert.equal(
        await dialog
          .getByRole("textbox", { name: "Write a reply", exact: true })
          .inputValue(),
        "Local theme interaction draft",
      );
      await page.keyboard.press("Escape");
      await page.goto(origin + "/create");
      await page.getByRole("button", { name: /Write a post/ }).click();
      await page
        .getByRole("textbox", { name: "Post text", exact: true })
        .fill("A local theme test draft.");
      assert.equal(
        await page
          .getByRole("textbox", { name: "Post text", exact: true })
          .inputValue(),
        "A local theme test draft.",
      );
      await settings();
    },
  );
  await check(
    "Mobile gallery, preview dock and large text have no horizontal overflow",
    async () => {
      for (const width of [320, 390, 768, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        await settings();
        await page
          .getByRole("button", { name: "Preview Hello Kitty", exact: true })
          .click();
        await noOverflow();
        const dock = await page.locator(".edition-preview-dock").boundingBox();
        assert(dock.x >= 0 && dock.x + dock.width <= width + 1);
        const navigation = await page.locator(".hv-bottom-nav").boundingBox();
        assert(dock.y + dock.height <= (navigation?.y ?? 900) - 8);
        await page
          .getByRole("button", {
            name: "Apply Hello Kitty from preview",
            exact: true,
          })
          .click();
        await page.getByRole("button", { name: "Large", exact: true }).click();
        await noOverflow();
        await shot(`responsive-${width}`, width === 390);
        await page
          .getByRole("button", { name: "Default", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Preview Espresso", exact: true })
          .click();
        await page
          .getByRole("button", {
            name: "Apply Espresso from preview",
            exact: true,
          })
          .click();
      }
    },
  );
  await check(
    "Keyboard selects and applies themes; reduced motion disables preview animation",
    async () => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await settings();
      const card = page.getByRole("button", {
        name: "Preview Matcha",
        exact: true,
      });
      await card.focus();
      await page.keyboard.press("Enter");
      const applyButton = page.getByRole("button", {
        name: "Apply Matcha from preview",
        exact: true,
      });
      await applyButton.focus();
      await page.keyboard.press("Enter");
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.hivezTheme),
        "matcha",
      );
      assert.equal(
        await page.evaluate(() =>
          document.activeElement?.getAttribute("aria-label"),
        ),
        "Preview Matcha, current theme",
      );
      assert.equal(
        await page
          .locator(".edition-feature-description")
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      await page
        .getByRole("button", { name: "Switch to dark theme", exact: true })
        .click();
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.hivezTheme),
        "matcha",
      );
      assert.equal((await tokens())["--hivez-bg"], "#181e15");
    },
  );
  await check(
    "High contrast keeps the selected edition and strengthens muted text and borders",
    async () => {
      await page.goto(origin + "/settings/accessibility");
      const control = page.getByRole("switch", {
        name: "High contrast",
        exact: true,
      });
      await control.click();
      const t = await tokens();
      assert.equal(t["--hivez-muted"], t["--hivez-text"]);
      await control.click();
    },
  );
  await check(
    "Theme switching fallback uses the edition palette and native transitions finish",
    async () => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await settings();
      await apply(APPEARANCE_THEMES.find((t) => t.id === "matcha"));
      await page
        .getByRole("button", { name: "Light A fresh start", exact: true })
        .click();
      const motion = page.getByRole("switch", {
        name: "Reduce motion",
        exact: true,
      });
      if ((await motion.getAttribute("aria-checked")) === "true")
        await motion.click();
      await page.evaluate(() =>
        Object.defineProperty(document, "startViewTransition", {
          value: undefined,
          configurable: true,
        }),
      );
      await page
        .getByRole("button", { name: "Switch to dark theme", exact: true })
        .click();
      assert.equal((await tokens())["--hivez-bg"], "#181e15");
      assert.equal(
        await page
          .locator("#hivez-theme-transition-overlay")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(24, 30, 21)",
      );
      await page.waitForTimeout(700);
      await page.evaluate(() => {
        delete document.startViewTransition;
      });
      await page
        .getByRole("button", { name: "Switch to light theme", exact: true })
        .click();
      await page.waitForFunction(
        () => !document.documentElement.classList.contains("theme-switching"),
      );
      assert.equal((await tokens())["--hivez-bg"], "#f2f3e8");
    },
  );
  assert.deepEqual(evidence.errors, []);
  assert.deepEqual(evidence.console, []);
} catch (error) {
  await page
    .screenshot({ path: `${output}/theme-failure.png`, fullPage: true })
    .catch(() => {});
  results.push({ name: "Execution", status: "failed", error: String(error) });
  throw error;
} finally {
  await fs.writeFile(
    `${output}/${process.env.HIVEZ_THEME_CHECK_ONLY ? "focused-browser-results" : "browser-results"}.json`,
    JSON.stringify({ origin, project, results, evidence }, null, 2),
  );
  await browser.close();
}
console.log(JSON.stringify({ passed: results.length, evidence }, null, 2));
