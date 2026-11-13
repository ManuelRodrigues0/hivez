# Hivez: theme motion and loading experiences

Latest revision: [Batman tap, new default Hivez loader and individual effect controls](THEME_EFFECT_CONTROLS_REPORT.md). The original-video description below records the earlier milestone; the default loader has since been replaced by the connection animation requested in that revision.

Implemented October 26, 2026. This update builds on the existing 13 editions and 26 light/dark palettes. It retains the selected colours and original Hivez bee assets.

## What changed

Spider-Man and Aurora now share new artwork across their Appearance previews, action responses, route arrivals, loaders and empty states. Spider-Man uses eight radial strands and four curved, scalloped rings instead of angular diamond geometry. A faint complete web remains visible while strands weave, and its loader adds a small swinging red mask with white lenses. Aurora uses three translucent mint/violet light curtains, soft fading edges, stars and a fine horizon. Its short activation response replaces the previous thick ribbon effect.

The shared `HivezLoader` now responds to the selected edition. Existing callers automatically receive the right loader, including route/authentication waits, feed, Explore, profiles, saved posts, notifications, search, camera, chats, comments and volunteering views. Individual compact operation spinners in the reporting and volunteering tools retain their existing rendering; this change does not replace every spinner icon in the repository.

| Edition | Loading experience |
| --- | --- |
| Hivez original | The existing honeycomb bee video, using the original still asset when motion is stopped. |
| Spider-Man | Silver strands weave into a web while a small mask swings from its tether. |
| Hello Kitty | A ribbon gently settles and hearts rise around it. |
| Batman | A projected signal sweeps above an architectural skyline. |
| Kuromi | A crescent rocks gently beside twinkling stars. |
| The Matrix | Short code columns descend in stepped motion. |
| Minecraft | Isometric earth/grass blocks assemble in a stepped sequence. |
| Aurora | Overlapping northern-light curtains drift slowly. |
| Matcha | Two leaves unfold above a tea cup. |
| Ocean | Clipped waves travel through a circular pool while a drop falls. |
| Terracotta | A sundial turns among sequentially lit rays. |
| Lavender | Geometric petals open in a staggered sequence. |
| Espresso | Fine steam strokes draw and rise above a cup. |

There are matching static illustrations in empty feed, saved-post, notification and profile states. These enter once with a small fade/settle, then stay still. The post composer has edition-specific focus treatments: paired web edges, a restrained Aurora light edge, block bevels, botanical/sea curves, terminal outlines and other small variations. Existing action and navigation signatures remain available for every edition.

**Try the result:** Settings → Appearance → select or preview an edition → **Preview loader**. This opens the same loader component used by real asynchronous views. The dialog explicitly identifies itself as a preview, supports Escape and restores focus to its trigger. Theme details and motion preferences apply to the preview too.

## Research and creative decisions

These pages were actually opened in Chrome, scrolled and captured during this update. Evidence and URLs are recorded in [research/results.json](artifacts/theme-motion/research/results.json).

- [Awwwards: Load Animation / Alaris](https://www.awwwards.com/inspiration/load-animation-alaris): studied the loading presentation and its surrounding context. The useful principle was giving a wait a recognisable visual identity without adding artificial delay. This was an Awwwards presentation study; a complete live Alaris experience was not tested.
- [Awwwards: Animation collection](https://www.awwwards.com/websites/animation/): explored the actual collection page for animation-led references. The implementation uses contained, legible motion rather than permanent decoration over social content.
- [NASA: Auroras](https://science.nasa.gov/sun/auroras/): used the natural curtain/ribbon character of auroras to replace the earlier graphic with layered, translucent light. NASA photographs were not downloaded or reused.
- [PlayStation: The tech behind Marvel's Spider-Man](https://blog.playstation.com/2018/09/06/insomniac-interview-the-tech-behind-marvels-spider-man/): read the actual article for the relationship between anchored webs and swinging movement. Hivez's web geometry and small loader illustration were drawn in code; no game assets were copied.

The earlier edition research remains in [THEME_COLLECTION_REPORT.md](THEME_COLLECTION_REPORT.md) and [THEME_SIGNATURES_REPORT.md](THEME_SIGNATURES_REPORT.md). This update did not repeat that entire research process or claim to test every referenced live website.

## Assets, behaviour and accessibility

All new drawings are original inline SVG paths. There are no new external image hosts, downloaded character assets, runtime dependencies, audio effects or canvas animation loops. SVG gradient/mask/filter identifiers use React `useId` so several scenes can coexist safely. Aurora's blur is confined to its small illustration.

The existing `/assets/hivez-honeycomb-loader.webm` and `src/assets/auth/newbee2.png` remain the source for the original Hivez loading bee. Their source files and the mascot's other assets/controllers were not edited. The bee in the navigation remains the original artwork; theme scenes do not replace it or add another bee mascot.

Loader motion runs only while its view is mounted, intersecting the viewport and the document is visible. The observer and visibility listener are cleaned up on unmount. App reduced motion, operating-system reduced motion/forced colours, high contrast and disabling Theme details produce stationary loader artwork. The original video is paused under those conditions. Empty-state art falls back to the previous icon when Theme details are disabled or high contrast is enabled. Decorative SVGs are hidden from assistive technology, while the real loading label remains an accessible status. No fabricated progress percentage is displayed and responses are not delayed to finish an animation.

The existing action layer remains bounded, short-lived and `pointer-events: none`. Its controls and native cursor retain their behaviour. No backend, environment, authentication configuration, schema or security-rule change was made. No deployment or production-data write was performed.

## Actual verification

The actual repository application was exercised in Chrome at `http://localhost:5173`, with isolated Firebase Auth/Firestore emulators for `demo-hivez-design`. The existing Vite processes were identified as belonging to this repository before testing. When those processes later stopped listening, a fresh server was started directly from this workspace on port 5173 before the final run. Synthetic account/data fixtures remained in the local emulators.

The reproducible script is [scripts/verify-theme-motion.mjs](scripts/verify-theme-motion.mjs). Its final evidence is in [browser-results.json](artifacts/theme-motion/browser-results.json), with screenshots in `artifacts/theme-motion/final/`.

All **6 browser scenario groups passed** in the final run. The checks cover:

1. All 13 actual loader previews, selected-edition identity, running animation time and the original video advancing. Dialog centring and viewport bounds are checked on each opening.
2. Spider-Man's complete web geometry, Aurora's three curtains, their real activation response and transient-effect cleanup.
3. App reduced motion, OS reduced motion, high contrast, Theme details off and pausing the original bee video.
4. A 320 × 680px viewport, both Aurora lighting modes, Escape, close controls and focus restoration.
5. A real delayed local Firestore read: Minecraft's selected loader appeared during the wait and resolved into the themed “Nothing saved yet” view. This was actual application loading, not a fabricated screen or successful cloud write.
6. Typing into the real post composer and its selected-edition focus treatment. No post was published.

Screenshots were visually inspected during refinement. That review corrected the dialog's initial top-left placement, kept a readable full web under Spider-Man's drawing animation, changed the small mask's lenses to white and softened Aurora's hard curtain edges. Desktop and mobile captures were reviewed after those corrections.

### Code checks and limits

- `npm run build`: passed, including the TypeScript project build. Existing Vite large-chunk and tsconfig-path-plugin notices remain.
- `npm run test:settings`: 35 tests passed during this update.
- Focused ESLint for the theme components, registry, loader, feed/profile/saved integrations and browser script: passed.
- `git diff --check`: passed for tracked changes; existing LF/CRLF conversion notices were emitted. No asset changes appear in the Git diff.
- Including Notifications in that lint command finds four existing errors: explicit `any`, synchronous state-in-effect and two empty catch blocks. Running ESLint against the `HEAD` version of that same file reproduced the same four rules. The empty-state integration introduced no additional lint errors. Recorded JSON is in `artifacts/theme-motion/lint-changed.json` and `lint-notifications-baseline.json`.
- Browser console/runtime errors: none in the successful recorded run. One request cancellation for the original honeycomb video was recorded when its preview closed (`net::ERR_ABORTED`); video playback itself was verified before closing.

This is Chrome desktop and viewport-emulation coverage. Physical-device, Safari/Firefox, full production authentication and every backend workflow were not retested for this visual update. Visibility/intersection pause and event cleanup are implemented and code-reviewed; an actual background-tab visibility transition was not part of the browser assertions.

## Files in this revision

| File | Purpose |
| --- | --- |
| `src/theme/webGeometry.ts` | Shared curved web rings and radial strands. |
| `src/theme/signatures.ts` | Updated Spider-Man/Aurora descriptions. |
| `src/components/appearance/ThemeScene.tsx` | Original per-edition SVG loading/empty-state scenes. |
| `src/components/appearance/theme-motion.css` | Loading animation sequences, motion fallbacks, dialog, empty art and composer focus details. |
| `src/components/appearance/ThemeMotionPreview.tsx` | Accessible preview of the real shared loader. |
| `src/components/appearance/ThemeVignette.tsx` | Theme-aware empty-state illustration and original-icon fallback. |
| `src/components/appearance/ThemeArtwork.tsx` | Shared new Spider-Man/Aurora preview artwork. |
| `src/components/appearance/ThemeDetailGlyph.tsx` | Uses the new scenes for the two rebuilt signatures. |
| `src/components/appearance/ThemeExperience.tsx` | Loads the refined motion styling for existing action/arrival effects. |
| `src/components/appearance/ThemeStudio.tsx` | Adds the loader-preview entry point. |
| `src/components/common/HivezLoader.tsx` | Selects theme scenes; preserves original bee video; adds motion/visibility control. |
| `src/components/feed/Feed.tsx` | Empty-feed illustration. |
| `src/pages/SavedPosts/SavedPosts.tsx` | Empty-saved illustration. |
| `src/pages/Notifications/Notifications.tsx` | Empty-notifications illustration. |
| `src/pages/Profile/Profile.tsx` | Empty-profile/tab illustration. |
| `scripts/verify-theme-motion.mjs` | Real browser loading, motion, interaction and responsive checks. |
| `artifacts/theme-motion/` | Actual reference captures, browser results, screenshots and lint evidence. |
| `THEME_SIGNATURES_REPORT.md` | Links the previous milestone to this revision. |
| `THEME_MOTION_REPORT.md` | This report. |

Other previously uncommitted theme work was retained. This file list describes this revision rather than attributing all existing working-tree changes to it.
