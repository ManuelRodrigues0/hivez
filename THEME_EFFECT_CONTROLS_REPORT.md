# Hivez: Batman tap, default loader and individual effect controls

Implemented October 26, 2026. This revision preserves the existing edition palettes and other loaders.

## Implemented experience

**Batman tap signature — “A whisper over Gotham”.** A small bat unfolds its wings, makes a quick upward glide and leaves two thin echo arcs. It lasts approximately one second and cleans up with the existing bounded action-effect system. Only Batman's tap response changed: the skyline/Bat-Signal loader, route-arrival signal and static edition artwork retain their earlier drawings. The tap drawing is a separate component so it cannot inadvertently replace those other states.

**Default Hivez loader — “Neighbourhood connections”.** Six small nodes send staggered connecting threads toward the existing Hivez brand mark. Fine halos and a restrained centre pulse communicate people gathering around a shared place. It uses the current off-white/forest palette in light mode and ink/yellow in dark mode. This replaces the old honeycomb bee video in the shared loader; the original video and all mascot source assets remain intact in the repository. The navigation bee and other mascot controllers were not modified.

**Settings → Appearance → At your pace** now has six independent controls, initially on:

| Control | On | Off |
| --- | --- | --- |
| Tap signatures | Selected edition's response on button/link activation. | No tap decoration; actions still execute normally. |
| Page arrivals | Selected edition's short route-arrival detail. | No arrival overlay. |
| Themed loaders | Selected edition's loading illustration/animation. | Simple, still dots and the real accessible loading label. |
| Empty-state artwork | Edition illustrations in empty feed, saved-post, profile and notification states. | Previous functional icons and existing explanatory text. |
| Interface accents | Extra navigation marks, button details, sidebar art and composer edges. | Those extra decorations are removed; the selected colour palette remains. |
| Colour transitions | Existing circular reveal when the header switches light/dark mode. | Mode changes immediately, without the reveal. |

The existing **Theme details** switch is a master pause. It temporarily disables all six extras without overwriting their individual choices. The controls explain this relationship and become disabled while the master is off. Their values apply across editions and persist on this device under `hivez-theme-effects`. Old installations default to enabled; corrupt JSON, unexpected types and unknown keys recover to valid preferences. Existing reduced-motion, forced-colour and high-contrast safeguards still take priority over enabled visual effects.

The loader preview uses these real preferences. It does not secretly force an effect on when that effect is disabled. Loading feedback remains present even when every extra is paused. No fabricated progress percentage, added loading delay or simulated successful action was introduced.

## References actually studied

- [Awwwards — Woset animated loading logo](https://www.awwwards.com/inspiration/woset-animated-loading-logo): opened and scrolled in Chrome. The embedded loading study was actually playing (recorded playback time approximately 2.2 seconds). The useful principle was making a compact branded mark carry the loading identity. Hivez's connection geometry and timing are original; Woset artwork and animation were not copied. The full external Woset website was not tested.
- [DC — Batman's official character profile](https://www.dc.com/characters/batman): opened and scrolled in Chrome, and read through web browsing. Its cape/wing silhouette and rooftop/night character informed a quick gliding response, while retaining the existing signal for loading and arrival. No DC image was downloaded for the application.

Captured reference pages and actual navigation results are in [research/results.json](artifacts/theme-controls/research/results.json). Awwwards' text-fetch tool failed for the Woset presentation; the subsequent actual Chrome visit returned HTTP 200 and succeeded. All new application art is code-native SVG, so no external asset host or runtime dependency was added.

## Verification story and evidence

**Story:** a person opens Appearance, independently changes effect preferences, reloads or changes edition, and sees only the enabled effects while real controls and loading feedback remain usable. Preferences flow from the labelled switches → ThemeContext → local device storage/root styling → effect, loader and illustration components. There is no new backend endpoint in this story.

Testing ran against the actual repository app at `http://localhost:5173`, using isolated Firebase Auth/Firestore emulators for `demo-hivez-design`. Synthetic test accounts and social writes stayed in those local emulators. A Vite server was started from this workspace after checking the available ports. No production data, authentication configuration, backend logic or deployment was changed.

[scripts/verify-theme-controls.mjs](scripts/verify-theme-controls.mjs) passed **8 browser scenario groups**:

1. New Batman tap drawing animates and cleans up; its arrival uses the existing signal and its loader uses the existing skyline/signal scene.
2. New Hivez loader animates in both light and dark, contains the six nodes and no longer mounts a video.
3. Taps and arrivals switch independently. Real like/unlike actions still update through the local Firestore application flow with taps off and on; the test restores the initial like state.
4. Themed loaders off removes SVG decoration while preserving the status label and still indicator; switching it back on restores the selected scene.
5. Empty-state artwork and interface accents switch off without removing “Nothing saved yet”, the original fallback or the selected Batman palette. Computed navigation pseudo-element/sidebar-art styles were checked.
6. Colour transitions off changes mode without calling the browser View Transitions API or creating an active fallback wipe; switching them on restores the native transition call.
7. Master pause, individual choices, reload persistence and an edition change to Minecraft retain the intended choices.
8. 390px mobile layout, genuine emulated touchscreen activation, keyboard Space toggles/focus and both app/OS reduced-motion behaviour remain usable.

The successful recorded run has **no browser runtime errors, console warnings/errors, blocked requests or failed requests**. Evidence: [browser-results.json](artifacts/theme-controls/browser-results.json), screenshots in `artifacts/theme-controls/final/`. Light/dark loader, desktop/mobile Batman activation and the mobile controls were visually inspected after the run.

Additional checks:

- `npm run test:settings`: **39 passed**, including independent preferences, master-pause retention and recovery from damaged storage.
- `npm run build`: **passed**, including TypeScript compilation. Vite's existing large-chunk and tsconfig-path-plugin notices remain.
- Focused ESLint for ThemeContext, all appearance components, shared loader, theme registry, Settings, settings tests and both relevant browser scripts: **passed**.
- The updated earlier motion suite also passed **6 scenario groups**, covering all 13 loaders, Spider-Man/Aurora signatures, stationary fallbacks, 320px layout, an actual delayed local Firestore read and normal composer input. Its fresh results are in [regression/browser-results.json](artifacts/theme-controls/regression/browser-results.json); earlier milestone evidence was preserved.
- `git diff --check`: **passed** with existing LF/CRLF conversion notices. No source-asset changes appear in the Git diff.

This is Chrome desktop and viewport/touch-emulation evidence. A physical phone, Safari/Firefox and production authentication/backend workflows were not retested for this visual/preference change. Other compact operation-spinner icons retain their previous behaviour; the loader setting controls the shared themed loader rather than hiding essential asynchronous feedback.

## Files changed in this revision

| File | Purpose |
| --- | --- |
| `src/theme/effects.ts` | Typed control catalogue, defaults and validated stored preferences. |
| `src/context/ThemeContext.tsx` | Independent persistent effect choices, accent styling flag and transition preference. |
| `src/components/appearance/BatmanTapSignature.tsx` | Original wingbeat/echo drawing used only for taps. |
| `src/components/appearance/HivezConnectionLoader.tsx` | Original node/thread loader using the existing Hivez brand geometry. |
| `src/components/common/HivezLoader.tsx` | Replaces default video with connection art; adds undecorated loading fallback. |
| `src/components/appearance/ThemeExperience.tsx` | Separates tap and arrival mounting/cleanup and selects Batman's new tap art. |
| `src/components/appearance/ThemeStudio.tsx` | Signature demo respects the separate tap preference. |
| `src/components/appearance/ThemeMotionPreview.tsx` | Explains and previews the current loader preference. |
| `src/components/appearance/ThemeVignette.tsx` | Respects the separate illustration preference. |
| `src/components/appearance/theme-motion.css` | Connection/wingbeat animations, simple loading status and independently gated composer accents. |
| `src/components/appearance/theme-signatures.css` | Independently gates decorative interface details. |
| `src/styles/appearance.css` | Independently gates edition art and extra button/navigation details. |
| `src/theme/signatures.ts` | Revised Batman tap description. |
| `src/pages/Settings/Settings.tsx` | Six labelled switches and master-pause explanation. |
| `tests/settings.test.tsx` | Preference persistence, independent state and invalid-storage checks. |
| `scripts/verify-theme-controls.mjs` | Actual browser verification for this revision. |
| `scripts/verify-theme-motion.mjs` | Updates earlier loader checks for the new SVG default rather than the removed video usage. |
| `artifacts/theme-controls/` | Research, screenshots and actual browser results. |
| `THEME_MOTION_REPORT.md` | Links the earlier loader milestone to this refinement. |
| `THEME_EFFECT_CONTROLS_REPORT.md` | This report. |

All earlier unrelated working-tree changes were retained. No original bee artwork, animation file, environment file or Firebase rule was edited.
