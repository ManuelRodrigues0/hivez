# Hivez appearance collection

**Latest update:** The collection now contains **13 editions / 26 palettes**, including Minecraft. Every edition also has a signature interaction and UI treatment, with demos and a Theme details preference. See [THEME_SIGNATURES_REPORT.md](THEME_SIGNATURES_REPORT.md) for the current implementation and verification. The sections below record the initial collection milestone.

Implemented October 26, 2026 in the existing React application. Open **Settings → Appearance** (`/settings/appearance`).

## What was delivered

The existing Light / Dark / System preference now sits alongside a separate, persistent visual edition. The collection contains **Hivez original and 11 new themes**; each has a deliberately tuned light and dark palette, for **24 palettes** total.

| Edition | Palette and original graphic treatment |
| --- | --- |
| Hivez original | Existing warm paper / forest and black / yellow modes; honeycomb study. |
| Spider-Man | Midnight navy, electric red, cobalt; geometric web and white lens motif. |
| Hello Kitty | Milk-white, blush and cherry pink; ribbon and small sparkle motif. |
| Batman | Graphite, steel and signal gold; architectural skyline and night signal. |
| Kuromi | Ink plum, lavender and candy pink; crescent and mischievous night motif. |
| The Matrix | Blackened green and phosphor mint; static code traces. |
| Aurora | Deep blue, mint and violet; layered light ribbons. |
| Matcha | Oat, tea leaf and sage; botanical linework. |
| Ocean | Salt white, blue and sea glass; wave contours. |
| Terracotta | Linen, clay and warm red; sun and terrain lines. |
| Lavender | Powder lilac and violet ink; geometric bloom. |
| Espresso | Walnut, coffee and caramel; fine orbital lines. |

The settings page presents the collection as small art-directed posters, with a larger workspace preview, colour swatches, filtering, the currently applied badge, and an explicit **Make it mine / Apply theme** action. Previewing leaves the active workspace unchanged. A floating tray makes Apply and Cancel available while browsing lower rows.

Themes extend through the shared workspace surfaces, header, navigation, buttons, posts, profile, messages, saved posts and composer. Character details remain restrained: subtle sidebar art, tinted header treatments, selected-navigation accents, and a few theme-specific corner/shadow treatments. Post media and the original bee artwork/video are not filtered, replaced or modified.

## Research actually performed

Chrome was controlled with Playwright. The browser opened the following URLs, captured the rendered pages, and scrolled them. Research evidence is in `artifacts/theme-collection/research/`.

| Reference | What was inspected and how it informed the work |
| --- | --- |
| [Awwwards](https://www.awwwards.com/) | Actual homepage and current winner presentation. Clear editorial hierarchy, restrained surrounding UI, and a strong visual selection gallery informed the collection layout. |
| [Spotify Design — Awwwards presentation](https://www.awwwards.com/sites/spotify-design) | Opened and scrolled the actual award presentation, including its stacked graphic panels. Influenced the expressive colour pairings and layered workspace preview. The live `spotify.design` link redirected to Spotify's player; a working historical live design experience is **not** claimed. |
| [Marvel's Spider-Man 2 — PlayStation](https://www.playstation.com/en-us/games/marvels-spider-man-2/) | Actual campaign page and scroll state. Studied the red/navy/white relationship and city atmosphere; implemented original vector web geometry. |
| [Hello Kitty — Sanrio](https://www.sanrio.com/collections/hello-kitty) | Actual character collection and scroll state. The friendly presentation, ribbon identity, and strong red/white contrast informed a softer pink Hivez interpretation. |
| [Batman — DC](https://www.dc.com/characters/batman) | Actual character page and scroll state. City architecture and the night/signal relationship informed graphite surfaces and controlled gold accents. |

The Awwwards-linked [A24 project](https://a24.raviklaassens.com/) was also opened and scrolled, but its captured visual state remained in its opening/loading presentation. No claim is made that its complete motion experience was evaluated. `https://linear.app/features/themes` and `https://linear.app/docs/themes` returned 404 in the browser and were not used as working references. The initial text-based fetch of Awwwards timed out; the actual Chrome visits subsequently returned HTTP 200.

No reference-site graphics were downloaded into the product. The new artwork is code-native SVG in `ThemeArtwork.tsx`; no new image hosts, runtime dependencies, character image downloads, or additional mascot assets were introduced. Preview content is explicitly marked Preview.

## Theme behaviour and implementation

- `hivez-appearance-theme` stores the edition on this device. The existing `hivez-theme` key still stores Light, Dark or System.
- Applying a different edition initially uses that edition's suggested lighting. The user can then choose Light, Dark or System for it.
- System mode responds to the device's colour scheme without changing the chosen edition. The existing header switch toggles the edition's own light/dark palettes.
- Invalid or unknown saved edition values recover to Hivez original.
- Root palette variables and the mode class are applied before paint. The workspace maps those palette values to its existing semantic tokens. Standalone workspace frames also resolve their own forced-dark palette when applicable.
- Public landing/auth/onboarding palettes continue using their existing independent public-theme preference; the new edition selectors are scoped to `.hv-app`.
- The original appearance reading controls, text size and reduced motion remain available. High contrast strengthens muted text and boundaries and hides decorative sidebar art.
- Keyboard users can preview, apply and cancel. Announcements report the result. When the floating tray closes after a keyboard action, focus returns to the preview card.
- Decoration uses static SVG/CSS, is hidden from assistive technology, and cannot intercept pointer input. No animation loop, scroll listener, or per-frame React state was added.
- The existing header transition uses the edition's correct colour in its fallback wipe, and consumes interrupted transition rejections during cleanup.

## Iteration and actual browser results

The repository's existing Vite process on **http://localhost:5173** was identified by its process command. Tests used the actual running app, Chrome, and the Firebase Auth / Firestore emulators for **demo-hivez-design**, with synthetic accounts/posts only.

First review prompted larger captions, edition-aware Light/Dark preview cards, and a persistent Apply/Cancel tray. Browser testing then caught the tray's containing-block problem and a breakpoint mismatch with the app's bottom navigation. The tray now renders through a portal and uses the same 1023px navigation breakpoint, including the safe-area inset. The responsive checks passed after these repairs.

**10 core browser scenarios passed** in `artifacts/theme-collection/browser-results.json`:

1. All 24 palettes passed normal-text AA checks for body/background, body/surface, muted/background, muted/surface, accent/background and button foreground/background. The 144 measured pairs are recorded in `contrast.json`. This is a palette check, not a claim of a complete WCAG audit.
2. All filters, preview selection and cancellation worked without prematurely applying changes.
3. All 12 editions applied; both light and dark token values were verified on the rendered workspace.
4. A chosen edition and dark mode survived a genuine page reload and client navigation.
5. Rendered post feeds were captured under every new edition. Profile, messages, saved posts and the composer were also opened and checked under Espresso.
6. Emulated device Light/Dark changes updated System mode and retained the selected edition.
7. Real like/unlike writes worked against the local emulator. Reply and post composer inputs accepted text. No reply or public post was published by this test.
8. The gallery, preview tray and large-text mode stayed within the horizontal viewport at **320, 390, 768 and 1024px**. The tray cleared the bottom navigation where present. Desktop reviews used **1440 and 1600px**.
9. Keyboard preview/apply, focus restoration, the header mode switch, and reduced-motion animation suppression passed.
10. High contrast retained the chosen edition and strengthened muted text and boundaries.

**One additional focused browser scenario passed** in `focused-browser-results.json`: the fallback wipe used Matcha's actual dark background, then a native View Transition completed and released its switching state.

The final core run recorded **zero page exceptions and zero console errors/warnings**. It recorded four `ERR_ABORTED` requests for the unchanged navbar bee video during navigation; these were cancelled media loads, not failed theme requests. The focused transition run recorded no failed requests.

Screenshots are in `artifacts/theme-collection/final/`. Earlier review and failure captures remain separately identified; use the final captures and passing JSON for the delivered result.

## Code checks

- `npm run build`: **passed**, including TypeScript project compilation.
- `npm run test:settings`: **34 passed**, including added checks for preview/apply persistence, separation from public palettes, and invalid saved-edition recovery.
- Focused ESLint on the changed production TypeScript/TSX files and browser verification script: **passed**.
- `git diff --check`: **passed** for tracked changes; Git reports its existing LF/CRLF conversion notices.

Existing Vite notices about large output chunks and native tsconfig-path resolution remain. These themes do not add a runtime library. Browser testing covered Chrome desktop and emulated viewport/device preferences; physical-device Safari/Firefox testing and a complete assistive-technology audit were not performed.

## Files added or changed

| File | Purpose |
| --- | --- |
| `src/theme/themes.ts` | Typed registry, paired palettes, validation fallback and preview-variable helper. |
| `src/context/ThemeContext.tsx` | Persisted edition, resolved palette, before-paint application, transition colour/cleanup. |
| `src/components/appearance/ThemeStudio.tsx` | Collection gallery, preview, filters, apply/cancel tray, keyboard focus and announcements. |
| `src/components/appearance/ThemeArtwork.tsx` | Original reusable vector motifs. |
| `src/components/appearance/theme-studio.css` | Gallery composition, previews, responsive tray and motion preferences. |
| `src/styles/appearance.css` | Scoped workspace palette mapping and restrained edition details. |
| `src/components/layout/MainLayout.tsx` | Shared edition CSS and decorative sidebar motif. |
| `src/components/layout/WorkspaceFrame.tsx` | Shared edition styling and correct standalone/forced-dark palette. |
| `src/pages/Settings/Settings.tsx` | Appearance integration, themed mode previews, overview status and search terms. |
| `tests/settings.test.tsx` | Edition persistence, cancellation, public-palette independence and saved-value recovery. |
| `scripts/verify-theme-collection.mjs` | Actual-browser theme, input, persistence, responsive, contrast and transition verification. |
| `artifacts/theme-collection/` | Reference captures, iterations, final screenshots and measured verification results. |
| `THEME_COLLECTION_REPORT.md` | This report. |

Theme choice is device-local, matching the existing settings model. No backend schema, authentication configuration, environment file, hosted document, bee source asset, or deployment was changed for this work.
