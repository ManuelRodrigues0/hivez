# Hivez Original: quieter arrivals and a new tap signature

Implemented 27 October 2026.

## Changes

The recurring corner hexagon graphic is no longer mounted for Hivez Original. This applies through the shared theme layer on every route that uses it, including the feed, profile, Settings and composer. The optional thin arrival trace remains controlled by the existing Page arrivals switch. Other editions retain their existing arrival artwork.

The original tap effect is now **Good goes around**: a small warm spark draws a fine, curved flight loop and three pollen dots drift outward. The response lasts 800ms, with a 100px desktop frame and an 86px mobile frame. The visible drawing is smaller than its frame. It uses the current edition palette, so light mode uses forest ink and muted gold, while dark mode uses the existing yellow accents.

The response starts at the actual tap/click position; keyboard activation uses the control's centre. It reuses the existing bounded effect layer and animation-end cleanup. The layer cannot intercept clicks, and it remains subject to Tap signatures, Theme details, reduced-motion and high-contrast safeguards. No bee artwork, mascot controller, loader, palette or backend configuration was changed.

## References actually studied

- [Awwwards: ART+TECH Report 2023 download-button interaction](https://www.awwwards.com/inspiration/download-button-interaction-art-tech-report-2023): opened in Chrome, HTTP 200. The embedded presentation played; recorded playback time was about 2.43 seconds. The useful principle was a compact, deliberate visual response around an action. No artwork or button implementation was copied.
- [Codrops: Subtle Click Feedback Effects](https://tympanus.net/codrops/2015/02/11/subtle-click-feedback-effects/): read the original article and its implementation discussion through web browsing. Its action-centred, brief feedback principle informed the timing and positioning. The [demo](https://tympanus.net/Development/ClickEffects/) was also opened in Chrome, but the intended button selector did not resolve; no successful demo interaction is claimed.

The flight curve and pollen SVG were authored for Hivez. No images, remote assets or runtime dependencies were added. Research evidence: [research/results.json](artifacts/hivez-tap/research/results.json).

## Verification

The actual application was tested in Chrome at `localhost:5175`, using the existing isolated Vite configuration and local Auth/Firestore emulators. Test accounts and post activity were synthetic; live data was not changed.

All **five browser groups passed**:

1. No corner glyph/old hexagon markup on home, profile, Settings, composer and saved posts, with arrivals enabled.
2. New flight visibly progresses, cleans up, and accompanies a real like plus keyboard unlike.
3. The gallery demo uses the same response in light/dark mode and at a 390px touch viewport; no horizontal document overflow.
4. Tap and arrival switches remain independent; master pause and reduced motion suppress effects.
5. Batman retains its existing arrival signal and separate wingbeat tap effect.

Screenshots were visually reviewed. Animation was sampled at 230ms for the still captures, then resumed to verify cleanup.

- [Feed with the corner graphic removed](artifacts/hivez-tap/home-without-corner-hexagons.png)
- [Light-mode tap](artifacts/hivez-tap/tap-light.png)
- [Dark-mode tap](artifacts/hivez-tap/tap-dark.png)
- [Mobile tap](artifacts/hivez-tap/tap-mobile.png)
- [Machine-readable browser results](artifacts/hivez-tap/results.json)

No page runtime exceptions were captured. The console did contain an HTTP 400 resource entry, a Firestore emulator Listen transport warning, and an error from the harness blocking Google's external connectivity-check GIF. These remain recorded in the evidence; the console is not claimed to be empty. The tested post actions and preference controls passed.

| Check | Result |
| --- | --- |
| `npm run build` (`tsc -b && vite build`) | Passed; TypeScript completed successfully. |
| `npx vitest run --config tests/settings.vitest.config.mjs` | 57 tests passed, 2 test files. |
| Focused ESLint on the changed TS/TSX source | Passed, no warnings/errors. |
| `git diff --check` | Passed; Git printed existing line-ending normalization notices. |

The build still reports large chunks and notices about the existing `vite-tsconfig-paths` plugin. It completed successfully. No production deployment was performed.

## Files changed

- `src/components/appearance/HivezTapSignature.tsx`: new original SVG response.
- `src/components/appearance/hivez-tap.css`: scoped motion, dimensions and timing.
- `src/components/appearance/ThemeDetailGlyph.tsx`: use the new response and remove the old hexagon drawing.
- `src/components/appearance/ThemeExperience.tsx`: omit Hivez's corner-arrival glyph and place its taps at the actual input origin.
- `src/components/appearance/theme-signatures.css`: remove the unused hexagon animation.
- `src/theme/signatures.ts`: update Hivez Original's signature name and description in Appearance.
- `scripts/verify-hivez-tap.mjs`: repeatable focused browser verification.
- `artifacts/hivez-tap/`: screenshots, reference observations and test results.
- `HIVEZ_ORIGINAL_TAP_REPORT.md`: this report.

Existing uncommitted work was preserved. The original development server remains available on port 5173.
