# Recipe Room desktop

Recipe Room is an Electron app with its own built interface, native window and
menus, desktop notifications, Dock unread count and optional signed updates.
It uses the same React screens and server contracts as the browser. It does not
bundle a server, database or a second implementation of those screens.

The app identity stays `co.cowen.reciperoom`, and its normal data folder remains
**Recipe Room**. Install the first updater-enabled release by hand. The earlier
web wrapper cannot update itself into this version.

The update repository is **declancowen/recipe-room-teams**, taken from
`desktop/package.json` by the updater and packager. The release workflow checks
that repository explicitly. The owner must rename the repository before the
first release; the app does not use the previous repository's redirects.
The current bridge exposes only `window.recipeRoomDesktop`, `recipe-room:*`
IPC and `--recipe-room-*` arguments. The display-code label is
`recipe-room-desktop-code`; release it together with the matching server and web
rename. The app identifier, data folder, window file and session keys stay stable.

## Build and run

Use Node 22.12 or later and pnpm 9.15.4. From the repository root:

```sh
pnpm install --frozen-lockfile
npm ci --prefix desktop
npm run build:ui --prefix desktop
npm test --prefix desktop
npm run test:transport --prefix desktop
```

`build:ui` builds `shared-schema` and `web`, copies the interface to `desktop/ui`,
and records the source commit, whether the source was dirty, API contract version
and build time in `ui/BUILD-INFO.json`. Generated files stay out of Git. Packaging
always rebuilds the interface; the release build refuses dirty source and a stale
build manifest. The only new runtime dependency is **electron-updater 6.8.11**,
pinned in both package files, with its transitive semver fixed at **7.8.6** to avoid GHSA-rfgr-cjwv-66j6: it supplies update metadata parsing, architecture
selection, checksum validation and the platform updater. **ws 8.23.0** is a test-only dependency (the server already uses that version): Node has no built-in WebSocket server, and the transport proof uses real websocket frames rather than a hand-written protocol. No extra web dependency
or local HTTP server is introduced in the installed app.

Ordinary development still works with Vite and its same-origin proxy:

```sh
profile=$(mktemp -d)
RECIPE_ROOM_USER_DATA="$profile" RECIPE_ROOM_URL=http://localhost:5180 \
  npm start --prefix desktop
```

For the bundled interface against a local server, use a separate data directory:

```sh
profile=$(mktemp -d)
RECIPE_ROOM_BUNDLED=1 RECIPE_ROOM_USER_DATA="$profile" \
  RECIPE_ROOM_URL=http://127.0.0.1:8811 npm start --prefix desktop
```

These overrides apply only to development. Installed builds always load their
bundled interface and the HTTPS origin in `config.json`; they ignore `RECIPE_ROOM_URL`
and the data-directory override. Keep that configuration an origin, without a
path, query, embedded credentials or fragment.

```sh
# macOS: DMG and ZIP for arm64 and x64, never publishes
npm run dist:mac --prefix desktop
# Local unpacked arm64 build, explicitly unsigned; updates stay disabled
CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack --prefix desktop -- \
  --mac --arm64 -c.mac.identity=null
```

Outputs are in `desktop/dist`. Windows packaging remains available through
`dist:win`; there is no Windows signing or release pipeline in this change and
Windows updates remain manual. Linux has no packaging target.

## How loading stays safe

The app's Electron **session protocol handler** serves the bundled page and assets
at the configured server origin. `/api`, `/auth`, `/ws`, OAuth exchanges and
uploads still reach that exact server through Chromium's network stack. Cookies,
TLS checks, streaming requests and the existing first-frame websocket auth remain
in place. No CORS exception or server change is needed. A custom app scheme with
an explicit API base would change every origin-based socket, upload, auth and
file path, and separate the file cookie from the page; it offers no benefit here.

Only documents supplied by the bundle receive `window.recipeRoomDesktop`, and only the
main frame may use IPC. The main process also checks the sender and frame on
every call. API/auth documents cannot navigate the privileged window; an API HTML
response is sandboxed with scripts disabled. The bundle's script policy permits
only its local `/assets/` files and hashed inline bootstrap scripts. A missing
asset never falls back to a remote deployment. External links still open in the
system browser. Download links under `/api/blob/` use the app's own session,
including its file cookie, and save without navigating a privileged page.

`webSecurity`, `contextIsolation` and `sandbox` stay on; `nodeIntegration`, remote
execution, webviews, camera, microphone and clipboard reads stay off. The auth
bridge keeps its original fixed vocabulary. General app links use
`recipe-room://open/studio/project/tasks/42`. The separate
`reciperoom-desktop://signin?handoff=hof_…` and `linked?linked=lkd_…` return parser
still accepts only its original shapes during a matching native attempt. App
links accept paths only, with no target URL, query, credentials or auth/API route.

The **service worker is disabled inside the bundled app**. Otherwise a worker
retained by the wrapper could replace the shipped interface with a server build.
On startup the app removes only workers and their CacheStorage, preserving
localStorage, IndexedDB, account data and drafts. The browser keeps its worker.
Offline reading uses the existing account/workspace shelf and offline band;
pictures and files are still unavailable offline according to the app's rules.

## Native behavior and settings

Tabs, shortcuts, the 44px draggable strip, traffic lights, window bounds and theme
colors retain their existing contracts. The window opens immediately. Closing a
macOS window hides it so its existing `/ws/me` connection can keep hearing desktop
push; quitting ends delivery. This is not APNs and cannot notify while the app is
quit. There is no background daemon or extra socket.

Account → Notifications uses the existing switch and test button to register the
server's `desktop` device kind. Worker-selected `push` events arrive on `/ws/me`;
the app never turns ordinary activity into extra notifications. The native
Desktop menu also controls notifications and the Dock unread count. A notification
for the same screen (including a highlighted reply or filtered URL) in the focused window is suppressed; clicking another opens
its path in the existing renderer. Native presentation still depends on macOS
notification permission and Focus settings. **Open at Login is off by default**
and is available in the Desktop menu of an installed app.

The updater checks in the background after launch and every six hours, downloads
quietly, and offers **Later** or **Restart to Update**. The app menu also has
**Check for Updates** and **Restart to Update**. It never forces a restart and
`autoInstallOnAppQuit` is disabled. Only a signed, installed macOS app checks.
Unsigned development builds say why checking is unavailable.

Desktop tags are `desktop-vX.Y.Z`, separate from the server's `vX.Y.Z` releases.
The stock GitHub updater's `/latest` can select a server release, so a small
selector reads at most 300 public releases, ignores server tags, drafts and
prereleases, and points electron-updater at the selected GitHub Release's normal
`latest-mac.yml`. Metadata must match the selected newer version, name only local
ZIP/DMG asset basenames and contain SHA-512 hashes. electron-updater verifies
archive checksums. Squirrel.Mac checks the new app's signing identity against the
installed app before installation. A failed verification leaves the app running.
Squirrel is prepared only after **Restart to Update** is explicitly chosen;
choosing Later leaves ordinary quits unarmed. Once native verification finishes,
the app saves the latest words, then allows the updater to close its windows.
No GitHub token is shipped. If desktop releases become buried behind 300 newer
server releases, expand discovery deliberately before shipping another update.

`/health` is checked without delaying startup. Its `api_version` is the server's
maximum accepted header version: the existing server accepts older versions.
Compatible versions keep working. A newer bundled API or an advertised future
`min_api_version` outside the bundle's range produces a plain native message
with a way to check for updates. An unreachable server means offline, not an
ended session or an incompatible version. No cached data is removed.

Before a reload, quit or update restart, the app asks the renderer to preserve
its typed text and flushes browser storage. As each text input, textarea or
editable body changes, a recovery copy is saved locally for the signed-in account;
password and authentication fields are excluded. This also protects editors that
have no durable draft of their own. If storage cannot save it, the requested
restart is refused. **File → Copy Recovered Text** copies it for manual recovery.
Existing structured chat drafts keep their own normal restoration. Recovery is
plain text, not an automatic reconstruction of an unsaved dialog, attachment or
editor selection. Signing out removes `recipe-room:desktop-*` recovery and
registration keys along with the app's existing account data and drafts.
No recovery text is sent to the native process except on that explicit copy action.

## Local acceptance and screen comparison

Nothing below uses production or the installed `/Applications/Recipe Room.app`.
The server script starts its own temporary Postgres on **5471**, migrates and seeds
only that database, then starts the API on **8811**. It ignores inherited server
credentials and never runs the destructive server `pretest` script. On macOS set
`LC_ALL=C` (the script does), and use Homebrew PostgreSQL 16; `POSTGRES_BIN` can
select another installation. Stop the controller PID it prints to remove its
server, database and private temporary logs.

If the checked-out server still derives the previous desktop sign-in label,
this QA launcher makes a temporary source copy and changes only that label and
its fixed test vector. It prints **QA ONLY** and leaves the checkout unchanged.
This proves the coordinated new contract locally; it does not prove compatibility
with an older deployed server. Once the matching server half lands, no temporary
patch is used. Provider credentials are never inherited by this fixture.

```sh
node desktop/scripts/local-server.mjs --auth-contract
# In another terminal, after it says ready:
node desktop/scripts/runtime-smoke.mjs
# A transport-only loopback fixture, after stopping the real QA server:
npm run test:transport --prefix desktop
# The native handoff runtime fixture uses its own ephemeral loopback port:
ELECTRON_PATH="$(node -p "require('./desktop/node_modules/electron')")" \
  node desktop/scripts/auth-smoke.mjs
```

For the offline acceptance, run `DESKTOP_OFFLINE_PROOF=1 node
desktop/scripts/runtime-smoke.mjs --with-server` to let the test start and stop its own disposable server. The smoke then
reloads the app with the server unavailable and checks the stored view.

To compare screens against the same local server, first run `build:ui` and
`local-server.mjs`, then in two terminals:

```sh
node desktop/scripts/compare.mjs old
node desktop/scripts/compare.mjs new
```

`old` archives only `desktop/` from **9d5c9686** into a temporary directory; `new`
uses this branch's bundled interface. Both target `http://127.0.0.1:8811`, use
separate disposable app-data folders and intercept OS protocol registration.
They share only server-side data. The local fixture account is the one documented
in `server/scripts/dev.ts`; sign in separately to each. At most two windows are
needed. Quit both when done; neither launcher uses the installed app or its data.
Use the browser at that same loopback address for the third comparison only after
closing one Electron window.

After packaging, review the exact app resources against that same local server:

```sh
node desktop/scripts/compare.mjs packaged 'desktop/dist/mac-arm64/Recipe Room.app'
# Automated package sign-in/security check, while the QA server is running:
node desktop/scripts/packaged-smoke.mjs 'desktop/dist/mac-arm64/Recipe Room.app'
```

This launcher imports the package's own `app.asar` main process, preload and UI
using the same pinned Electron runtime, a disposable profile and development-only
loopback configuration. It leaves the `.app` unchanged and prevents OS protocol
registration. Launching the `.app` directly instead uses its production HTTPS
configuration; do not do that for local acceptance. Automatic updates stay off
in this isolated unsigned review launch.

The old archive's bridge/channel/argument names are adjusted in that temporary
copy so the renamed web interface can recognize it. Its loading, window, menus
and rendering otherwise remain the base wrapper. Use password sign-in for screen
comparison; its old provider display-code derivation is intentionally unchanged.

## Desktop release workflow and exact secrets

`.github/workflows/desktop-release.yml` is configuration only until the owner
runs it. It triggers on `desktop-v*` tags or a manual run naming an existing tag,
and verifies the tag against `desktop/package.json`. With tag-only environment protection, run dispatch from that same tag, for example `gh workflow run desktop-release.yml --ref desktop-v0.1.2 -f tag=desktop-v0.1.2`. It does not trigger the
server's `release.yml` (`v*.*.*`) and does not deploy the web app.

Create a GitHub **environment named `desktop-release`**, add required reviewers,
restrict deployment tags to `desktop-v*`, and protect those tags from unreviewed
creation or replacement. Review the tagged commit before approving the environment.
Add exactly these environment secrets through GitHub Settings → Environments;
never paste their values into chat, the repository or a workflow file:

| Secret | How the owner makes it |
| --- | --- |
| `CSC_LINK` | Join the Apple Developer Program. In Keychain Access make a certificate signing request; use it to create a **Developer ID Application** certificate in Apple's developer portal. Install the certificate, then export that certificate **with its private key** from My Certificates as a password-protected `.p12`. Base64-encode the `.p12` and put the resulting value in this secret. Keep the original outside this repository. |
| `CSC_KEY_PASSWORD` | The password chosen when exporting that `.p12`. |
| `APPLE_ID` | The Apple account used for notarization, with access to that developer team. |
| `APPLE_APP_SPECIFIC_PASSWORD` | At Apple's account website, under Sign-In and Security → App-Specific Passwords, create a password for desktop notarization. Store it here, not the account's normal password. |
| `APPLE_TEAM_ID` | The ten-character Team ID shown under Membership Details in the Apple developer account. |

No personal access token is required: the publish job uses GitHub's scoped
`GITHUB_TOKEN`. Missing signing secrets stop the job before packaging. Actions are
pinned to commits; build has read-only repository access, and only the final
publish job can write Releases. Secrets are present only in the protected release
jobs, never in the pull-request test job.

On a macOS runner the workflow installs, tests, builds the interface, packages both
architectures with Developer ID and hardened runtime, notarizes and verifies the
apps and DMGs, staples and checks tickets, and verifies the signed apps inside the
ZIPs. Because stapling changes DMG bytes, it recomputes and verifies update hashes
afterward. The final job checks artifact checksums, uploads DMGs, ZIPs, metadata
and checksums to a draft GitHub Release, then publishes only after all preceding
checks pass. It refuses to replace an already published release. The separate
`desktop-test.yml` runs light unit checks for desktop changes without secrets.

## What remains unproven

Local unsigned tests establish loading, local auth transport, offline storage,
native callback policy, download integrity checks and update state behavior.
They do **not** establish Developer ID signing, notarization/stapling, Gatekeeper,
a real signed upgrade, native rejection of a differently signed update, or a
live provider login. Those need the owner's Apple credentials, a signed installed
build and (for OAuth) configured provider credentials. The workflow has not been
run as part of this change. Before publishing, install the first signed build,
exercise a correctly signed upgrade and tampered/wrong-signer fixtures on arm64
and x64, verify unsent text and drafts, and test provider MFA/link/cancel flows.
The local runtime fixture substitutes only the OS notification constructor in a temporary source copy, controls the foreground-state input, and intercepts protocol registration; installed associations and actual macOS notification delivery also
need that signed-device acceptance. Browser pop-up printing retains the existing
single-window shell limitation; it was not expanded into another native window.
