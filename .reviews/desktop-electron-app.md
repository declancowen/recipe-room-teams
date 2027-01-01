# Review: Recipe Room bundled Electron app

Repository: declancowen/tuff. Branch: `t3/recipe-room-real-electron-desktop-app`.
Base: `9d5c96865490544b1672bc8ee4c281a6809fe219`.
Scope: `desktop/`, desktop-only workflows, the narrow web desktop adapter,
notification settings/copy, and these explicitly requested review records.
Rules: architecture-standards Build Mode, design/simplicity gates, diff-review
with separate correctness and maintainability passes, and Fallow companion checks.
No server/runner/plugin/iOS changes, publishing, deployment or main-checkout work.

Status: implementation review in progress. Signing, installed OS integration and
real provider credentials are release acceptance gates; no all-clear is claimed.
Hotspots: startup trust transfer, origin/IPC boundary, account recovery lifecycle,
protected file cookies, update integrity/consent, and release artifact ordering.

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
