# Hivez Website and Design Audit

**Audit date:** 17 December 2026

**Workspace:** `D:\hivez.worktrees\pasted-text-1`

**Method:** Read-only source review, production build, ESLint, existing Vitest suites, authenticated browser sessions against local Firebase emulators with synthetic data, and route/viewport checks. The report file itself is the only audit deliverable added; no product source was changed during this audit.

## Executive summary

The checked app routes render without horizontal overflow at the audited sizes, and the checked mobile layouts keep their composers and dialogs within the viewport. The focused chat, comment, and civic flows work with local synthetic data. The production build succeeds.

There is one significant runtime issue in the Admin area: its broad post-list reads fail Firestore authorization in the emulator, even after the test account has the canonical `role: "admin"`. The dashboard’s stats promise has no rejection handler, and the Posts/Hives pages rely on the failed listener to clear their loading states, so those views can remain loading. The whole-repository linter also remains substantially red, and three existing post-action tests fail because their Firestore mock omits `getDoc`.

## 1. Route, layout, and visual checks

The repository’s authenticated workspace audit exercised **131 route/viewport/theme states**:

| Theme | Viewports | Result |
| --- | --- | --- |
| Light | 1440, 390 px across the core, settings, admin, post, and not-found routes | No horizontal overflow, overlap, or HTTP error state recorded |
| Dark | 1440, 390 px across the primary app routes | No horizontal overflow, overlap, or HTTP error state recorded |
| Light breakpoint checks | 320, 768, 1024 px across Feed, Profile, Volunteering, Settings, Chats, Admin Users; plus Settings with Updates open at 1024 px | No horizontal overflow or panel overlap recorded |

Visual inspection also covered the landing page, a mobile chat thread, the comments sheet, and the civic complaint steps. At 390×844, the chat composer bottom aligned with the bottom-navigation top (776 px), leaving no gap or overlap. The comments sheet, civic dialog, and help sheet remained inside the mobile viewport. The help sheet opened with the relevant Comments instructions and closed via Escape.

The route audit’s `axe` field was **not populated**: `HIVEZ_AXE_PATH` was not configured, so the script skipped axe-core. This is not evidence of zero accessibility violations. The brief references three supplied mobile screenshots, but none were present in the attachment used for this task; they could not be compared as a before-state.

## 2. Confirmed findings

### High — Admin post reads fail Firestore authorization

**Affected routes:** `/admin`, `/admin/posts`, `/admin/hives`
**Observed result:** Firestore snapshot/list errors in both themes:

> `Property uid is undefined on object. for 'list' @ L286, false for 'list' @ L484`

The error is raised through the post list rule at `firestore.rules`’s `canReadPostData` list branch. I reproduced it in the Auth/Firestore emulator with a test account whose profile had `role: "admin"` and three public post documents that each had a `uid`. The Admin UI’s `checkIsAdmin` and the security-rule admin predicate are therefore not sufficient to make these broad post-list queries succeed in this environment. The exact rule-evaluation cause still needs a targeted rules/query test.

The impact is visible in the code: `AdminDashboard` calls `getDashboardStats().then(...)` without a rejection handler, so a failed `posts` read can leave its loading state set; `AdminPosts` and `AdminHives` clear loading from the posts listener callback and do not provide an error state. This can strand those views instead of explaining that data could not be loaded.

**Recommended follow-up:** add emulator rules tests for a role-admin collection query and for non-admin public-post queries; then make the admin authorization branch safe for absent fields and ensure admin data-load failures render retryable errors. Do not loosen public read rules to work around this.

### Medium — Full-repository lint is failing

`npm run lint` reports **205 errors and 1 warning across 18 files**. Main rule groups:

| Rule | Errors |
| --- | ---: |
| `no-irregular-whitespace` | 123 |
| `@typescript-eslint/no-explicit-any` | 70 |
| `react-hooks/set-state-in-effect` | 4 |
| `no-empty` | 2 |
| `react-refresh/only-export-components` | 2 |
| `no-control-regex` | 2 |
| `no-useless-assignment` | 1 |
| `react-hooks/refs` | 1 |

The largest concentration is in `src/context/LoadingContext.tsx` (124 diagnostics), followed by `src/types/volunteering.ts` and `src/components/admin/AdminPages.tsx`. A targeted lint pass over the feature files changed for the Hivez refinement completed without errors. The whole-repository lint debt remains outside that focused pass.

### Medium — Three existing post-action tests fail on a missing mock

`npx vitest run --config tests/post-actions.vitest.config.mjs` reports **2 passed, 3 failed**. The failures all stop at `dmSharing.ts` calling Firestore `getDoc`; `tests/post-actions.test.ts`’s `firebase/firestore` mock does not define that export. `getDoc` is already used in the committed `src/services/dmSharing.ts`, so this is a test-fixture gap rather than a failure observed in the exercised browser flow. The mock should be extended before treating those three cases as meaningful product regressions.

### Low — Redundant locality in the civic form

When a group’s free-text location is just its city (for example `Mumbai`) and the structured location also supplies `City: Mumbai`, the first civic step shows `Mumbai` in both the area field and city field. The prepared complaint normalizes duplicate location components and was verified to produce `Test Road, Mumbai, Maharashtra, India` when given a street/area, so this is a form clarity issue rather than incorrect submitted text. Consider leaving the area blank when it exactly duplicates the city.

### Low — Admin “System Status” is illustrative, not live

`AdminDashboard` displays green “Operational/Connected/Active” values for API, Database, Storage, and Auth as hard-coded content. These indicators are not health checks and may mislead administrators during an outage. Label them as illustrative or replace them with real health probes before presenting them as system status.

## 3. Feature interaction checks

### Chat

- Authenticated emulator session opened a direct conversation and sent a message.
- At 390×844, composer bottom and navigation top aligned at 776 px.
- Ultra Bee’s existing welcome thread rendered in the emulator.

### Comments

- Emulator/browser flow added a top-level comment, liked it, replied to it, expanded the nested reply, reported the reply, deleted the user’s own reply, and closed the sheet.
- The final run reported no application page errors. Some external requests were intentionally blocked by the browser test harness.
- The dedicated comments suite passes **4 tests** covering top-level/reply writes, reply expansion, older-page loading, and close animation state.

### Civic complaint

- The volunteering group linked to a waste issue opened the complaint workflow with category/location context.
- The workflow selected BMC for the confirmed Mumbai route, prepared a deduplicated location and complaint text, required consent, and requested the official portal in a new tab.
- A user-entered reference was stored in private history. Opt-in group activity displayed `external_handoff_started` without a user ID or complaint description.
- No government API or actual government submission was simulated. The test harness blocks the external portal; Hivez correctly retains an honest external-handoff status.
- The civic routing suite passes **6 tests**, including legacy Hivez category normalization and unsupported-category refusal.

## 4. Build and test results

| Check | Result |
| --- | --- |
| `npm run build` | Passed; Vite warns that some existing chunks exceed 500 kB |
| `npm run test:settings` | 57 passed |
| Vitest `feed-actions.vitest.config.mjs` | 2 passed |
| Vitest `profile.vitest.config.mjs` | 8 passed |
| Vitest `comments.vitest.config.mjs` | 4 passed |
| Vitest `civic.vitest.config.mjs` | 6 passed |
| Vitest `post-actions.vitest.config.mjs` | 2 passed, 3 failed due the missing `getDoc` mock described above |
| `git diff --check` | Passed |
| Global font/copy scan | No cursive/script declarations, italic CSS, or targeted filler slogans found |

`npm ci` also reported 48 dependency advisories (20 moderate, 24 high, 4 critical). Dependencies were not changed as part of this audit.

## 5. Overall assessment

The checked public and member-facing routes are visually stable across the tested breakpoints, and the recently refined chat/comments/civic flows pass their synthetic emulator interaction checks. The Admin post-query permission error is the main actionable runtime defect; the lint debt and stale post-action mock are the main maintenance/test-quality concerns. Accessibility automation remains unverified because axe-core was not configured, and the government portal handoff was not submitted externally.
