# Settings functional audit

Completed 27 October 2026. Scope: Settings and the application behavior controlled by Settings, excluding Appearance and theme testing.

## Result

The oversized welcome illustration, promotional cards and decorative footer were removed. Settings now opens with a compact heading, profile summary and useful category directory. The existing theme variables and Appearance implementation are preserved.

Broken or incomplete connections were repaired: verified email changes, sign-out navigation, saved-location defaults, legacy privacy flags, notification controls, browser push registration, recent sign-in history, and feed ordering based on selected topics/interests.

Final verification: **16 browser scenario groups passed**, **46 focused tests passed**, production build including TypeScript passed, and focused ESLint passed. Browser testing used synthetic accounts and local Firebase emulators; it did not modify live accounts or hosted data.

## Settings coverage

| Area | Implemented behavior and verification |
| --- | --- |
| Overview/navigation | Removed the large bee welcome panel. Search, empty results, Escape, Ctrl+K, category navigation, profile-edit destinations and mobile category selection were checked. |
| Account/profile | Personal information and username controls open the existing profile editor. Actual account status and join date remain visible. |
| Email | Reauthenticates with the current password, sends a verification request using `verifyBeforeUpdateEmail`, and keeps the existing address until verification. The page refreshes account details when focused. The emulator verification action was applied successfully, then the synthetic account's original address was restored. |
| Password | Checks current password, minimum length, confirmation and reuse of the same password. Changes the real emulator credential after reauthentication. Successful change and restoration were verified. Cancelling clears entered passwords. Error and mismatch cases also have focused tests. |
| Account privacy | Public/private settings persist. Saving updates the existing legacy `isPrivate`, `privateAccount` and `accountPrivacy` aliases together, fixing older profiles that remained private after selecting Public. |
| Messages | Everyone, Followers, Following, Mutuals and Nobody are wired to the actual existing permission service. Tests exercised missing, one-way and mutual follow relationships. |
| Mentions/comments | Everyone, Followers and Nobody persist and are respected by the actual permission functions for another user. |
| Discoverability | Turning it off excludes the profile from the actual people-search service; turning it on restores eligibility. |
| Saved location | New working control defaults to off. New posts only inherit saved coordinates when enabled. Clearing or editing a place clears stale coordinates. Browser-created text posts were checked in Firestore with location off and after clearing an auto-filled place. Both stored no coordinates. Manual location selection remains available. |
| Security | Shows the existing sign-in provider and working credential destination. Recent sign-ins now use actual owner-only records, with loading, empty, error and retry states. Records include browser/platform and time; they do not claim to be revocable remote sessions. |
| In-app notifications | Master switch retains individual choices. Likes, comments, ReHives, mentions, follows and messages persist independently. The real notification-creation service was called as a second authenticated emulator user: off suppressed each alert, on created it, and master off suppressed new alerts. Existing notifications are retained. |
| Browser push | Enable, enabled, disable, loading, error, blocked, unsupported and unconfigured states are implemented. Turning off removes this browser's Firestore registration, then attempts FCM token revocation. Existing older browser subscriptions can recover their registration reference without requesting permission or creating a new subscription. Testing limits are described below. |
| Sensitive media | Show, Blur/reveal and Hide were tested on an actual post page using a local image fixture. The caption remains readable. The hidden-media message now points to Content preferences. |
| Topics/interests | Selections persist and contribute a bounded signal to the existing feed-ranking pipeline. Matching posts received a higher ranking score in the browser test. Recency, location, urgency and diversity continue to participate. Unknown labels do not affect ranking. Feed loading also handles failure and offers retry. |
| Accessibility | Reduce motion, high contrast and Small/Default/Large text sizes were exercised from Accessibility. Root text sizes changed to 14/16/18px as expected, and choices survived reload. Appearance was not opened. |
| Language | Only the implemented English (US) language is offered. Selecting it correctly resets an unsupported legacy language preference. |
| Data | Export downloaded a valid versioned, account-owned backup. Invalid JSON was rejected. Cache cancel preserved the cache; confirmed clearing removed only the map cache and retained user data. Existing restore implementation was preserved; backup parsing/restore tests passed in the focused suite. The earlier full browser restore evidence remains in `ACCOUNT_BACKUP_REPORT.md` and `artifacts/account-backup/`. |
| Saved posts/activity | Existing Settings aliases resolve to `/saved` and `/activity`. |
| Account access | Keeps a real sign-out action with confirmation and cancellation. Successful sign-out now navigates to Login instead of leaving the signed-out user on an unavailable Settings route. The account remains in Firestore. |

## Removed inactive controls

The prior phone-number placeholder, two-factor/passkey placeholders, device-management placeholder, unavailable Email/SMS notification channels, duplicated Tags/Mentions control, and unavailable Hindi/Tamil choices were removed. Nonfunctional account-deletion/deactivation cards were replaced with an accurate Account access page. The existing `/settings/delete` URL is retained for compatibility.

These capabilities were **not implemented** as part of this audit. In particular, Hivez still has no account deletion/deactivation workflow or additional display-language translations. Settings explains the account-access limitation rather than offering a button that cannot work.

## Browser evidence

The browser used the actual React application and Firebase clients with Auth and Firestore redirected to local emulators for `demo-hivez-design`. The emulator rules matched the repository's current `firestore.rules`. External production service access was blocked by the existing test harness.

Initial testing reused the repository's development server on port 5173. Intermittent development reloads disrupted navigation during the long audit. The final runs used a separate Vite instance on **5175**, from the same repository, with HMR disabled and an isolated dependency cache. The user's original server was left running.

- `scripts/verify-settings-functional.mjs`: **11 groups passed**. Results: [results.json](artifacts/settings-functional/results.json).
- `scripts/verify-settings-consumers.mjs`: **5 groups passed**. Results: [consumer-results.json](artifacts/settings-functional/consumer-results.json).
- All ten non-Appearance Settings sections were checked at **320, 390, 768 and 1440px** widths, with no document-level horizontal overflow.
- Final page-event captures recorded **zero page errors and zero console warnings/errors**. The Vite terminal additionally forwarded two transient Firestore Listen/Write transport warnings during navigation; the persisted-state checks still passed.
- Network evidence includes 43 aborted Firestore listener/write streams during navigation and teardown. These were `net::ERR_ABORTED`; they are not represented as failed saves or as a completely empty network-error log.
- Successful screenshots were visually inspected, including the compact desktop/mobile overview, mobile privacy controls, sensitive-media hiding and the browser-blocked push state.

Selected screenshots:

- [Desktop overview](artifacts/settings-functional/overview-desktop.png)
- [Mobile overview](artifacts/settings-functional/overview-mobile.png)
- [Mobile privacy](artifacts/settings-functional/privacy-mobile.png)
- [Pending email verification](artifacts/settings-functional/email-verification.png)
- [Security and sign-in history](artifacts/settings-functional/security-desktop.png)
- [Push blocked by the browser](artifacts/settings-functional/push-browser-blocked.png)
- [Sensitive media hidden](artifacts/settings-functional/sensitive-media-hidden.png)
- [Data controls](artifacts/settings-functional/data-desktop.png)

### Push testing boundary

Native Chrome notification permissions were exercised in granted and denied states. The permission request's denial was handled by the actual UI. The successful registration test replaced **only FCM transport**—service-worker registration/token acquisition/revocation—with a synthetic token; real Firebase Auth, owner-protected Firestore writes, persistence and deletion remained active.

This verifies the Settings controls and registration lifecycle. It does **not** establish real delivery from Firebase Cloud Messaging, delivery on a physical phone, or migration of an existing production browser subscription. Live FCM delivery still depends on the deployed VAPID configuration, service worker, provider and browser permission. Per-activity preferences govern in-app alerts; push delivery is controlled separately per browser, as the UI now states.

## Build and focused tests

| Check | Result |
| --- | --- |
| `npm run build` (`tsc -b && vite build`) | Passed, exit 0. TypeScript completed successfully; 3,678 modules transformed. |
| Focused Vitest run | 2 files passed; **46 tests passed, 11 excluded**. Appearance/theme suites were intentionally excluded. |
| Focused ESLint on changed application TS/TSX and Settings tests | Passed, exit 0, no warnings/errors. This is not a claim that repository-wide lint was run. |
| `git diff --check` | Passed, exit 0. Git printed line-ending normalization notices. |

Focused test command:

```powershell
npx vitest run --config tests/settings.vitest.config.mjs --testNamePattern '^(Settings workspace(?!.*appearance)|Isolated persistence and recovery|Portable account backups|Operational settings)'
```

The production build reports large JavaScript chunks and notices concerning the existing `vite-tsconfig-paths` plugin. They do not fail the build. No dependency was added to the application for this task.

## Files changed for this audit

| File | Purpose |
| --- | --- |
| `src/pages/Settings/Settings.tsx` | Compact overview; remove inactive rows; credential, notification, privacy, language and sign-out fixes; integrate operational controls. |
| `src/pages/Settings/settings.css` | Remove obsolete welcome artwork styles; compact layout; sign-in and feedback styling. |
| `src/components/settings/SignInActivity.tsx` | New actual sign-in history UI. |
| `src/components/settings/PushNotificationControl.tsx` | New browser push status, enable/disable and recovery UI. |
| `src/services/signInHistory.ts` | Record successful sign-ins and subscribe to the latest 12 records. |
| `src/services/auth.ts` | Record optional sign-in history without blocking successful authentication. |
| `src/services/pushNotifications.ts` | Browser registration state, legacy subscription lookup, actionable errors and registration removal. |
| `src/services/notifications.ts` | Apply master and individual in-app alert preferences. |
| `src/services/privacy.ts` | Saved-location preference/default and consistent legacy privacy aliases. |
| `src/services/contentPreferences.ts` | New bounded topic/interest matching signal. |
| `src/services/feedRanking.ts` | Carry explicit preferences through the existing ranking pipeline. |
| `src/components/feed/Feed.tsx` | Reload ranking context when preferences change, reuse the loaded context and show recoverable load errors. |
| `src/components/feed/MediaGrid.tsx` | Correct the destination named in hidden-media guidance. |
| `src/pages/Create/Create.tsx` | Respect saved-location preference and clear stale coordinates when a place is edited. |
| `src/components/layout/MainLayout.tsx` | Update the Settings subpage title to Account access. |
| `tests/settings.test.tsx` | Operational regressions, validation, persistence and failed-save behavior. |
| `tests/browser/app-session.mjs` | Optional preference-preserving reloads and context setup for isolated consumer tests; existing defaults retained. |
| `scripts/verify-settings-functional.mjs` | Reproducible non-Appearance Settings browser audit. |
| `scripts/verify-settings-consumers.mjs` | Reproducible checks of actual consumers, credentials and external-service boundaries. |
| `artifacts/settings-functional/` | Successful screenshots and machine-readable browser results. |
| `SETTINGS_FUNCTIONAL_AUDIT.md` | This report. |

Earlier uncommitted theme, favicon, loader and account-backup work was preserved. No Firebase rules, environment files, authentication configuration or deployed backend were changed, and nothing was deployed or pushed.
