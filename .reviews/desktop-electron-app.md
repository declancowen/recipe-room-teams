# Review: Recipe Room bundled Electron app

Repository after owner-managed rename: declancowen/recipe-room-teams. Branch: `t3/recipe-room-real-electron-desktop-app`.
Base: `9d5c96865490544b1672bc8ee4c281a6809fe219`.
Scope: `desktop/`, desktop-only workflows, the narrow web desktop adapter,
notification settings/copy, and these explicitly requested review records.
Rules: architecture-standards Build Mode, design/simplicity gates, diff-review
with separate correctness and maintainability passes, and Fallow companion checks.
No desktop-owned server/runner/plugin/iOS changes, publishing, deployment or main-checkout work. The owner separately authorized merging rename base 8b9ff624 into this branch.

Status: implementation review in progress. Signing, installed OS integration and
real provider credentials are release acceptance gates; no all-clear is claimed.
Hotspots: startup trust transfer, origin/IPC boundary, account recovery lifecycle,
protected file cookies, update integrity/consent, and release artifact ordering.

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
