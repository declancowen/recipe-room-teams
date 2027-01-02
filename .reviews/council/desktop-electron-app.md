# Recipe Room Electron implementation: independent review evidence

This pack is for a reviewer without the implementation conversation. It contains
no credentials or machine-specific home paths. No council has been run.

## Current acceptance status — 2027-01-01, Turn8

Latest integration target is c8634fec: verified/live phone main138e455b merged
cleanly as d9346ee2, preserving phone sheets/floating tabs/tests.31 desktop and
275 web units plus typecheck pass on this merged tree. The independent UI-review
commit is still pending; the final package/provider/offline checks wait for it
and the ordered shared heavy-job slot. No manual environment approval remains:
the owner removed reviewers, and README/RELEASE now reflect automatic tagged
jobs. Secrets remain scoped to desktop-v* in desktop-release. All our completed
test sessions exited0, with no owned processes/windows left. Mac load exceeded
300 while another job held the lock; the coordinator was notified and no further
desktop job was started. No final installer, push, tag or signing occurred.

The completed static checkpoint is `a7985bac037ac92b2db065aa25c91bc644926aae`. This includes
Opus's button-alignment commit2c17548a (merge d6133c9e), the narrow authorized
provider-code contract and the final static cleanups. No final package was built
here: desktop/dist still contains interim clean ea9023d5 arm64 app/DMG/ZIP.
The owner will supply the UI-review commit before the one final
unsigned build and packaged/provider/offline checks. No release all-clear.

31/31 desktop tests pass at this code, including the actual private display-code
function against the server's published V2Y-8WE vector.275/275 web tests and
web typecheck pass; web source is identical to the tested56d0c3be tree. Full
serial Fallow4.2.0 rerun: full4,210/dead863/production1,014 exit1; standalone
duplication430 groups/4.55%, health2,870 estimated findings and fix dry-run exit0
(666 suggestions, zero applied). Delta vs integrated main a5d6c72b exits0/warn:
zero introduced dead/duplicate findings,28 complexity advisories,11 worsened.
Original-base gate still exits1 on six independently merged rename identities.
The real dynamic signing hook and four IPC/callback methods are traced, not
suppressed. Analyzer config, baselines and thresholds were not changed.

The new native code label previously differed from main's server, blocking
provider-code confirmation. The owner authorized the server portion of19c68a75
as a separate commit2d0ce081: access.ts label, github-sign-in vectors and matching
API/branding lines only. No retirement migration/reseal or web alias removal.
The old installed app's bridge remains supported. The API's inherited wrong
return-scheme URL was corrected to the unchanged reciperoom-desktop return.
General app links still use recipe-room://open. No auth/security policy changed.

The QA launcher no longer patches source. It refuses mismatched actual labels.
The next proof runs the entire github-sign-in.test.ts file directly, without
server pretest, and the real runtime/offline journey against the merged server.
That full file has not run at this code. A startup retry failed safely because
the independent reviewer owns8811/5471; it launched no Electron and cleaned its
attempt. The owner explicitly deferred the full provider/offline proof until
final integration. All our processes/windows are stopped and our lock released;
the reviewer's server/database were left alone.

Release ordering is now: deploy reviewed phone main; merge/build desktop; put
reviewed desktop/server code in main and deploy/verify that paired label; only
then tag desktop-v0.0.1. No push/tag is authorized for this child yet. No final
installer, workflow, signing, notarization, publication or deployment was run.
The owner confirms five protected secrets, a team API key checked for notarization
and desktop-v* environment policy. Required approvals were removed in Turn8.
Values were not inspected.

Reading-only first-run workflow audit found no remaining static blocker. Official
macOS15 inventory currently lists15.8.3/Xcode16.4; Electron45.8.2 requires13.0 and
both Mac architecture ZIPs exist. Apple's notarytool needs Xcode14+. All action
commit pins resolve. The pinned26.18 parser accepts the three documented API-key
variables. CI decodes base64 APPLE_API_KEY_P8 into a temporary0600 path and removes
it, signs both architectures and verifies team/app identity, stapling/Gatekeeper,
ZIP contents and post-staple checksums before publication. latest=false works
because update discovery lists releases and selects newer stable desktop-v tags,
then reads that tag's latest-mac.yml. Sources are in desktop/RELEASE.md.

Developer ID signing/notarization on GitHub, Intel signed artifacts, installed
notification/link behavior, live provider credentials, two-version signed upgrade
and native wrong-signer rejection remain explicit acceptance limits. Unit/mock
and unsigned proof do not establish them. First updater-enabled0.0.1 install is
manual. The installed0.1.2 wrapper's app/data identities remain stable.

## Exact review target

- Canonical release repository: `https://github.com/declancowen/recipe-room-teams` (owner-managed rename; the implementation did not change the git remote).
- Base: `9d5c96865490544b1672bc8ee4c281a6809fe219`.
- Integrated rename base: `8b9ff624`; merge commit `89d33a66`.
- Implementation checkpoint: `8cd53509`.
- Working branch: `t3/recipe-room-real-electron-desktop-app`.
- Latest integrated target: `c8634fec`; static checkpoint: `a7985bac037ac92b2db065aa25c91bc644926aae`; interim package source:
  `ea9023d5b478ef8ea08059639323f27c93375c4e`. Post-change checks pass or have
  explicit inherited failures; final artifact waits for UI-review integration.
- Corrected upstream interface: main `a5d6c72b7bf319b82f35c68d1fea9aba317bdfd5`,
  including e7dffb4e's task-description race fix; merge `c28e7c7a`.
  Phone main138e455b is now merged as d9346ee2 after owner-confirmed deployment.
- Compare with `git diff 9d5c96865490544b1672bc8ee4c281a6809fe219` in this branch.
  A reviewer must use its own checkout and isolated profiles, never the installed
  Recipe Room app's data. `desktop/README.md` documents reproducible launchers.

## Request and scope

Build a real Electron desktop app carrying the existing web interface, offline
reading, native desktop push/Dock integration, strict app links and existing auth
handoff, version compatibility and consent-based signed updates. Add a protected
macOS desktop-only GitHub Release workflow. The owner now plans its first
approval-gated release after the paired server deployment; this child has not
yet been authorized to push/tag or run it.
Preserve screens, tabs, window chrome, shortcuts, navigation and permission policy.
The owner later authorized only the paired server code-label contract described
above. Do not change runner, agent-plugin or iOS. No push/tag/deploy by this child
until explicitly authorized; only named upstream merges are authorized.

## Architecture and owners

The repo's docs/architecture.md remains the reference: one REST permission model,
existing session/refresh protocol, existing websocket streams, account/workspace
IndexedDB shelf, optimistic writes, and handwritten route/tab state.
Architecture-standards Build Mode (operating modes, design gates, simplicity gate,
implementation recipes, review checklist and completion guidance) applies to all
material decisions. Diff-review uses distinct safety and structure passes with
Fallow dead-code, duplication, health and production lenses. Detailed turns are
append-preserved in `.reviews/desktop-electron-app.md`.

| Owner | Changed paths and purpose | Invariant and guard/proof |
| --- | --- | --- |
| Bundled loading | desktop/src/bundle.js, package/build scripts | Only bundle documents/assets may execute privileged UI. Exact origin, no remote asset fallback, asset-only script CSP, sandboxed network HTML, worker removal. Transport and runtime proof. |
| Native lifecycle | desktop/src/main.js, preload.cjs, policy.js | Main-frame sender checks, preserved sandbox/isolation/web security, strict link parsers, initialized-before-window guard. Unit and native runtime checks; cold-start recheck pending Turn 1. |
| Account text | preload.cjs | Account-bound local recovery; exclude credentials; quota refusal; sign-out cannot resurrect data. Recovery unit and runtime checks. |
| Web adapter | web/src/data/desktop.ts, push.ts, main.tsx, ui/app/useAppPlace.ts | Existing APIs and /ws/me, workspace filter, no new socket; no worker in bundled mode; route events without reload. Real backend runtime and typecheck. |
| Native Account controls | web/src/ui/account/sessions.tsx, words/desktop.ts | Existing Notifications surface; native badge switch/copy only. Browser path unchanged. Native labels follow the English native menu. |
| Native appearance | desktop/src/policy.js, main.js; web theme/bridge and access pages | Exact Light/Dark/System choice, older state defaults System, saved choice before window creation; deferred media tests for both system appearances. Independent visual acceptance pending. |
| Updates | desktop/src/updates.js, compatibility.js | Stable newer desktop tags only, pinned GitHub release paths, validated metadata, checksum checks, native same-signer installation and explicit restart. Unit/parser/digest proof; signed upgrade remains gated. |
| Release | desktop workflows, verify-release script, README | Tag equals package version; protected secrets; require Developer ID/notarization; verify both architectures; metadata follows stapling; publish only after all checks. Static review; workflow not executed. |
| Owner-only local signing | signed-local.mjs, signing-policy.js, sign-mac.cjs, verify-mac.sh | Full fingerprint rather than shared name, approved public team, API-key notarization, private temporary key cleanup, no automatic publish. Dummy-input tests; real signing is owner-run and unproven. |

## Significant decisions

1. Serve bundle files at the configured HTTPS server origin through the Electron
   session protocol. Reject a separate app scheme plus explicit API base: it
   would change every origin-derived socket/auth/file/upload path and cookie
   scope. Chromium preserves TLS, proxies, cookies and request streaming with
   bypassCustomProtocolHandlers on network requests; no server/CORS change.
2. Disable service workers in the bundle, clearing only workers/CacheStorage.
   Reject a cached remote shell: it could replace the shipped interface. Keep
   the existing per-account/workspace IndexedDB offline reading rules.
3. Use existing desktop push on /ws/me. Reject APNs, a daemon, an extra socket or
   converting ordinary events into notifications; server worker remains the
   authority on quiet hours, visibility and unread eligibility.
4. Keep reciperoom-desktop returns unchanged and give general recipe-room app
   links a separate strict path-only scheme. Never accept arbitrary target URLs.
5. Discover desktop-v release tags explicitly before electron-updater reads
   normal metadata. Reject stock /latest selection because this public repo also
   publishes server vX.Y.Z releases. Discovery is bounded to 300 recent releases.
6. Preserve text locally and refuse restart if saving fails. Reject forcing a
   restart or assuming every editor already has a structured durable draft.
   Recovery is manual plain text; structured chat drafts retain their own owner.
7. Recompute update metadata after DMG stapling. Reject publishing metadata made
   before signed installer bytes have reached their final form.

## Turn 1 evidence and findings

2027-01-01: desktop tests passed 21/21. Web typecheck passed. Real Electron loopback
transport passed bundle/deep route, password and refresh bodies, four websocket
paths, multipart upload, file download, HttpOnly cookie, pictures, network HTML
sandbox, offline shell and persistent storage. Real local API/PG smoke passed
password sign-in, refresh, three authenticated streams, file/picture upload and
read, native download bytes/cookie, desktop registration, deep link, Dock count,
notification suppression/click routing and account shelf while server stopped.
Provider handoff contract subset passed after matching its disposable DB policy;
native auth runtime passed cancellation, duplicate/stale callbacks and subframes.

Stable findings D001-D009 and their fixes are recorded in the review ledger.
D007/D008 runtime proof and final package/analyzer checks remain pending at Turn 1.
No signing secrets exist in this evidence pack and the release workflow was not run.

## Accepted trade-offs and remaining proof

- Windows keeps manual updates; this release pipeline targets macOS only.
- macOS notifications need a running app; closing hides the renderer, quitting
  ends delivery. OS permission/Focus and installed scheme associations need real
  signed-device acceptance; local fixtures intercept those OS effects.
- /health advertises a maximum API version and existing routes accept older
  headers; honor a future advertised minimum. No server contract changes.
- Recovery stores typed text locally until sign-out; it can include text already
  sent. It preserves words rather than rebuilding unsaved dialogs or attachments.
  A full recovery store blocks restart rather than deleting the oldest words.
- Native Account controls use English as the native menu does. Browser translations
  and layouts are unchanged; dedicated native translations can be added separately.
- Native same-signer rejection, Developer ID signing, notarization, stapling,
  Gatekeeper, arm64/x64 signed upgrade and live provider/MFA/link acceptance need
  owner credentials and signed installed test releases. Unit/mock failures and
  actual checksum rejection are not proof of those live signing outcomes.
- First updater-enabled release must be installed manually.

## Questions for independent reviewers

Attack the origin/initialization/IPC boundary, retained-worker removal, native
signature/consent ordering, account recovery lifecycle (including revealed secrets),
protected downloads, late events after sign-out, multi-workspace push state and
post-stapling artifact checks. Confirm the interface against browser and base
wrapper with the two isolated comparison launchers in desktop/README.md. Assess
whether manual text recovery is sufficiently discoverable before first release.

## Turn 2 evidence — 2027-01-01

Exact checkpoints: 8cd53509 contains the bundled implementation, all local
acceptance guards and initial review records; 89d33a66 merges the explicitly
authorized rename base 8b9ff624. Read each full SHA with `git rev-parse <short>`.
No main checkout was changed and no commit was pushed. For desktop-owned scope,
compare `git diff 8b9ff624 -- desktop web .github/workflows/desktop-*.yml .reviews/desktop-electron-app.md .reviews/council/desktop-electron-app.md`.
For total history, also compare the original 9d5c9686 base; the inherited product
rename is separately documented in `.reviews/council/old-name-removal.md`.

D007/D008 now have direct real Electron proof: closing/hiding and Dock activation
restores the window, and a cold link injected while worker storage is clearing
cannot create any window before the protocol handler is ready. D010-D013 cover
same-screen query/fragment suppression, cancelling auth on hide, the semver
runtime audit fix and removal of test-only exports/undeclared websocket imports.
The append-preserved review ledger gives each finding's test and disposition.

The owner subsequently required canonical-only Recipe Room bridge, IPC, flags,
environment and display-code names, together with the new repository name. That
explicit decision replaces the old compatibility-alias recommendation in the
rename pack. ProductName, appId, app data root, window.json, session/device keys,
IndexedDB and structured draft keys stay stable. The matching web/server rename
is owned by the parent branch; until it lands, local-server.mjs patches only a
disposable source copy's code label and fixed vector and announces QA ONLY.
This is a coordinated owner-only cutover, not compatibility with an old server.

Turn 2 local tests passed: 24 desktop units; 257 pre-rename and 270 post-merge web
units; web types/build; real Electron transport and native handoff; disposable
real API/Postgres password/refresh/three streams/upload/download/picture/desktop
push; notification routing, Dock, hidden-window restore, stored offline shelf,
text persistence and no service workers. The final canonical snapshot, full
Fallow counts, native menu reload and package results follow in Turn 3.

## Turn 3 evidence — 2027-01-01

Canonical source checkpoint: bd2c525480edadbc431dbe777749503e38f0981f. The
subsequent review fixed D014 (native update window/quit ordering and final save),
D015 (autocomplete masking a password field name) and D016 (codesign delaying the
first window). Full details and the exact state invariants are append-preserved
in the ledger. The native verifier is armed only after explicit restart consent;
after it completes, save current words and flush, permit native close, install.
This follows actual MacUpdater 6.8.11 source. Unsigned event tests prove ordering,
not the platform's live signature validation. The new desktop suite passes25/25.

Analyzer results at bd2c: full4459, dead864, production1012, duplication431groups
(4.56%), health3117 static findings. Changed audit vs8b exits0/warn, zero new dead
or duplicate code and22 new static complexity advisories. Explicit security guards,
startup orchestration and native Account rendering were reviewed as owner-local
branches rather than hidden with suppressions or split merely to lower metrics.
Production's four DesktopSignIn method warnings are disproved by IPC/callback
callers and real runtime tests. The full original-base audit exits1/fail because
six renamed export identities in the separately owned rename base appear new to
the analyzer. They have no desktop delta. They are named in the ledger and were
reported to their owner. This pack does not assert a clean cumulative static gate.
The fix dry run produced667 suggestions and applied0; no policy/config edits.

Commands used (2027-01-01), all from this worktree, serial:

- `npm test --prefix desktop`:25pass/0fail after the update fix.
- `node --import tsx --test --test-concurrency=1 'web/test/*.test.ts' 'web/test/cloud/*.test.ts'`:270pass/0fail at the merged rename base.
- `pnpm --filter @tracker/web typecheck`:passed.
- `npm run build:ui --prefix desktop`:passed; normal existing chunk-size warnings.
- `npm run test:transport --prefix desktop`:passed, four real loopback websocket paths and protected transport.
- `ELECTRON_PATH="$(node -p "require('./desktop/node_modules/electron')")" npm run test:auth --prefix desktop`:passed native strict callbacks/cancellation/frame isolation.
- `DESKTOP_OFFLINE_PROOF=1 node desktop/scripts/runtime-smoke.mjs --with-server`:passed actual local API/Postgres, native menu text handshake and stored offline task after owned server shutdown.
- `npm audit --prefix desktop --omit=dev --json`:0vulnerabilities.
- `RAYON_NUM_THREADS=1 npx --yes fallow@4.2.0 --format json --quiet --explain`:exit1 inventory4459.
- Same prefix plus `dead-code`, `dead-code --production`, `duplication`, `health`:exit1/1/0/0 and counts above.
- Same prefix plus `audit --base 8b9ff624`:exit0/warn; original9d5c9686 audit:exit1/fail, with upstream rename attribution above.
- `RAYON_NUM_THREADS=1 npx --yes fallow@4.2.0 fix --dry-run --format json --quiet`:exit0,667suggestions/0applied. The4.2CLI rejected obsolete fix flags; retry used its own documented interface.

Final package and merged-UI evidence follow in Turn4. The unchanged production
app keeps HTTPS/configuration guards. For exact packaged-resource comparison,
`compare.mjs packaged <Recipe Room.app>` uses the pinned Electron runtime and
isolated loopback profile, without modifying the app or registering OS schemes.

## Turn 4 evidence — 2027-01-01

Desktop source79afe6599e7ec9030e91ae51ce4aee043055d31c restores protected PDF
preview through an exact-origin file policy shared by all three file entry paths.
It grants no native authority to the frame. Tests cover real local PDF upload and
frame commit, preload exclusion and sibling/foreign-route negatives.26desktop
units and the full actual backend/native/offline runtime pass. The import adapter
in the QA-only notification copy was corrected after a formatting-induced syntax
error; its owned process was stopped and the rerun passed. A shared local sign-in
helper adds an explicit8811origin assertion and removes a five-line QA duplicate.
Post-fix changed/duplication checks report0new dead/duplication, no suppressions.

Authorized UI commits:189f840f merges8d4dde3d over production033db528;
e0a64d21 mergesde2c661f. The upstream owner then held de2 for a description-edit
race and will supply its corrected descendant. No artifact was made from de2.
Final integrated acceptance and package must include that correction. The pending
packaged smoke explicitly measures Tasks ToolHead at native minimum size with
tools open, exercises View/Filter, and opens editor block menus in side/centre
peeks while checking plus geometry. No screen styles are changed by desktop.

Preliminary unsigned package69bfa849cf81288bc61e60c275885452892fbd4f built via
`CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack --prefix desktop -- --mac --arm64 -c.mac.identity=null -c.electronDist=node_modules/electron/dist`.
The ordinary extra runtime download stalled, was cancelled by its recorded PID,
and the installed exact45.8.2 runtime was used. No pipeline change. The package's
own app.asar main/preload/UI passed isolated loopback sign-in/task acceptance with
all four renderer security preferences checked. Source metadata was clean;
canonical repository preserved;507UIpaths; noSW, QA/server files or.env. The
real signedMac gate returnsfalse for the unsigned .app. The builder's actual
repository resolver selects recipe-room-teams; no redirect or remote edit.
The --dir target omits update config by builder design; dmg/zip targets generate it.

The final artifact replaces this preliminary build after the upstream correction.
No app was launched against production, no installed data/OS associations were
changed, and all local QA processes for these proofs stopped normally. A signed
upgrade, wrong-signer rejection, notarization and installed notification/scheme
behavior remain explicit release gates, not claimed by the unsigned proof.
