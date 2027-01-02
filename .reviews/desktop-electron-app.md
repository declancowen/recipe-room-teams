# Review: Recipe Room bundled Electron app

## 2027-01-02 integration and installer follow-up

Run 53276245352 signed and notarized both current app builds and passed
Gatekeeper/stapling for the arm64 app and DMG. Its mounted-image check assumed
a `.background/` directory; pinned dmgbuild 1.2.5 actually installs the combined
standard/retina artwork as `.background.tiff` at the volume root. The verifier
now requires that nonempty file and gives a specific failure for each layout
requirement. App, Applications link and Finder layout checks remain required,
as do all signing/notarization/ZIP/update checks. Failed workflows now retain
unpublished installers for one day so a later verifier fault can be inspected
without losing the signed output. These files never enter the publish job.
Bash syntax, workflow YAML parsing and all 36 desktop tests pass. The failed
run published no GitHub release. No local Electron launch occurred.

Intel run 53273783117 passed the real native auth/transport smoke and signed and
notarized both app architectures. The post-build verifier then failed because
`lipo -verify_arch` consumed the trailing executable path as another architecture.
Both app and extracted-ZIP checks now put the input path before `-verify_arch`,
matching the tool's interface. The corrected invocation is checked against a
real Mach-O executable at a path with spaces before rerunning publication. No
release or artifact was published by the failed run.

The corrected candidate's run 53270311089 could not acquire a runner and never
reached its first step. GitHub explicitly reported macOS arm64 capacity
constraints. The desktop lane now names the documented macos-15-intel standard
pool; it still builds and verifies both arm64 and x64 outputs. No native runtime
or signing gate is removed. Existing owner-selected local signing credentials
also pass read-only preflight, reserved as a fallback after the mobile build
slot. No local Electron launch occurred.

The first tagged CI run 53268489935 reached the actual native auth smoke and
failed its second-instance return. A callback could finish and clear the pending
attempt before renderer IPC registered its wait. The main process now keeps one
unread reply for the matching attempt, consumes it once, expires it after one
minute, and discards it on cancel or a new start. A return completing before the
OS acknowledges browser opening also retains its attempt handle. Four regression
cases cover delayed waits, cancel/new-attempt invalidation, early browser return
and expiry. All 36 desktop tests pass; both ordering regressions fail against
the previous tagged source. No local Electron was launched. The failed tag has
no GitHub release or artifacts published; the corrected candidate will rerun
the real native smoke before signing and publication.

Integrated the desktop implementation at 4b33c427 and the reviewed Mac window
layout at 2af6a83e into the current mobile/web main, preserving the native iOS
tree and phone sheets. Added the Claude-designed installer from f04b4017.
Version remains the owner-reset 0.0.1; app/data identities remain unchanged.
The paired display-code label is the only backend contract change.

Passed on the integrated runtime tree: 32 desktop tests, 275 web tests and web
typecheck. Production npm dependencies report zero audit findings. The installer
configuration also passed the builder schema, geometry and deterministic-art
checks recorded by its designer. The preview is a mock-up; the final mounted
DMG still needs inspection after signing. No local Electron launch or runtime
smoke was performed, following the owner's explicit instruction. Existing
native runtime/upgrade acceptance limits below remain distinct from these
unit/source checks. Signing, notarization and GitHub publication are the next
release gates; they are not established by this integration entry.

Repository after owner-managed rename: declancowen/recipe-room-teams. Branch: `t3/recipe-room-real-electron-desktop-app`.
Base: `9d5c96865490544b1672bc8ee4c281a6809fe219`.
Scope: `desktop/`, desktop-only workflows, the narrow web desktop adapter,
notification settings/copy, and these explicitly requested review records.
Rules: architecture-standards Build Mode, design/simplicity gates, diff-review
with separate correctness and maintainability passes, and Fallow companion checks.
No runner/plugin/iOS changes, publishing, deployment or main-checkout work. The owner separately authorized upstream merges and the narrow server display-code contract documented in Turn7.

Status: implementation review in progress. Signing, installed OS integration and
real provider credentials are release acceptance gates; no all-clear is claimed.
Hotspots: startup trust transfer, origin/IPC boundary, account recovery lifecycle,
protected file cookies, update integrity/consent, and release artifact ordering.

## Turn 8 — 2027-01-01 — verified phone main integrated

Integrated code/documentation target: `c8634fec`. The owner confirmed phone main
`138e455b54c50307bd8db87191d464fd34184509` live and verified; merge d9346ee2
preserves it without conflicts. This authorized merge includes phone sheets,
floating tabs and their tests plus the separately owned deployment changes.
No desktop edit overrides their behavior.31 desktop and275 web units plus web
typecheck passed in parallel below20 load, expressly authorized as light checks.
The prior static checkpoint a7985bac remains recorded above; repeat changed
analysis after the still-pending UI-review commit, not as a claim on this merge.

The owner removed environment reviewers and requested no manual approval steps.
README and RELEASE now describe automatic desktop-v* tagged jobs with secrets
still confined to the tag-only desktop-release environment. Historical turns
record the earlier approval policy; this turn supersedes it. No workflow or
GitHub setting was changed by this child, and no push/tag/signing occurred.

Final work waits for the owner to supply the independent review commit. Heavy
queue is iOS sign-in, then iOS Sol probe, then desktop. We have not taken that
lock or launched a server/build. During the wait, uptime reported load306.14;
the coordinator was notified and all desktop work remains paused. Our completed
light-test sessions exited0; no owned processes or windows remain. Preserve
the other agents' lock, ports and processes. No final installer was built here.
After the review merge and safe queue turn: build the clean final unsigned app,
run the full actual-source provider/offline and packaged checks, verify artifact
integrity/architecture and send the precise commit for the coordinator's release.

## Turn 7 — 2027-01-01 — checked code, awaiting final integration

Exact code target: `a7985bac037ac92b2db065aa25c91bc644926aae`. The independent
button-alignment commit2c17548a is merged by d6133c9e: native buttons start at x16,
with the existing y15/44px strip. The reviewer is independently comparing the UI.
No final installer has been built at this target; ea9023d5 artifacts are interim.
The owner requested handback until the reviewed phone release reaches main and
the reviewer's commit is supplied. Outcome: unit/type/static checks complete;
final integrated package/provider/offline and signed release acceptance pending.

Pass A found D024 High as a release dependency: new native code used
recipe-room-desktop-code while main's server still derived the old label.
Password login was unaffected; browser provider-code confirmation would fail.
The owner explicitly authorized only the server part of19c68a75. Commit2d0ce081
takes the label in server/src/http/access.ts, matching github-sign-in test vectors
and corresponding API/branding documentation. No migration, credential reseal or
other retirement change is included. The installed-app web bridge alias stays.
The actual private native code function now passes the published V2Y-8WE vector
through a disposable module exposure in its test; no production export was added.
The full provider file will run directly with node --test, never server pretest,
in the final isolated proof. It has not yet run at this target.

The obsolete QA source-repair branch was removed in a7985bac. The local launcher
now reads the actual native/server labels and refuses a mismatch. It never edits
server source or a fixed vector. Final provider proof therefore cannot silently
repair the source under test. D025 Low: inherited API documentation named the
general app scheme as the sign-in return. Corrected that one URL to the unchanged
reciperoom-desktop scheme; no parser, callback or privilege policy changed.

Release dependency is explicit in README: deploy reviewed phone main, merge/build
desktop, put the reviewed desktop/server contract in main and deploy/verify it,
then tag desktop-v0.0.1. The owner has authorized the future release but has not
yet authorized this child to push/tag. Neither was done. Local signing is an
optional owner action; the protected workflow may perform the first signing.

31/31 desktop units pass at a7985bac, including the private native vector and
both D022/D023 cleanups.275/275 web units and typecheck pass; web tree is identical
to the checked56d0c3be tree and unchanged since ea9023d5. All full/standalone and
changed Fallow4.2.0 checks were repeated serially with one Rayon thread under the
shared lock. Full4,210 (exit1); dead863 (exit1); production1,014 (exit1);
standalone duplication430 groups/4.55% (exit0); health2,870 estimated findings
(exit0); fix dry-run666 suggestions/zero applied (exit0). Desktop plus authorized
contract audit vs a5d6c72b is exit0/warn, zero introduced dead/duplicate findings,
28 complexity advisories and11 worsened metrics. D022/D023 are now rechecked.
The prior obsolete dupes-alias failure is superseded by the real standalone run.

Original-base audit remains exit1/fail, six independently merged rename export
identities; no new introduced duplication. Dynamic sign-mac.cjs remains a traced
builder hook, and four DesktopSignIn methods remain directly called through
native IPC/callbacks. They are not removed or suppressed. No analyzer policy was
changed. Full inventories remain debt reports, not a repository-clean claim.

Reading-only workflow review checked current official runner inventory, both
Electron45.8.2 Mac assets and all five pinned action commits. macOS15/Xcode16.4
fits the runtime's minimum13.0 and Apple's notarytool/Xcode14+ requirement.
Pinned builder26.18 API-key names are tested directly. Base64 .p8 is decoded to
a private0600 path; five secret formats and public team are documented. The owner
confirms protected secrets, team-key permission, desktop-v* policy and approval;
we did not inspect their values. latest=false is compatible with the explicit
public release-list/desktop-v selector and tag metadata feed. No static workflow
blocker remains beyond deploying the paired contract and running actual signing.
Sources and first-run limits are linked in desktop/RELEASE.md.

The runtime retry failed safely during database startup because the UI reviewer
already owned8811/5471; it launched no Electron. The owner explicitly deferred
the full provider/offline proof until the final package and release of those
ports. The temporary attempt was cleaned up. All implementation-owned processes
and windows are stopped and our heavy-job lock was released; the reviewer's
server/database were left alone. Final build, package integrity checks, packaged
screen checks and provider/offline proof remain the next turn's bounded work.

## Turn 6 — 2027-01-01 — interim handback

Code target: `e0ebf3d8`, integrating the corrected main a5d6c72b. Package source
remains clean `ea9023d5b478ef8ea08059639323f27c93375c4e`. The owner transferred
traffic-light design and screenshots to a separate agent and requested handback
before its SHA arrives. Outcome: partial acceptance; no release all-clear. Final
design integration, one final unsigned build and final runtime/static gates are
still required. Signing/installed OS acceptance remain separate release gates.

Pass A rechecked the cumulative trust boundary and its sibling acquisition paths:
session bypass fetch, sandboxed network HTML, missing bundle assets, permission
and sender checks, main versus file-frame navigation, both file downloads,
provider cancellation/return parsing, cold app links, retained workers, account
wipe/recovery and update save/verification/quit ordering. No new desktop Critical
or High correctness finding was identified in this pass. This statement does not
replace the unproven signed/installed acceptance checks.

Pass B and Fallow found D022 Low: expectedTeam was exported only for tests.
Kept the production constant private and made tests read the public package
metadata. D023 Low: the side/centre packaged acceptance repeated five assertions.
The two placements now run through the same sequence, preserving their order and
checks. Both changes are in e0ebf3d8. Post-change unit and static reruns were
attempted but not launched because another agent held the shared heavy-job lock;
the Mac then rose above60 load. These reruns are pending, not passing evidence.
No analyzer config, thresholds, suppressions or baseline files were changed.

Fallow4.2.0 at cca3a531 before those two cleanups, serial/one Rayon thread:
full4,211 findings (exit1), dead863 (exit1), production1,015 (exit1), health2,870
with static-estimated coverage (exit0). The full inventory includes431 clone
groups/4.55%. Standalone `dupes` is an obsolete skill alias and returned exit2;
the correct `duplication` rerun is pending. Fix dry-run exit0 suggested666 fixes
and applied zero. This tool error is not a passing duplication check.

Desktop audit against integrated main a5d6c72b: exit0/warn, zero introduced dead
code, one introduced duplicate (D023),28 introduced complexity/estimated-coverage
advisories and11 worsened metrics. Production additionally flagged the dynamic
sign-mac.cjs hook and test-only expectedTeam export. D022 removes the latter;
the hook is used by signed-local.mjs's builder option and checked by the package
guard, with dummy-hook tests. It belongs to the build, not the installed bundle.
The four existing DesktopSignIn method candidates remain directly called through
main-process IPC/callbacks and covered by auth/runtime proof. None was hidden.

Original-base audit against9d5c9686: exit1/fail; six introduced dead/duplicate
export identities remain in the independently merged rename: recipeRoomServer,
AGY_RECIPE_ROOM_SERVER, ACP_RECIPE_ROOM_SERVER, RECIPE_ROOM_IMPORTS,
recipeRoomReport and IMPORT_RECIPE_ROOM. Their paths are runner, web import and
translation owners. Desktop does not remove those public names or claim that the
cumulative repository gate passes. Raw output is retained outside Git for review.

Current direct checks:30/30 desktop units and275/275 web units plus typecheck pass
before D022/D023; no web source changed after that check. Exact interim package
sign-in/security/minimum toolbar/side-centre editor acceptance passes at ea9023d5.
The latest full local backend/offline runtime retry stopped during startup because
another agent owned8811/5471; no Electron was launched by that retry. Previous
full runtime/PDF/offline and native auth/transport proofs remain checkpointed in
earlier turns, not relabelled as final-build results. Native active/inactive
appearance screenshots remain unproven here and are now independently owned.

Handoff order: merge only the supplied design SHA, run desktop/web gates and
post-cleanup Fallow lenses under the shared lock/load ceiling, build one clean
final unsigned0.0.1 arm64 package, verify archive metadata/architecture/checksums,
run the packaged acceptance and full local runtime with offline mode once the
other agent releases8811/5471, then update this pack. Do not merge later phone
work or the separately held server rename branch without authorization. No
signing, keychain query/export, notarization, workflow, publishing or production
test was performed. All implementation-owned processes and windows are stopped;
the other agent's server/database and heavy-job lock were left alone.

## Turn 5 — 2027-01-01

Snapshot: `ea9023d5b478ef8ea08059639323f27c93375c4e`, after merging corrected
upstream main `a5d6c72b7bf319b82f35c68d1fea9aba317bdfd5` in `c28e7c7a`.
The held task-description race is fixed by upstream e7dffb4e in that ancestry.
The owner expressly excluded later phone-only work. Outcome: interim package
passes; final package waits for the independently owned traffic-light design
commit. Risk High; confidence medium until that integration and release gates.

Pass A found D019 High: nested architecture lists in the builder targets could
override the local CLI selection. A local installed arm64 Electron distribution
had produced a misleading x64 artifact. Removed those artifacts, made CI pass
both architectures explicitly, and added lipo checks for each app and its ZIP.
Local unsigned builds now select arm64 explicitly and verify arm64 only. No
Intel installer or signed architecture proof is claimed locally.

D020 High: the pinned builder's default macOS signer can resolve a fingerprint
but then pass a shared common name onward. The owner has two same-name valid
identities. The owner-only local CLI now requires the complete chosen SHA-1,
validates exactly one matching valid Developer ID identity and public team, and
uses the existing builder signer through a small hash-preserving hook. Dummy
identity tests cover ambiguous/missing/name-only/wrong-team selection and the
hook. No real identity was queried, selected, exported or signed by this work.
Ordinary pack explicitly disables signing. Protected CI uses its sole approved
certificate in a temporary keychain; local keychain and CI ownership stay separate.

Notarization uses an App Store Connect API key, not an Apple-ID password. The
workflow and owner-only local CLI pass APPLE_API_KEY (a temporary 0600 path),
APPLE_API_KEY_ID and APPLE_API_ISSUER; both remove the temporary copy. CI's exact
five protected secrets are CSC_LINK, CSC_KEY_PASSWORD, APPLE_API_KEY_P8,
APPLE_API_KEY_ID and APPLE_API_ISSUER. Public expected team is Y4RT2Q3K9R.
Missing credentials fail before packaging, and the workflow was never run.

The owner reset desktop metadata to 0.0.1. App identity and storage paths do not
depend on version and remain unchanged. The previous 0.1.2 wrapper has no updater
and must be quit/replaced manually; no installed app/data was touched. Desktop
draft creation and publication both set latest=false, preserving the backend's
server-release selection. First desktop tag is desktop-v0.0.1.

D021 Medium: native appearance previously followed macOS while the app could
choose the opposite theme. The validated choice now travels through setChrome,
is persisted and applies before the first window. Legacy state/older pages mean
System. Deferred media-change tests verify explicit-to-System settling for both
system appearances. Forced-dark access pages call applyTheme without changing
the saved preference; SignIn/HostSignIn follow their existing saved appearance.
30/30 desktop tests, 275/275 web tests and web typecheck pass. Active/inactive
button screenshots were attempted but not established: Playwright's default
Light renderer emulation disagreed with native System Dark. No screenshot proof
is claimed. The owner transferred the visual adjustment and screenshots to an
independent design agent; this implementation froze native appearance code.

The interim unsigned arm64 app, DMG and ZIP at ea9023d5 were built successfully
using the installed exact Electron45.8.2, with signing explicitly disabled. Its
exact app.asar main/preload/UI passes local password sign-in, clean source/version
and repository checks, unchanged security preferences, Tasks toolbar at native
1024x640 minimum with tools open, View/Filter menus and editor plus/block menu in
side and centre peeks. This is not the final visual artifact. QA uses local8811,
disposable profiles and no installed application data. The disposable server's
sign-in label adjustment is announced and is not a server source change.

Branch-totality pass revisited final API-key signing guards, exact identity hook,
architecture selection, post-staple checksums, public-release selection, stable
version/data identity and every new web theme caller. No security boundary was
broadened. Final local runtime/static rechecks and integrated design review remain.
The shared Mac heavy-job lock is now observed alongside the load ceiling.

## Turn 4 — 2027-01-01

Snapshot: desktop source `79afe6599e7ec9030e91ae51ce4aee043055d31c`;
UI merge `189f840f` includes 8d4dde3d/production033db528. Merge e0a64d21 includes
de2c661f, which the upstream review subsequently held for a description-edit
race. It has NOT been built or packaged; final output waits for its corrected
upstream descendant. Outcome: desktop fixes locally verified, final integrated
review blocked on that known upstream finding. Risk High; confidence medium.

Pass A sibling check found D017 High: privileged-document classification was also
used for child navigation. Excluding API documents correctly protected the
bridge but accidentally blocked the existing PDF iframe. Added a single
exact-origin /api/blob/ policy used for unprivileged file frames and both native
download paths. Main-frame/API/native privilege checks remain unchanged. A real
local PDF is uploaded through the server, its protected URL commits in a child
frame, and preload rejects the file frame. Foreign origins, sibling API paths
and path normalization are negative unit cases. Actual local runtime proof
passes, alongside cookies, pictures, streams and offline reading.

D018 Medium (QA): formatting a long Electron import into multiple lines broke a
notification-only test substitution, producing a duplicate binding in the
DISPOSABLE copy. The production import was valid. Replaced the fragile literal
with a bounded token match and fail-fast guard. Stopped only the recorded fixture
Electron PID, then its normal finally stopped the owned server and database.
The corrected full runtime test passes. No security option was relaxed.

Pass B found a five-line repeated local sign-in in source/package acceptance.
The two journeys now share only their loopback authentication setup. The helper
asserts port8811 before reading the public seed credential, never inherits .env,
and has two real QA callers. No generic test framework or production surface was
added. The repeat duplication/changed audit returns zero introduced duplicates
and dead code, with the existing22 static complexity advisories retained.
D014 also now rechecks update state after renderer saving, so a late validation
error cannot reach quitAndInstall; its regression test passes.

Validation (2027-01-01):26/26 desktop units; actual local backend/native runtime
passes, including new PDF frame, native Reload handshake, no renderer errors and
stored task after server shutdown. The source UI used for this PDF-only pass is
the prior built69b snapshot; it does not claim verification of held de2c661f.
Both owned QA ports are closed after shutdown. No installed app/data was touched.

Unsigned package proof at69bfa849: arm64 .app built with Electron45.8.2 and
builder26.18.0. The first builder download stalled and only its recorded process
was cancelled; retry used the already installed exact Electron distribution via
-c.electronDist=node_modules/electron/dist. This local override is not in CI.
Exact packaged app.asar main/preload/UI ran against8811 with a disposable profile,
passed password sign-in and stored task, retained all security preferences and
canonical repository, and recorded a clean source SHA. The archive contains507
UI paths, no service worker, QA/server folders or .env files. Actual codesign
inspection makes signedMac returnfalse for this unsigned app. Builder resolves
the repository to declancowen/recipe-room-teams despite the unchanged git remote.
--dir intentionally omits app-update.yml; installer targets generate it.

Branch-totality: revisited FileView/FileDetail, server blob response/CSP, frame and
both download variants, native bridge exclusion, password field variants, update
consent/signature/save/close sequence, and all packaged entry points. Original
navigation/permission policy was preserved while separating unprivileged file
viewing from native document authority. Native copy/fullscreen grants were not
broadened. Existing single-window popup printing remains a documented limitation.

Remaining final turn: merge corrected upstream UI SHA, build/package that clean
source, rerun desktop/web checks and real backend proof, test Tasks toolbar at
native minimum with tools open and editor plus in side/centre peeks, rerun static
lenses and cumulative human review. No release or cumulative analyzer all-clear
is claimed; signing/installed OS gates and inherited rename inventory remain.

## Turn 3 — 2027-01-01

Snapshot: `bd2c525480edadbc431dbe777749503e38f0981f` plus the update-lifecycle
and packaged-resource launcher working changes. Outcome: new High finding fixed,
release verification still gated. Risk High; confidence medium until the final
merged UI, package and repeat pass. No all-clear is claimed at this turn.

Pass A traced actual electron-updater 6.8.11 MacUpdater behavior, not only a mock.
D014 High: Squirrel closes windows before normal before-quit handling. The app's
hide-on-close and ordinary quit protection could block the chosen update; text
typed during native preparation also needed a final save. Fixed sequence:
explicit Restart choice, Squirrel verification, fresh renderer save/flush, set
the native quitting flag, then quitAndInstall. A failure restores the ordinary
quit guard. Later never prepares Squirrel: preparing it early could arm an
ordinary quit despite autoInstallOnAppQuit=false. A new state test verifies no
preparation on Later, validation before final save/quit, duplicate-request refusal
and wrong-signer error without restart. Actual signing rejection remains gated.

D015 Low: recovery checked autocomplete before name, so autocomplete=off could
mask a password-named input. Both fields are now checked independently; the
existing recovery regression test includes this negative variant. D016 Medium:
signed-app inspection delayed initial window creation. The window now opens
before codesign inspection; updates remain disabled until it succeeds.

Pass B rechecked ownership after canonical naming: package metadata is the single
repository source for build/runtime URLs, with a matching workflow guard test.
Only recipeRoomDesktop/recipe-room IPC/arguments are exposed. No production
configuration exception was added for review. The comparison launcher imports
an unchanged app.asar through the pinned Electron runtime with a disposable
profile and development-only local origin. The production app ignores overrides.

Validation on this turn: 25/25 desktop units, 270/270 web units, typecheck, web
build, real Electron transport/auth and full real local server/offline acceptance
passed. The runtime smoke additionally clicks native View -> Reload, waits for
the real nonce save handshake, then verifies recovery and the offline shelf.
The canonical server label was tested only in a disclosed disposable copy; its
public vector matches V2Y-8WE. Parent-owned matching branch is not yet merged.

Fallow 4.2.0 inventories at the bd2c snapshot, all serial, one Rayon thread:
full 4,459 findings; dead code 864; production dead code 1,012; duplication 431
groups / 4.56%; health 3,117 findings with estimated coverage. Full/dead/production
exit 1 for repository debt, duplication/health exit 0. Production's four
DesktopSignIn method candidates are false positives: main-process IPC and both
callback handlers call them directly, and native runtime tests exercise them.
No desktop unused files/dependencies/exports or unresolved imports were reported.

Changed audit vs 8b9ff624: exit 0/warn; no introduced dead code/duplication,
22 introduced estimated-coverage/complexity advisories, 11 worsened metrics.
The guards remain local to their authority; breaking each conditional into a
helper would redistribute decisions and widen ownership rather than simplify it.
Inherited deviceOf, API error handling and user-agent duplication remain intact.
No analyzer config, baselines, ignores or suppression markers were changed.
Fix dry-run: 667 suggested fixes, zero applied, exit 0. Fallow 4.2 rejected the
skill's obsolete --explain/--yes fix flags; retried with its documented plain
--dry-run interface. Those tool errors were not treated as passing checks.

The required total-branch audit vs 9d5c9686 exits 1/fail. Its six introduced export
identities belong to the merged product rename, unchanged by desktop vs8b:
runner recipeRoomServer/AGY_RECIPE_ROOM_SERVER/ACP_RECIPE_ROOM_SERVER, import
RECIPE_ROOM_IMPORTS/recipeRoomReport, and translation IMPORT_RECIPE_ROOM duplicate.
The names changed while their prior dead/duplicate status remained. Upstream
owner was informed; this branch does not remove public symbols in runner or
expand a desktop task into unrelated cleanup. This is an explicit cumulative
gate failure, not a repository-clean result.

Branch-totality proof: reread main/preload/bundle/policy/auth/update and build
entry points, the seven desktop-owned web changes and both workflows; revisited
non-delta server auth/device/file/header and web refresh/offline/router owners.
Both download paths, cold links, hidden/normal/native-update quit ordering,
worker removal, actor wipe, password variants and signing consent were challenged.
No signing or OS capability is inferred from a mock. Remaining final pass:
merge authorized UI SHA, rebuild, desktop rechecks, unsigned package and exact
packaged-resource local launch, analyzer rerun, then report all release gates.

## Turn 2 — 2027-01-01

Snapshot: implementation checkpoint `8cd53509` and authorized integration
`89d33a66` (merge of rename base `8b9ff624`). No push or release.
Outcome: implementation findings closed locally; final namespace, package and
signing acceptance checks remain for Turn 3. Risk High; confidence medium until
those checks finish. This turn does not claim a release all-clear.

Pass A revisited every original hotspot and both event entry paths. D007 is
closed by real Electron close/hide/activate visibility proof. D008 is closed by
injecting a cold app link during worker removal and asserting zero windows
before handler installation; the app then loads its local interface. D001-D006
and D009 were rechecked with cookie-protected native download, actor-bound text,
revealed-password exclusion, signed-artifact ordering and disposable DB policy.

Pass B reviewed production owners and dynamic entry points. Removed test-only
public exports from the bundling and update modules; tests now exercise handler
installation and release discovery through their real public interfaces.
`ws` is an exact-pinned desktop test dependency, not a hidden server import.
No worker, daemon, second datastore, API rewrite or shared generic framework was
added. The native main process remains the explicit lifecycle owner.

Additional findings closed:

- D010 Medium: a highlighted/filtered version of the foreground path could draw
  another notification. Same-screen matching now ignores query/fragment and
  normalizes a trailing slash while requiring the trusted origin. Unit and
  controlled-foreground runtime proof passed.
- D011 Medium: hiding a macOS sign-in window left its active attempt alive.
  Closing now cancels it before hide, matching the original close behavior;
  bundled auth runtime cancellation proof passed.
- D012 Medium: runtime dependency audit exposed semver through electron-updater.
  A narrowly pinned 7.8.6 override closes GHSA-rfgr-cjwv-66j6. Runtime audit now
  reports zero vulnerabilities. No broad dependency upgrades.
- D013 Medium: initial static analysis found test-only production exports and a
  hidden websocket test dependency. Private helpers and the declared test
  dependency fixed these; changed audit introduced dead-code/duplication counts
  are zero, without config, baseline or suppression changes.

Validation: desktop 24/24; pre-merge web 257/257, then rename-base web 270/270;
web typecheck and UI build passed. Bundled transport and native auth runtime
passed. Real local API/PG acceptance passed password/refresh/three authenticated
streams, native download bytes and file cookie, picture upload/read, server
`desktop` push through /ws/me, notification click/suppression, Dock count,
hidden-window restore, service-worker absence and account shelf after server
shutdown. OS notification presentation and associations remain intercepted.

Branch-totality: read the cumulative desktop diff against 9d5c9686, then its
integration against 8b9ff624; re-read non-delta server header/CSP, auth exchange,
push/device policy, web session/refresh, IndexedDB shelf, router/tab and native
bridge callers. Both close paths, both navigation/download paths and both
callback entry points were checked. The independently owned rename base is
included in history and remains separately reviewed in its own evidence pack.
No unrelated server/backend edits were made by this desktop implementation.

Static evidence before the final rename pass: Fallow 4.2.0 changed audit against
9d5c9686 exited 0/warn, with zero introduced dead-code/duplication and 21 new
estimated-coverage/complexity advisories. Existing deviceOf and user-agent parser
duplication were retained. Complete final inventories and package inspection are
recorded in Turn 3 rather than treating this advisory gate as a repo all-clear.

Remaining: canonical owner-only bridge/code-label cutover; final full and
production Fallow lenses; real native Reload handshake; unpacked unsigned build;
final cumulative dual-pass review. Developer ID, live signer rejection,
notarization and installed OS behavior remain release gates by design.

## Turn 1 — 2027-01-01

Snapshot: base plus the implementation working tree; no published or pushed head.
Risk: High (trusted renderer, auth transport, updates and local account data).

Pass A traced bundled document acquisition, network pass-through, all IPC sender
checks, callback parsing, file-cookie downloads, native link lifecycle, account
sign-out, and restart/update behavior. Pass B checked ownership and the simplest
complete implementation: Electron owns the native lifecycle; web remains the
screen/router/data authority; the server remains authorization/push authority;
electron-updater and Squirrel own archive and signing verification.

Findings and disposition:

- D001 High: a protected blob opened as a page could be sent to the external
  browser without the app's file cookie. Fixed both navigation and window-open
  paths to use the app session's `downloadURL`, without remote page navigation.
  Real backend native-download smoke passed with byte-for-byte validation.
- D002 High: restart recovery could recreate the prior account's copy after
  sign-out. Fixed recovery ownership recheck before each save. Unit proof covers
  sign-out, quota failure, refusal to restart, and copying memory-only words.
- D003 High: a shown password in Account can become a text input. Recovery now
  excludes password/one-time-code autocomplete/name fields as well as auth pages
  and password input types. Direct regression proof added.
- D004 Medium: same-label editors could overwrite one another's recovery copy.
  Each actual editable element now has its own visit/field identity; copies from
  earlier visits remain available. Emptying or submitting does not erase the
  last recovery copy; signing out does. Storage exhaustion blocks restart.
- D005 Medium: broad release globs could upload builder debug YAML and stale DMG
  blockmaps after stapling. Restricted publishing to DMG, ZIP, latest-mac.yml,
  optional ZIP blockmaps and checksums. Metadata is refreshed after notarization
  and stapling, then checked again. Workflow has not been run.
- D006 Medium: a disposable provider fixture inherited closed community sign-up,
  which its existing service-style tests do not model. Only the temporary test
  database uses that suite's open policy; community policy is restored before
  the real local server starts. Focused provider contract checks now pass. A
  signal handler also now calls shutdown without treating SIGTERM as an exit code.
- D007 Medium: hiding the macOS window on close requires Dock activation to show
  it again. Fixed activation to restore/show/focus the retained window. Dedicated
  runtime recheck pending in the next turn.
- D008 Critical: a cold deep link could create a window during asynchronous bundle
  installation. Added an initialization gate: links queue until protocol, auth,
  permission and menu setup finish. This is the weakest trust-boundary variant;
  a direct real-runtime injection test is required before closure.
- D009 Medium: native settings reused browser-specific notification copy and had
  no badge switch in Account. Added a native-only Dock switch and native wording
  in the existing Notifications surface. Browser rendering stays unchanged.

Validation so far: desktop unit 21/21; web typecheck passed; bundled native auth
callback fixture passed (duplicates, stale/cancelled attempts and subframes);
loopback transport proof passed (including four websocket paths); real local
backend password/refresh/three authenticated streams/upload/download/picture and
desktop registration passed. The real offline shelf reloaded after the server
was stopped. Runtime fixtures intercept OS notification presentation/association.

Initial harness failures were corrected: Electron entry top-level await delayed
ready; Postgres needed LC_ALL=C; pipe input was unsuitable for offline coordination;
provider tests needed their intended disposable DB policy. None required weakening
security or changing server source. The first fixture's native UI inputs and
sockets passed; later tests strengthen native download and cold-start coverage.

Remaining this turn: direct D007/D008 runtime proof, refreshed bundled auth smoke,
unsigned packaging, serial web unit checks, Fallow inventories/gate and complete
branch re-review. No clean verdict with these checks pending. Accepted release
limits are listed in desktop/README.md and the council evidence pack.
