# Hivez theme signatures and Minecraft

Latest refinement: [theme motion and loading experiences](THEME_MOTION_REPORT.md) rebuilds Spider-Man/Aurora and adds edition-specific loaders, empty-state art and composer details.

Implemented October 26, 2026. Open **Settings → Appearance**. The previously delivered palettes are preserved; Minecraft adds the thirteenth edition, bringing the collection to **26 light/dark palettes**.

## The signature of each edition

| Edition | Action response | Extra interface detail / arrival |
| --- | --- | --- |
| Hivez original | A small connected honeycomb draws around an action. | Hexagonal navigation accents and a honeycomb arrival trace. |
| Spider-Man | A web sketches out from the activation point. | Comic-like button depth, diamond/web navigation marks and a double web-line arrival. |
| Hello Kitty | A ribbon settles while a few hearts float outward. | Ribbon navigation marks, stationery-style button corners and a stitched ribbon trace. |
| Batman | A small projected signal sweeps gently into place. | Architectural button edges, a quiet navigation spotlight, triangular signal marks and a night-signal arrival. |
| Kuromi | A moon tilts as small stars wink around it. | Star navigation details, asymmetric button corners and a lunar arrival. |
| The Matrix | Short columns of code descend and disappear. | Terminal-style micro labels, `>_` navigation marks, outlined controls and a short header scan. |
| Minecraft | Small voxel blocks assemble and separate in stepped motion. | Original voxel terrain, grass-edged selected navigation, bevelled block controls, square panel details and a pixel-style bottom-nav selection. |
| Aurora | Mint and violet ribbons unfurl. | Fine gradient accents and a short northern-light sweep near the header. |
| Matcha | A small botanical sprout unfolds. | Leaf navigation details and a slower, gentle button lift. |
| Ocean | Three light ripples expand and fade. | Wave navigation marks, flowing button corners and a passing wave trace. |
| Terracotta | A small sun and its rays open outward. | Sun-ring marks, pressed-clay button depth and a warm horizon trace. |
| Lavender | A geometric flower opens petal by petal. | Petal-style navigation/button details and a flowering arrival. |
| Espresso | Three fine curls of steam rise above a coffee ring. | Coffee-ring navigation marks, letterpress-style button depth and a fine dashed arrival trace. |

These are intentionally short responses in the actual workspace. They accompany button/link activation, keyboard activation and navigation; they do not replace native interactions or imply that an asynchronous write has succeeded. Typing in a field does not trigger effects.

Each edition has a **Signature detail** description and a **Try it** button in Appearance. A preview can demonstrate another edition's response before applying its palette. The **Theme details** switch turns the added interaction system and extra control styling on or off, and saves that choice on the device.

Minecraft's original artwork uses code-native vector terrain and cubes. Its daylight palette pairs grass green with warm earth; its dark palette uses forest stone and lighter green accents. Photos, video, normal body typography and the original Hivez bee retain their existing rendering.

## Research actually performed

Research evidence is in `artifacts/theme-signatures/research/`.

- [Awwwards microinteractions collection](https://www.awwwards.com/websites/microinteractions/): opened in Chrome, scrolled and captured. The principle carried into Hivez is that small responses should give controls a distinct personality without making content wait.
- [RANGE RAK interaction presentation](https://www.awwwards.com/inspiration/interactive-homepage-range-rak): actual Awwwards presentation opened, scrolled and captured. This was a presentation study; no claim is made that the complete live RANGE RAK site was tested.
- [Microinteractions by Juan Di Nella](https://microinteractions.dev/): opened and scrolled the live studies and hovered the Work navigation link. The short timing, focus-aware controls and bounded response informed the implementation. Its source was not copied.
- [Kuromi — Sanrio](https://www.sanrio.com/collections/kuromi): actual collection page opened and captured; studied the dark/pink contrast and playful night character. Hivez uses its own vector moon/star treatment.
- [Minecraft official site](https://www.minecraft.net/en-us): official text contents were retrieved through web browsing. Chrome encountered an HTTP/2 error; a retry with HTTP/2 disabled and a second official `/about-minecraft` URL both timed out. A successful live visual inspection of Minecraft's site is **not** claimed. The original voxel artwork and bevelled controls draw on the familiar block-building language without downloading official textures or character assets.
- The previous primary Spider-Man, DC and Sanrio research remains recorded in `THEME_COLLECTION_REPORT.md`.

## Implementation and safeguards

`ThemeExperience` mounts once in a shared workspace shell. Its active instance is replaced when the route, edition or mode changes, which removes its previous event handlers and transient effects. It observes activation in the current workspace, and leaves the action's handlers, default behaviour, cursor and focus intact.

Effects use original SVG and finite CSS animations. There is no animation frame loop, pointer-following listener, canvas, external effect library, audio, or per-frame React state update. Action responses are throttled to one per 150ms and capped at three active responses. An animation-end handler removes each response after about 1.25 seconds. Position bounds account for the desktop/mobile effect dimensions; the effects layer is clipped to the viewport and uses `pointer-events: none` throughout.

The edition's current light/dark palette is reused. Standalone screens can supply their actual forced-dark mode. Decoration is hidden from assistive technology. Reduced motion, the operating system's motion preference, forced colours and high contrast suppress the animated layer. The demo control follows the same operating-system preference contract. Theme details can also be disabled independently while retaining the selected palette.

The root theme registry, existing public palettes, original bee, post services, Firebase configuration and backend rules retain their prior responsibilities. No hosted data or deployment was changed.

## Actual verification

Testing used the actual repository application at **http://localhost:5173** in Chrome, with isolated Auth/Firestore emulators for `demo-hivez-design`. Both existing Vite processes (5173 and 5174) were identified as running this repository. Synthetic fixtures stayed in the local emulators.

The new browser script is `scripts/verify-theme-signatures.mjs`; final results are in `artifacts/theme-signatures/browser-results.json` and screenshots in its `final/` directory. It checks:

1. All thirteen editions have distinct action drawings, working Try it controls and route-arrival effects. Each was opened, activated, observed and captured.
2. Effects clean up, stay inside the viewport and permit real like/unlike actions against the emulator. Navigation controls remain usable.
3. Theme details can be disabled, and the off preference survives reload.
4. App reduced motion, OS reduced motion, forced colours and high contrast suppress effects. The demo control becomes unavailable under the same system preference.
5. A keyboard-triggered demo retains focus. Text entered into the real post composer remains editable and does not trigger decoration.
6. Minecraft's actual light/dark UI and its 320, 390 and 768px layouts fit the viewport after responsive layout settles.
7. A separate Chrome context with touch emulation triggers and cleans up Minecraft's action response using a genuine touchscreen tap.

Iterations corrected effect bounds to use the rendered desktop/mobile dimensions, aligned demo availability with system motion preferences, and made test setup preserve its intended motion setting across test navigations. Earlier captures and failures remain separate from final evidence.

The updated base collection script (`scripts/verify-theme-collection.mjs`) also passed **11 scenarios**: all **26 palettes / 156 measured foreground-background pairs**, 13-edition selection, preview cancellation, mode and edition persistence, real themed input/social controls, System mode, keyboard behaviour, responsive layouts, high contrast and fallback/native theme transitions. Results are in `artifacts/theme-collection/browser-results.json`. Palette contrast checks do not constitute a complete accessibility audit.

Code checks:

- `npm run build`: passed, including TypeScript compilation.
- `npm run test:settings`: **35 passed**, including Minecraft mode/persistence and the Theme details preference.
- Focused ESLint: passed for the theme components/hooks/configuration, integration files and verification scripts.
- `git diff --check`: passed for tracked edits, with Git's existing LF/CRLF conversion notices.

Vite's existing large-chunk and tsconfig-path-plugin notices remain. No runtime dependency was added. This is Chrome desktop and viewport/touch emulation coverage; physical-device and cross-browser verification is not claimed. Full authentication, all posting workflows and production data writes were not retested for this visual change.

## Files involved in this update

| File | Purpose |
| --- | --- |
| `src/theme/themes.ts` | Adds Minecraft and its paired palettes; retains the existing editions. |
| `src/theme/signatures.ts` | Typed catalogue of the thirteen signature experiences. |
| `src/context/ThemeContext.tsx` | Persists the Theme details preference and exposes it to the workspace. |
| `src/components/appearance/ThemeArtwork.tsx` | Original Minecraft voxel artwork. |
| `src/components/appearance/ThemeDetailGlyph.tsx` | Original animated SVG responses for all thirteen editions. |
| `src/components/appearance/ThemeExperience.tsx` | Workspace activation/arrival layer, effect bounds and cleanup. |
| `src/components/appearance/useMotionPreference.ts` | Consistent live system-motion/forced-colour preference for playback and demos. |
| `src/components/appearance/theme-signatures.css` | Finite animations and distinct control/navigation treatments. |
| `src/components/appearance/ThemeStudio.tsx` | Signature descriptions, Try it controls and catalogue labels. |
| `src/components/appearance/theme-studio.css` | Responsive signature showcase styling. |
| `src/components/layout/MainLayout.tsx` | Mounts the shared experience in the main workspace. |
| `src/components/layout/WorkspaceFrame.tsx` | Mounts the experience in standalone workspace screens. |
| `src/pages/Settings/Settings.tsx` | Theme details preference. |
| `tests/settings.test.tsx` | Minecraft and signature-preference persistence check. |
| `tests/browser/app-session.mjs` | Optional touch and motion settings for isolated browser sessions. |
| `scripts/verify-theme-signatures.mjs` | Browser/effect/touch verification. |
| `scripts/verify-theme-collection.mjs` | Updates the collection regression checks for 13 editions / 26 palettes. |
| `artifacts/theme-signatures/` | Recorded references, screenshots and browser results. |
| `THEME_COLLECTION_REPORT.md` | Links the initial collection milestone to this update. |
| `THEME_SIGNATURES_REPORT.md` | This implementation and verification report. |
