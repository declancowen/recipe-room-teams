# Large task lists, group headings and desktop updates

## Follow-up performance corrections

- Native date parsing and task-row date formatting now reuse synchronized formatters. The same 1,000-task projection probe with seven labels per task fell from 100.4 ms to 24.6–28.1 ms on the development Mac. This measures projection work, not physical-phone response time or the entire HTTP request.
- A native live refresh retains the currently visible loaded range while re-reading that range. A successful refresh installs its pages together, with fresh ordering and a new cursor; a shorter fresh result removes deleted rows. A transient later-page failure retains the prior answer; an access refusal removes it. Cancellation, revision and account-generation checks reject stale work.
- My Tasks rows and list derivations are memoized. Project lists and My Tasks share the scroll cursor handling, so a wheel gesture does not repeatedly prefetch the task passing under a stationary pointer. In the 1,000-row development Chromium probe, My Tasks hover work fell from 163 ms to 53 ms, while the corrected 800 px wheel-scroll probe had no task over 50 ms. These are development-browser observations, not signed Electron timings.
- Native status headings scroll with their sections instead of pinning across task rows. Phone navigation keeps its page title in the top row. Label pills are unchanged.

## Verification before integration

- All 83 Swift tests pass before the review clarification below. The new loaded-range tests exercise project and date-ranged My Tasks pages, delayed second-page completion, 403 access refusals, 503 retry failure and shorter lists. Date tests cover concurrent parsing, time-zone changes and year boundaries.
- All 275 web unit tests and 36 desktop unit tests pass at source `3d1e4ed5`; web types and Biome checks pass.
- Three real-server browser cases pass: 1,000-row project scrolling, 1,000-row My Tasks scrolling and task-link preview hide/show/send. Scroll cases assert movement and the bounded settled-row detail read; the project case also guards keyboard deletion during motion.

## Opus UI changes and review

Claude Opus 5.6 at extra-high effort implemented and reviewed the chart, tab container and custom updater. Commits `47b4a40f`, `9253878d` and `d471f068` are integrated locally.

- The weekly bars use the space their card provides, aligning their baseline and final line with the paired Activity card within 1 px at 1440 and 1280 px. A stacked chart retains its 96 px minimum.
- Assigned, Created, Subscribed, List and Calendar change the contents of the same card. Stats remains above all tabs; opening Calendar brings its whole card into view.
- The desktop update window covers manual checking, download, ready, verification and failure states. Background checks stay quiet. A bottom-left download indicator becomes a persistent restart action when ready. Closing the modal retains that action. Menu Restart opens the custom confirmation where available; the existing unavailable-page fallback remains.
- Progress advances only in whole, non-decreasing steps. The update modal keeps keyboard focus within its controls and restores the prior composer selection when closed. A blocked restart explains that the app stayed open because unsent text could not be confirmed saved.
- Trusted-sender checks, fixed-purpose IPC, release/version filtering, checksum and signature checks, explicit restart consent, and the final draft-save gate remain. Preparing the native installer still happens only after explicit restart consent; ordinary quit does not install.

Opus reports 279 web tests, 41 desktop tests, clean web types and all 14 new browser cases passing at its committed head. The existing width suite passes 18 of 20; its two announcement-action spacing failures also reproduce on untouched `3d1e4ed5`. Browser checks use mocked APIs and installed Chromium build 1248, rather than the absent pinned 1243. The extracted mocked workspace is unchanged.

Source review found no release blocker. Known limits are recorded without claiming they are fixed:

- A live event received while a native read is in flight can join that read rather than schedule a subsequent read. A later change to an already-fetched page may wait until the next refresh. This predates the loaded-range change; extra pages increase that window.
- Project refreshes still fetch sequential cursor pages. The server can accept a larger page size; this patch retains the existing request size.
- The ordinary, non-ranged `/api/my/tasks` response is capped at 200 tasks and has no cursor. Loaded-range preservation does not remove that server limit. The unit fixture was clarified to use the real date-ranged My Tasks cursor contract.
- A parent App render can still invalidate My Tasks row memoization through its `onOpen` callback; hover and scrolling do not cause that parent render.

Final integrated checks, device observations and publication receipts follow once complete. No Electron window has been opened on the owner's Mac, and no actual signed restart upgrade has been exercised there.

## Integrated local gate

- The integrated web unit suite passes 279/279, desktop passes 41/41, web typecheck passes and Biome checks all 16 changed web/browser-test files without changes.
- Generated native assets match with the installed Chromium 1248 executable selected explicitly. The first default generator invocation stopped because its pinned browser 1243 is not installed; no generated files were changed.
- The Xcode-signed arm64 simulator app installs and signs into the disposable server through T3 Device. On the iPhone 17, My Tasks and the pushed project/task titles are in the top row. After scrolling into the completed project section, its heading is absent from the pinned area and rows remain readable. The same area was inspected at extra-extra-extra-large text size in dark mode; the title remains visible and no status heading overlays the rows. Original large text size and light appearance were restored, and the owned device was shut down. Screenshots: `/private/tmp/recipe-room-native-group-inline-20270102.png` and `/private/tmp/recipe-room-native-title-large-dark-20270102.png`. No iPad device is available for this follow-up check.
- The disposable server and Postgres were stopped through their recorded ownership checks; only this stopped run's temporary database/uploads were removed.
- The My Tasks paging fixture now includes the real calendar date range and asserts its query parameters survive subsequent pages. The immediate rerun was prevented by the Mac's 12 GiB free-space guard after simulator use. After resources recovered, the exact clarified fixture and all 83 Swift tests passed before the release archive; the evidence is `/private/tmp/recipe-room-followup-native-tests.log`.
- The hosted native sign-in smoke now also checks the actual main/preload update IPC and the Check for Updates menu message, including the unsigned app's refusal to install and use of the custom page notification without a system dialog. Its JavaScript syntax passes locally; Electron execution is reserved for CI.


## Published correction releases

- Desktop `desktop-v0.0.3` is public at source `32627367efbf9f9e82165002f57a45f21a7bb271`. Actions run `53301724343` passed both architecture packages, native IPC/menu smoke, signing, notarization, stapling, Gatekeeper, mounted DMG and update-feed checks. All eight release assets and seven SHA256SUMS entries were checked against the public release. The arm64 installer was downloaded to `/Users/declancowen/Downloads/Recipe-Room-0.0.3-arm64-signed.dmg`; SHA-256 `af01a0120464fe1aec5a37c83a6a95898761946c38be417e06104ac38f95e7ff`. It was mounted read-only without Finder or Electron, checked, then ejected. No owner-Mac Electron launch or actual restart upgrade was exercised.
- Web/backend correction `32627367` deployed successfully in run `53301607386`. App and worker used the same image digest `sha256:87092b872ea474b912c8dcf67d61b159f49c74824c9eadbf24cda1407a96f66d`, with zero restarts at verification. The encrypted pre/post backups, worker heartbeat, deployment SHA, public assets and authentication boundary passed. External sampling observed four 502 responses during the replacement, then the new healthy revision at 13:16:08 UTC, plus the separately recorded intermittent three-second request timeouts.
- Opus's isolated filter/editor hotfix `2fbbdbdb` was reviewed and cherry-picked as `7e89d89b1faedf5f7bfb702fab57a439e24840c3`. It adds scrolling and reachable Clear filters, wraps long filter-label names, and keeps the editor add/link controls inside their gutters. Thirteen targeted mocked Chromium cases passed; web typecheck passed at the integrated commit. Real touch input and a physical on-screen keyboard were not exercised for this hotfix. Web CI/deployment run `53306557586` succeeded, and public health subsequently reports `7e89d89`.
- The hosted iOS run `53301607381` ended without running any steps. The existing automatic local signing/upload pipeline completed from clean, pushed main `7e89d89b` with one Xcode job. Build `202701021352` uploaded successfully; App Store Connect build `116d318d-453c-487c-9d84-a11cad0271e5` is `VALID`, internal state `IN_BETA_TESTING`, auto-notification enabled. The internal Team group has access to all builds. This is the native correction build, not the unfinished project-property/view feature. Release log `/tmp/recipe-room-reviewed-testflight.log`; Apple receipt `/private/tmp/recipe-room-grouping-ios-published.json`.

## Subsequent customization work

Project properties, shared/personal views, the 413-task Notion metadata reconciliation, inline uploaded Markdown preview, more discoverable mobile project tools and underlined mobile links remain a separate feature release. None is claimed to be present in desktop 0.0.3 or TestFlight 202701021352.
