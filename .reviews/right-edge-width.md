# Review: transient right-edge width shifts

## Context and scope

- Branch: `t3/fix-remaining-right-edge-width-shifts`; base `b15180a1db51a44145081e3b8f7eaf62d6d729bc`.
- Scope: the main app pane's scroll ownership, mounted temporal regressions, and this ledger. No backend, data, auth, palette, sidebar, deployment, or plugin change.
- Review status: direct defect reproduced and scoped fix verified. Medium risk because the pane contains every workspace screen. Foreground Ardia readback and the parent's combined-tree integration remain separate checks.

## Turn 2 — 2026-12-29, focused sibling and WebKit verification

- No additional production change. The existing isolated API fixture now grants the project Settings door, and four durable tests exercise actual desktop project tab clicks (mounted route changes on narrow windows), Files, Announcements, Activity, Settings, Home, Calendar and Tasks at 1440/1024/768/390. Tool-body left/right and outer-track samples stay fixed. Settings and Instance retain their own scrollers and reach their maximum scroll position. The combined spec passes 9/9; the separate focused run passed 4/4 in 31.6 seconds.
- Native macOS WKWebView was exercised using the installed Swift/AppKit/WebKit runtime, a nonpersistent data store, and an isolated static/API fixture on port 5194. CSS `overflow: clip` is supported. At all four widths the old outer `auto` track adds 12px while the corrected frame adds none: content right edges 1392→1404, 976→988, 728→740 and 350→362; left edges are unchanged. This counterfactual overrides only the outer overflow style in the same built app.
- Native runtime limitation: its window was ordered behind the user's work and became occluded; requestAnimationFrame produced only the initial entrance-state sample in each variant. This directly checks the WebKit entrance geometry and scrollbar ownership, not foreground animation timing or the user's existing Ardia session. The complete frame-by-frame red/green proof remains Chromium with native scrollbars enabled. No system scrollbar/volume preference or human browser tab was changed.
- Final Fallow full/changed reruns retain the exact counts and two test-fixture advisories recorded below. Full exits 1 with existing advisory findings; changed audit exits 0 with `warn`. No new production finding or policy change.
- Added evidence: `/private/tmp/tuff-right-edge/final-tests.log`, `/private/tmp/tuff-right-edge/followup.log`, `/private/tmp/tuff-right-edge/webkit-edges.json`, `/private/tmp/tuff-right-edge/webkit.swift`, `/private/tmp/tuff-right-edge/webkit-server.mjs`, and final analyzer reports `fallow-final*.json`.

## Turn 1 — 2026-12-29

**R1 — resolved in this checkout:** the page entrance animation translates a full-height child down by 4px. The outer `main` was also `overflow-y-auto`, so those 4px created a second native vertical scrollbar. Its 12px track temporarily narrowed every descendant. At 1440px, the actual table/content right edge moved `1404 → 1392 → 1404`, while the left edge stayed at 273px. The outer pane's track changed `1 → 13 → 1px` (including its 1px border). During the defect the child remained 855px tall but its top moved from 45px to 49px, and `main.scrollHeight - main.clientHeight` became 4px. This repeated on Reports, Projects, People, Chats and returning to My Tasks for approximately four frames per entrance. The temporal regression failed by 12px at 1440, 1024, 768 and 390px against the unmodified base.

The owner correction makes `main` a non-scrolling animation frame with `overflow-clip` and `min-h-0`. The pages retain their existing actual scrollers. This is confined to the outer sheet; no universal overflow rule, hidden page scrollbar, reading-width change, or removed animation is involved. The project pane already uses this same frame boundary. Page entrance, sidebar, side/centre peek, and chat animations remain unchanged.

**Why the prior proof missed it:** settled geometry was correct. In addition, headless Chromium's default `--hide-scrollbars` concealed this native track. The new mounted spec explicitly preserves configured browser options while removing that argument. A deliberate failure control removes only the page's stable gutter in the test page, then changes one task into 60: the probe must detect the resulting native scrollbar width shift. With hidden scrollbars this failure control did not detect a shift, demonstrating that the old environment was insufficient.

### Verification and limits

- Rebuilt isolated app served on `127.0.0.1:5193`; every API request is fulfilled or refused by the test fixture. No real sign-in, shared pool, main database, reseed, or storage mutation.
- Four real mounted journeys sample both content edges and the outer pane/track on every animation frame, across delayed one-to-60-row loading, Reports, Projects, People, Agents, Chats, and return navigation. One actual Reports sidebar click exercises the normal prefetch/navigation path; narrow direct route transitions exercise the mounted popstate path.
- All four temporal regressions and the failure control pass after the fix. The one-to-60-row variant also scrolls its existing page scroller to the bottom and checks that the final row is inside that scroller's visible bounds, guarding against masking content through clipping.
- Web build, web typecheck, scoped Biome and whitespace checks pass. The build retains its existing large-chunk advisory.
- Additional diagnostic renders covered populated project list/board/calendar and empty Home/Files/Announcements/Activity at 1440/1024/768/390. Their existing full-pane and reading-measure distinctions are preserved. Those exploratory probes are not a claim of exhaustive functional coverage or native WebKit verification; the focused project/Settings/Instance follow-up is recorded in Turn 2.
- Native app titlebar and full/side/centre semantics are untouched. No push, PR, deployment, or root-checkout edit was performed by this worker. Parent owns applying the fix to the running app and the user's live readback.

### Review passes

- Correctness: traced every main route branch in App, My Tasks' header/body/Stats, Reports and Projects wrappers, Members/Chats page scrollers, Settings and Instance child scrollers, and Project's existing clipped frame. The change removes the redundant scroll owner; content scrolling and popup/portal owners remain where they were. The strongest proof attacks the transient native-scrollbar variant with normal motion enabled, rather than waiting for the animation to finish.
- Maintainability/architecture: one existing frame's classes change; no wrapper, state, helper export, dependency, API contract, or copied production policy. Fixtures and sampling remain test-local. Unrelated reskin/auth/branding and sidebar work is excluded. The larger API fixture is a bounded test data table, not production branching.
- Branch interaction: prior `data-foot`/`data-steady` stable trailing tracks remain; dense custom list/board bars remain; reading caps and left origins remain. The fix does not replace those existing invariants.

### Analyzer evidence

Fallow 4.1.0 full, production dead-code, and changed-since-base audit ran with JSON stdout and separate stderr. This repository has no configured Fallow gate. Full inventory: 4434 before, 4436 after; full dead-code remains 873, duplicate groups remain 431. Production dead-code: 1012 advisory findings. Changed audit: `warn`, zero introduced dead-code, duplication, styling, or diff-risk findings; two introduced advisory health findings belong to the test's API fixture switch (cyclomatic/static-estimated CRAP). No production behavior/controller complexity was added and no suppression, threshold, baseline, dependency, or analyzer configuration changed. Advisory debt is not represented as a clean repo-wide gate. Final test-only edits may move line numbers; parent owns the combined-tree scan.

### Local artifacts

- `/private/tmp/tuff-right-edge/classic-tests.log`: four 12px failures before the source fix and passing native-scrollbar failure control.
- `/private/tmp/tuff-right-edge/classic-detail-samples.json`: frame-level root-cause measurements, including page top, height, scroll extent and outer track.
- `/private/tmp/tuff-right-edge/after-tests.log`: direct green temporal run, 5/5.
- `/private/tmp/tuff-right-edge/after-scroll-tests.log`: final temporal run with last-row scroll reachability.
- `/private/tmp/tuff-right-edge/tests/`: Playwright attachments/traces on failure; final frame samples are attached to test results.
- `/private/tmp/tuff-right-edge/fallow-{before,after,production,changed}.json`: analyzer inventories.

Residual limits: the user's foreground Ardia session has not been directly automated by this worker; the bounded native WebKit evidence and its occlusion limitation are recorded in Turn 2. The parent owns the live check. Optional integration/health endpoints in the fixture return 404 and cannot establish their functional correctness. The change is ready for the parent's scoped integration and live verification, not a declaration that the separately owned sidebar issue is fixed.
