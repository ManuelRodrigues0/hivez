# Account export and restore

Implemented October 27, 2026.

## Result and usage

Settings → Data now provides **Export**, **Choose backup**, a validated preview, section selection and **Restore selected data**. The downloaded JSON file is both a readable account archive and a supported same-account recovery file.

1. Sign in to the original account and choose **Export**.
2. Store the downloaded `hivez-backup-…json` file privately.
3. Choose that file in Settings → Data, review its date/counts, select sections and restore. The result states how many items were restored, kept or need attention.

The original export was broken. It queried top-level `comments`, while current comments live under `posts/{postId}/comments/{commentId}`. The actual application failed with Firestore permission denial before downloading. That failure was reproduced in Chrome against local emulators; evidence is in [baseline.json](artifacts/account-backup/baseline.json) and `baseline-export-error.png`.

## Backup contents and restoration

| Data | Export | Restore behaviour |
| --- | --- | --- |
| Profile/account preferences | Current profile and stored privacy, notification and content preferences. | Selected editable profile fields/settings are applied. Current username, sign-in credentials, verification and administrative privileges remain authoritative. Privacy aliases are kept consistent. |
| Posts and reports | Original IDs, content, structured details, dates and media URLs. | Adds missing records under their original IDs. Existing posts remain untouched. Imported reports return to pending verification; archived AI decisions and engagement counters are not replayed. |
| Comments/replies | The user's actual nested comments on accessible posts, with parent IDs/depth and dates. | Restores missing owned replies after their parents, checks current access/comment permissions and refreshes counts. An unavailable parent is reported instead of silently changing the thread. |
| Saved posts/ReHives | Owned references to original posts. | Restores missing accessible references transactionally and updates the associated count once. Repeating the operation does not inflate counters. |
| Cloud conversations | Accessible conversation metadata and messages, including received history for the archive. | Restores the user's missing sent messages into existing conversations they still belong to and may use. Existing messages are kept. Received messages remain archive-only. |
| Follows | Current incoming/outgoing follow records. | Archive-only: restoration does not manufacture another person's follow or approval. |
| Device preferences/local chats | The known Hivez appearance/effect/accessibility/location keys and this account's local conversations/messages. | Restores selected preferences and merges local records by ID, keeping newer existing records. Theme changes apply live; saved location uses the existing location API. |

**Images and videos are preserved as URLs, not embedded file bytes.** Their original media must remain available. Keep original image/video files separately. The restored photo post was opened in the actual application and its image decoded successfully during testing.

Comments on posts that are no longer accessible cannot be exported. Shared volunteering/community projects, authentication sessions, push tokens and sign-in credentials are outside this backup. Received messages, reactions, verification records and relationship history are not replayed as other people's actions. The feature does not recreate a deleted Firebase identity or migrate a backup to another account.

## Format and data protection

The format uses `format: "hivez-backup"`, schema version `1`, owner UID, export timestamp, structured content, notes and a SHA-256 digest. Timestamp seconds/nanoseconds and geographic values are encoded explicitly for recovery. The digest is computed over deterministic JSON, so whitespace/key ordering can change without invalidating an otherwise identical file.

Import validates the version, ownership, checksum, IDs, duplicate IDs, nested structures, allowed device keys and device/chat values before enabling restoration. Invalid JSON, changed files, foreign-account backups, unsupported versions and prototype fields are rejected. Browser imports are limited to **20 MB**. The checksum detects corruption; it is not encryption or a signature proving who created a file. Restore still authenticates every write and validates ownership/allowed fields independently.

Cloud records use Firestore's authenticated **create-only** REST operation after checking for existing content. An atomic conflict leaves the original record intact, including if it appeared concurrently. This avoids the overwrite behaviour of an unconditional `setDoc`. SDK transactions handle saved/ReHive references and counters. No Admin SDK credentials, security-rule edits, backend schema changes or deployment were needed.

The implementation follows the documented behaviour of [Firestore createDocument](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/createDocument), [transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) and [query security rules](https://firebase.google.com/docs/firestore/security/rules-query). Comments are collected through their actual accessible parent threads because existing rules do not permit a collection-group query. Parent posts are paginated in batches of 200, with at most four thread/conversation workers. This can take longer for large communities; it avoids falsely presenting an incomplete top-level comments query as a complete backup.

Restoration is selective and can finish partially when permissions or original content changed. Its per-item results explain failures and permit a repeat attempt. Existing cloud content is kept. Selected profile/preference fields are replaced by the chosen backup. Local storage changes are prepared first and rolled back if saving fails.

Older unversioned exports remain readable JSON; automatic restore requires the new versioned format. Export a fresh backup from the repaired flow.

## Actual verification

Testing used the actual repository app at `http://localhost:5173` in Chrome and isolated Auth/Firestore emulators for `demo-hivez-design`. The emulator rules were verified byte-for-byte against `firestore.rules`. Test fixtures and all restore/deletion operations stayed in local emulators. No production data was changed.

[scripts/verify-account-backup.mjs](scripts/verify-account-backup.mjs) passed **6 browser scenario groups** in the final complete run:

1. A real download contains the correct profile/owner, original media references, actual nested owned replies, sent/received conversation archive and device settings. Other people's comments and authentication storage are excluded from owned data/device state.
2. Malformed, altered and foreign-account files are rejected; a valid preview can be cancelled before restoration.
3. After removing local test records, the original downloaded file restores text/photo/report posts, threaded comments, saved/ReHive references, a sent message and local data. Original timestamps and thread parents are checked directly in Firestore. A newer post, current username and current administrative/verification state are preserved.
4. Repeating restore keeps records, newer message text and saved/ReHive counters unchanged.
5. Section selection skips profile/device changes when unselected; inaccessible originals produce a visible partial-result report.
6. The 390px preview fits the viewport, keyboard cancellation works, and the restored photo renders with a decoded image in the actual Post page.

Final browser evidence: [browser-results.json](artifacts/account-backup/browser-results.json). Screenshots and the synthetic downloaded file are in `artifacts/account-backup/`. The final complete run recorded no runtime errors, console warnings/errors, failed requests or blocked requests.

Earlier verification stopped when the previous dev server stopped listening, and a full-page screenshot later timed out. The remaining selector ambiguity came from a Post page containing both its caption and a reply-panel copy. These were testing/environment issues: the final script uses the actual caption selector and viewport captures through Chrome's screenshot protocol, and the complete run passed. These failures were not reported as successful tests.

Code verification:

- Settings/backup tests: **51 passed** across two test files, including checksum, timestamp preservation, foreign ownership, duplicate IDs, invalid JSON, obsolete format, prototype keys and invalid device/local-chat data.
- Production build and TypeScript project build: passed. Existing large-chunk and tsconfig-path-plugin notices remain.
- Focused ESLint for the new services/UI, modified Settings/ThemeContext, tests and browser script: passed.
- `git diff --check`: passed with the repository's existing LF/CRLF notices.

Chrome desktop, mobile-viewport and keyboard testing is recorded; physical devices, other browsers and production authentication/backend recovery were not exercised. The selected file limit, URL-based media and current-access restrictions above remain deliberate limits.

## Files changed for this feature

| File | Purpose |
| --- | --- |
| `src/services/backupFormat.ts` | Versioned schema, serialization, checksum and import validation. |
| `src/services/backupStore.ts` | Timestamp/geo conversion and authenticated create-only persistence. |
| `src/services/accountBackup.ts` | Actual collection export, selective restoration, merges, counters and download. |
| `src/components/settings/AccountBackupPanel.tsx` | Export/upload, preview, section selection, progress and results UI. |
| `src/components/settings/account-backup.css` | Scoped responsive styling using existing theme tokens. |
| `src/pages/Settings/Settings.tsx` | Replaces the broken exporter with the shared panel; retains cache/usage controls and adds search terms. |
| `src/context/ThemeContext.tsx` | Applies restored device preferences without forcing a page reload. |
| `tests/settings.test.tsx` | Updates the real export integration assertion and URL-cleanup check. |
| `tests/account-backup.test.ts` | Focused format/integrity/ownership/data validation tests. |
| `tests/settings.vitest.config.mjs` | Includes the backup test file. |
| `scripts/verify-account-backup.mjs` | Reproducible browser export/restore/idempotency/mobile verification. |
| `artifacts/account-backup/` | Actual local baseline, screenshots, synthetic backup and final results. |
| `ACCOUNT_BACKUP_REPORT.md` | This report. |

All unrelated existing working-tree changes were preserved. No new runtime dependency was installed.
