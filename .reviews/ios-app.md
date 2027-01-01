# Review: native iPhone and iPad first pass

## Project context

| Field | Value |
|---|---|
| Repository | declancowen/recipe-room-teams |
| Branch | t3/recipe-room-ios-foundations-and-every |
| Base | 9d5c9686 |
| Stack | Swift 6, SwiftUI, Foundation URLSession, Security, local Swift package; Node sync/compat/probe scripts |
| Scope | ios/, ios exclusion in .dockerignore; this ledger and council evidence pack |
| Authority | Owner-approved reading app, then task/chat/creation writes; stop before embedded document editor; local commits only |

## Hotspots

Single-use refresh, durable sign-out, workspace isolation, optimistic rollback,
raw rich JSON, cursor order, visible-read markers, native navigation/window
lifecycle, generated API/words/tokens, sample/live boundaries, local processes.

## Review status

| Field | Value |
|---|---|
| Started / latest | 2027-01-01 |
| Turns | 6 (first-pass reviews and integrated task writing) |
| Source findings | Listed source findings resolved and rechecked at implementation checkpoint 9a1d07d6 |
| Outcome | Task UI and package/API checks green; coordinator native acceptance pending; no broad all-clear |
| Independent review | Not run; Opus UI review follows the T3 restart. Council was not invoked. |

## Turn 6 — 2027-01-02, integrated task writing checkpoint

**Target:** `eac20b3c` plus the task component adapters in this change.
**Outcome:** task writing is connected and package/API checks pass; coordinator
native keyboard, sheet and drag acceptance remains open. Chat and later phases
are explicitly deferred in this handback. Risk remains high for native writing
until that acceptance is complete; no general product all-clear is claimed.

The final supplied UI/sign-in SHA `4357f93e` was merged as `eac20b3c`, retaining
its verified SignIn.swift whole, processed resources/flat bundle paths, Geist
weights and web glyphs. That supplied history also contains newer upstream main
across server/web/shared-schema/runner and other protected trees; those imported
changes were not authored by this implementation. The new implementation diff
is confined to ios and these previously authorized review ledgers.

Connected surfaces: durable task/step creation with project and typed fact
choices, title and plain-safe description editing, assignee/label/date/priority/
status/cycle sheets, comment/reply composer, row-specific completion and board
moves. Short picker heights derive from their row counts; the new description
field sits inline to avoid a nested scroll/focus conflict. The native collection
reorder is enabled only for manual list grouping with editable parent-only rows;
status changes remain the per-row move fallback. Unsupported start/dependency/
delete/react controls are not offered as native writes. Task comments never
replace chat input in the adjacent conversation pane.

Rich safety: the current plain input surface additionally refuses supported rich
formatting/references/hard breaks it cannot preserve. PlainBodyEditor retains
unchanged paragraph nodes/IDs and reuses known IDs for changed paragraphs;
new paragraphs leave identity stamping to the server. Stale body resolution is
explicit, drafts retain their original base, and a newly unsupported server body
locks this surface. This is intentionally narrower than the Core RichDoc syntax.
No partially understood document can reach the whole-body request factory.

**Checks:** integrated `swift test --package-path ios/Core --jobs 1` passed
**63 tests**, 0 failures; final assignee-policy recheck built in 9.27 s with no
warnings. Assignee picking follows the project multiple-assignee setting and
keeps the existing primary order. Earlier integration builds
caught an invalid DisplayRow initializer and a String/Icon mismatch; both were
fixed before the green gate. Added regressions cover paragraph identities,
plain-surface rich refusal, date-line/DST calendar days and task/chat composer
separation. The first Node drift run reached 4/5: token drift could not launch its default
missing Chromium1243 executable. No browser was installed; a retry uses the
already-installed1248 executable through CHROMIUM_PATH: generated assets match
and all 5 drift/compatibility tests pass. `git diff --check` passes.
Generic iOS compilation and interactive
write/keyboard/drag acceptance are delegated to the coordinator's next gate;
this worktree launched no devices or Electron.

At coordinator release, the helper stopped only its verified recorded old PIDs,
started a fresh throwaway seeded PostgreSQL/server against integrated sources,
and reran `Probe --task-writes`: all refusals, stale/locked-body checks,
create/edit/comment/reply/step/completion, 20 mixed moves, and committed response
loss reconciliation passed; exactly one wire send per lost response. The probe
cleaned only its created IDs and signed out. The fresh shared service remains
up for coordinator acceptance at their request; its ignored process record is
the authority for cleanup. No production server was contacted. The shared lock
was released, disk stayed above 12 GiB, and no other owned jobs remain running.

Remaining limits: native reorder is disabled with child rows or non-native sort/
grouping; rich native editing, task delete/start/dependency writes, attachments,
chat sending, non-task creation and push remain later work. Unkeyed ambiguous
create/comment writes preserve input and require a web check before a new send;
there is no automatic resend or offline queue.

## Turn 5 — 2027-01-01, task write/model proof before UI integration

**Target:** follow-on from `2c2d6b23`. **Outcome:** Core/model and isolated-server
checks green; Part 1 UI integration and native acceptance remain open. No new
writing controls are exposed by this checkpoint. **Risk / confidence:** high /
medium for tested API and model behavior; native interaction unverified.

The local write probe created uniquely named tasks on the throwaway service,
then exercised title/date/priority/assignment/labels/body/comments/replies/steps,
step completion and 20 mixed moves. Corresponding 4xx variants, stale descriptions,
locked table preservation and a second-level step refusal passed. The probe
intentionally lost successful create/patch responses, observed one wire send each
and reconciled the committed rows through REST. These are injected response-loss
proofs, not physical-network or device gesture evidence. Only its own created
IDs were cleaned. It signed out. The shared server remains running at the
coordinator's explicit request; no production endpoint was contacted.

The first probe run could not connect: neither 8821 nor 5481 had a listener. The
coordinator was notified before starting the existing isolated helper. A fresh
seeded instance then passed the probe. Its PIDs remain in the ignored local
process record; never stop it until the coordinator releases it.

**Validation:** Probe product built in 34.40 s; expanded `swift test` passed
**51 tests**, 0 failed. No simulator/Electron launch or additional agents. Builds
held the shared lock, began below the agreed load threshold and respected the
12 GiB disk floor. The generic iOS app gate and post-merge UI checks are pending.

**Source review findings:** IOS-016: a list-shaped TaskChanged cannot establish
a canonical body; body writes now read TaskRead and invalidate a detail if that
canonical answer is unavailable, preventing an old body/new-version pairing.
A dedicated regression checks server normalization and missing canonical reads.
IOS-017: a reopened body draft must retain its old base version; the model and
stale fixture regression prove this. Existing draft regressions also cover newer
typing after sends, immutable retries and unkeyed ambiguous-create blocking.
Successful server writes are not turned into failed sends by a later local
cleanup error. Final challenge/review follows UI wiring and the full app gate.

The provided component and sign-in commits are next to integrate. Keep their
visual design, resource processing and whole sign-in screen. Projection and
TaskReading are released for behavior integration after the component merge.
Part 3 push is planned in `ios/PUSH-PLAN.md`; existing APNs registration, sender
and migrations were found, so add only a demonstrated gap after Part 2.

## Turn 4 — 2027-01-01, task-writing foundations in progress

**Target:** follow-on from `46a2b99c`; tasks first, then chat, then remaining
creation. Stop before the embedded document editor. **Risk:** high; durable
input, optimistic reconciliation, stale bodies, permissions and duplicate writes.
**Outcome:** work in progress, no Part 1 acceptance or current-tree all-clear.

New ownership: Core request factories guard the original and proposed body;
Drafts owns scoped durable input, not queued requests; DraftCenter shares input
between windows; Answers keeps speculative fields separate from raw server
answers; TaskWriter owns task send/accept/refuse. Completion now uses the same
overlay path. Board moves translate native destinations to `{list_id, after}`;
no client sort keys. The native reorder seam adds no visual restyling.

The expanded package gate passed **48 tests**, including the original 32,
board translation, scope/draft restoration, immutable retry attempts, preserving
new typing after send, last-keystroke close, label wire/display separation,
field overlays and stricter rich-body shapes. Generated sync passed. The generic
iOS simulator build was **interrupted**, not passed: free disk fell to 11.62 GiB.
Only its recorded six-PID process tree was stopped (exit 143); its lock, DerivedData
and completed package build cache were removed. Cleanup recovered 12.17 GiB,
insufficient headroom for another cold full gate. No new server-write probe has
run yet, and no new native writing button is exposed.

Earlier gate attempts correctly refused load above 20, then the revised limit
of 16. The actual gate acquired the shared heavy-job lock at load 11.71. No guard
was bypassed. Signing, version/build configuration and TestFlight tooling remain
owned by the parent. Projection.swift and TaskReading.swift are reserved for
Opus's read-only mappings until the component merge SHA arrives.

Open: isolated-server proof for each write; all forms/composer adapters; refusal
and stale UI walks; board's nested scrolling drag proof; final source review and
full serial gate. Opus owns Design/Screens/Shell/Gallery in the design branch.
See `ios/DESIGN-HANDOFF.md`. No simulator, live-server write, release or signing.

## Turn 3 — 2027-01-01, final branch recheck

**Target:** cumulative branch against 9d5c9686 plus the final working delta.
**Risk:** high — new auth/cache/lifecycle and native presentation boundaries.
**Archetypes:** new client, tenancy, async refresh, optimistic update, generated
contract, native shell, cursor paging, local development harness.
**Outcome:** source fixes rechecked; native verification remains blocked.
**Confidence:** medium for tested client/store contracts; low for native
interaction until the simulator walks. This is not release clearance.

**Intent versus actual:** all 68 native destination IDs have a typed design;
Phase 1 and principal Phase 2 readers have production projections. Later-phase
screens remain prototypes and app web handoffs. The screen-by-screen matrix is
in `ios/README.md`; precise visual gaps are in `ios/DESIGN-DIFFERENCES.md`.
The upload lane, release CI, signing, push, broad writing and final UI polish
were explicitly deferred. No protected backend/web trees changed.

**Correctness pass:** traced Client → Session/Secrets, Answers → KeptAnswers,
WindowModel → projections/menus, LiveHub → Socket → REST invalidation, root
scene and tab routing, same-origin file previews and rich-text link handling.
Rechecked field-only completion rollback against concurrent title updates,
late answers after logout, folder/numbered/search/inbox acquisitions, REST
thread parameters and database message order.

**Maintainability pass:** Core stays free of UI; app entry is thin; route work,
projection, task read rules, runtime and platform adapters have separate owners.
Presentation samples are explicit. No third-party app packages, broad new server
abstractions or cross-tree edits were introduced. WindowModel/Projection/root
remain large enough to monitor when later phases add writing; do not grow them
into a generic command bus. No analyzer thresholds or repository policy changed.

**Challenger pass:** older non-overlapping chat pages, anchored read receipts and
unknown rich attributes found real gaps (IOS-007/011/012). Their remedies and
regressions are below. A build is not a keyboard/Keychain/VoiceOver proof.
A one-document REST loop is not 20 native document interactions. A zero-tag
compat result is not installed-client compatibility. A macOS gallery is not
an iOS screenshot baseline.

### Validation and evidence limits

- `sync.mjs --check`: passed using an existing Chromium executable; the default
  Playwright browser revision was absent. No browser/tool was installed.
- Node checks: 5 passed, 0 failed, including removed/retyped/optional/nullable
  contract failures and deliberate protocol/token/word drift.
- Final serial gate at implementation checkpoint `9a1d07d6`: 32 Swift tests
  passed, 0 failed; generated sync passed; generic iOS simulator build succeeded
  for arm64 and x86_64 with zero warnings. An intermediate strict-attribute
  check initially rejected the known paragraph `blockId`; the known attribute
  was explicitly allowed and the entire gate reran successfully.
- A generic iOS device build also passed earlier; it was not repeated after
  the final source fixes. Neither generic build proves native interaction.
- Local probe: 22 response shapes; 4 projects, 5 people, 6 rooms, 7 assigned
  tasks. Completion/title restored. 3 socket events within 0.15 s. 20 document
  responses, **1 distinct document**, no decode failure. Logged out.
- Separate offline process: restored projects/task list/task from protected disk
  and set offline state with the server stopped. Native relaunch is unproven.
- Fallow 4.1.0 scoped to `ios/scripts`, combined dead/duplication/health:
  exit 0, 0 error-severity findings, 0 dead-code and duplication findings.
  Three advisory high-CRAP findings remain in compat `visit`, `compareTypes`
  and `compareUnions` (estimated coverage, not measured execution coverage).
  Six script entries were analysed; no Swift analysis is claimed. Scoped root
  has no node_modules; dependency classification is degraded. Boundaries/rule
  packs are not configured, so zero violations means unmeasured. No full-repo
  or CI-production analyzer pass is claimed; protected trees were out of scope.
- PNG gallery: ready designs at five widths and both themes, phone state variants
  and full-height long content; contact sheets support visual inspection. The
  external index and differences list identify prototypes and stand-in chrome.
  All screen IDs were inspected in contact sheets across iterations, with
  selected full-size reader/long/calendar checks. An individual original-size
  inspection of every final PNG and tablet-width state variants remain open.
- `git diff --check`, project/plist lint and prohibited-force/print scans: passed
  at the checkpoints; final hygiene result recorded at handoff.
- Final gallery: 1,774 PNGs (1,496 current design images, 136 contact sheets,
  140 recorded reading images and 2 labelled initial proofs). All are indexed;
  local index links, PNG signatures and requested ready-image dimensions pass.
- Final hygiene: diff whitespace and public-path/fixture credential-field scans
  pass. Only owned verification data/build folders were removed. Recorded
  server/Postgres PIDs and owned Probe/Gallery processes are stopped. Native
  source remains at the tested implementation checkpoint; subsequent changes
  are the gallery index and handoff documents.
- UI tests / accessibility audit / native light-dark screenshots: **not run**.
  T3 cached pre-Xcode device discovery and rejected the installed iPhone ID;
  its advised rediscovery still returned only Android. Parent explicitly paused
  device attempts until T3 Code restarts. No device workaround was used.

### Finding closure

| ID | Severity | Root cause and resolution | Prevention / remaining proof |
|---|---|---|---|
| IOS-001 | High | Concurrent/late refresh could race logout; process actor singleflight, generation guards and ordered durable writes now win. Refresh has a long deadline and is not a view child task. | concurrent-expiry, concurrent-401, delayed durable replacement and sign-out-during-renewal tests; actual Keychain still needs native walk. |
| IOS-002 | High | Late scoped reads/disk writes could outlive session clearing; epoch guards and a closed kept scope prevent reinstallation/recreation. | scoped cache and late-answer/logout regressions; full multiwindow switch walk pending. |
| IOS-003 | High | Recursive completion reconciliation could touch rich reference attributes and unrelated answers; updates now address only top-level task/tasks shapes and the touched completion field. | unrelated body/answer and concurrent-title rollback tests. |
| IOS-004 | Medium | Millisecond timestamps, malformed counts and query `+` needed boundary handling; plain days/moments, checked counts and `%2B` query serialization are explicit. | calendar-day/count/header/query tests. |
| IOS-005 | Medium | Process context could use one tab for every window; all window reads/writes pass their own tab ID. | parallel-window request-header tests. |
| IOS-006 | Medium | Thread paging used the wrong parameter or combined it with `at`; use `thread`, fetch parent separately, never combine with `at`. | thread request contract test and recorded DTOs; complete native thread walk pending. |
| IOS-007 | High | Disjoint older pages were appended after current messages; older page order now precedes existing history and IDs remain unique. No re-sort on lossy timestamps. | disjoint-older and overlapping same-millisecond ordering tests. |
| IOS-008 | Medium | Public auth paths could be interpreted as workspace slugs; reserved routes now open the web. | address fixture parity and public-auth route tests. |
| IOS-009 | Low | Root and child state views could both draw the offline band; the live root owns it through an environment seam. | source ownership plus gallery inspection; native safe-area proof pending. |
| IOS-010 | Medium | Unsigned roots could start reads/sockets and show misleading sign-in-again errors; root work is session-gated. | source trace and pure session tests; native launch proof pending. |
| IOS-011 | High | A known node/mark with unknown attributes could be deemed editable; strict attribute/shape allowlists now lock it while retaining original bytes. | unknown paragraph/mark attribute regression. There is no rich save feature. |
| IOS-012 | High | An older anchored reading window could mark unseen latest messages read using a cached base page; anchors/newer-cursor windows cannot send that receipt. | anchored-read-no-request regression; native visible-edge/count proof pending. |
| IOS-013 | Medium | Dynamic live loading titles could expose fictional sample names; production ScreenID fallbacks are generic and samples override only in SampleData. | live projection tests plus source trace. |
| IOS-014 | Medium | Related tasks can belong to another project; task opening resolves its actual server project instead of assuming the current one. | numbered-task route/projection test; cross-project native walk pending. |
| IOS-015 | Low | Lazy calendar grid reused IDs across weekday/blank/day ranges and dropped early dates; one identity space now retains every sample date. | regenerated calendar design inspection. |

### Carried verification and design items

- **IOS-V01, high verification gap:** native sign-in/persistence, selected tabs,
  push/pop/resize, side-task chat, refusal rollback, background return, system
  sheets/keyboard/Quick Look and largest text/accessibility audit remain open.
- **IOS-V02, medium verification gap:** end-to-end chat reading proof, leaf deletion
  parity, scroll-anchor preservation, web/native unread agreement, real multiwindow
  workspace clearing and 20 native document opens remain open.
- **IOS-D01, accepted design scope:** later-phase screens are prototypes, with
  fixed sample forms and shared layouts; precise parity needs the planned UI
  review. GIF and room-find prototypes are particularly skeletal. Native tablet
  thread inspector and centre/full task preferences are deferred.
- **IOS-A01, accepted analyzer debt:** three estimated-coverage CRAP advisories;
  do not change policy or manufacture coverage just to remove the count.
- **IOS-R01, deferred release:** no release tag lane, expired-version UI/date,
  CI compat lane, distribution signing, push or TestFlight upload. Owner decides
  release credentials/production URL; this branch does not consume them.

### Branch-totality proof

The final recheck includes the earlier package design, generated contract,
localization/token scripts, stored answer formats, route fixture set, session
headers, platform adapters, thin target and current UI delta together. Sibling
checks cover sign-in/refresh/enter/logout, direct ID/number/search/inbox/rich
reference paths, task detail/list/board projections, old/fresh/new chat pages and
late work after scope changes. Prior web auth/task-over-chat and shell ledgers
were consulted for relevant invariants. Other historical review files were
scanned for context, not independently re-adjudicated. Backend/SQL/web mutation
implementations were read as contracts only; no general backend audit is claimed.
Generated DTOs were validated by the generator, unknown-enum tests and 22 real
response captures, not a manual line-by-line proof of every generated type.

## Turn 2 — 2027-01-01, integration review

**Checkpoints:** cfaaca3f → d888d975 and the subsequent toolbar/reading delta.
**Outcome:** 30 tests and generic simulator gate passed; missing native proof.
**Risk / confidence:** high / medium. Correctness review found IOS-006/007/008,
013/014; structure review kept platform chrome out of Gallery and separated
runtime/navigation/projection. Rechecked earlier refresh/cache/rollback fixes
against new lifecycle and workspace consumers. Server fixture decode, local
socket/REST probe and a separate offline store process provide integration
contracts; no live-service or native interaction claim. Fallow and design gaps
remain advisory/explicit as listed above.

## Turn 1 — 2027-01-01, foundation implementation review

**Checkpoints:** 9d5c9686 → 91b04efa → cfaaca3f.
**Outcome:** foundational source issues fixed; design/macOS/package evidence only
at this stage. **Risk / confidence:** high / medium for pure contracts, low for
iOS. Correctness pass reviewed single-use refresh, durable secrets, scoped disk,
rich preservation, fields, routes and completion; maintainability pass enforced
Core/UI dependency direction and generated sources. IOS-001–005/009/010 arose
while wiring and reviewing those transitions. Their regressions remain in the
normal test target. No earlier formal all-clear is asserted.
