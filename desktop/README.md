# Recipe Room desktop

Recipe Room is an Electron app with its own built interface, native window and
menus, desktop notifications, Dock unread count and optional signed updates.
It uses the same React screens and server contracts as the browser. It does not
bundle a server, database or a second implementation of those screens.

The app identity stays `co.cowen.reciperoom`, and its normal data folder remains
**Recipe Room**. Install the first updater-enabled release by hand. The earlier
web wrapper cannot update itself into this version. The first release is
**0.0.1**, tagged **desktop-v0.0.1**; later desktop versions count up from here,
independently of web/server versions.

Quit the earlier **0.1.2** wrapper before manually replacing it. If Finder warns
that the new app has a lower version, confirm the intentional replacement. The
wrapper has no updater and performs no version migration or version-based data
lock. The new app keeps its app identifier, normal data folder, window file,
session/device keys and drafts; its About window and bridge report its own 0.0.1.
The old wrapper is outside the new desktop update channel: automatic downgrade
refusal applies to later updater-enabled desktop releases.

The update repository is **declancowen/recipe-room-teams**, taken from
`desktop/package.json` by the updater and packager. The release workflow checks
that repository explicitly. The owner has renamed the repository; the app uses
the canonical address directly, without the previous repository's redirects.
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
# macOS signed distribution: use the guarded local command below.
# dist:mac is reserved for the protected CI certificate path.
# Local unpacked arm64 build, explicitly unsigned; updates stay disabled
CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack --prefix desktop -- \
  --mac --arm64
```

The DMG window is `build.dmg` in `package.json` over `assets/installer.png` and its
`@2x`, which electron-builder joins into one Retina image. The app, the
Applications link and their names are real Finder items; the picture holds only
the wordmark, two cards and the arrow. Its size sets the window's (640 × 408), as
electron-builder ignores `dmg.window` beside a background. After moving an icon,
run `npm run installer-art --prefix desktop`: it draws the cards around the
positions in `package.json` and stops if they no longer fit. It needs the root
install and a Playwright Chromium, or `CHROMIUM_PATH`.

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

The native window follows the **choice** in Account → Preferences: Light, Dark
or System. That choice is remembered before the next window is created. System
continues following macOS after an explicit override is removed; it is not saved
as the currently resolved light/dark color. Older saved window state defaults to
System. Sign-in follows the saved choice, while access pages that already force
Dark give the native window that same appearance without replacing the preference.

Account → Notifications uses the existing switch and test button to register the
server's `desktop` device kind. Worker-selected `push` events arrive on `/ws/me`;
the app never turns ordinary activity into extra notifications. The native
Desktop menu also controls notifications and the Dock unread count. A notification
for the same screen (including a highlighted reply or filtered URL) in the focused window is suppressed; clicking another opens
its path in the existing renderer. Native presentation still depends on macOS
notification permission and Focus settings. **Open at Login is off by default**
and is available in the Desktop menu of an installed app.

The updater checks in the background after launch and every six hours and
downloads quietly. While it downloads, a progress bar stands at the sidebar's
foot; once it is ready, a **Restart to update** button stays there until the app
is restarted. **Check for Updates** and **Restart to Update** in the app menu open
one window in the page, which follows the check, the download and a failure;
**Later** only shuts it. A background check opens no window. If a restart was
asked for and the app could not confirm the unsent text was kept, it stays open
and the window says so. It never forces a restart and `autoInstallOnAppQuit` is
disabled. Only a signed, installed macOS app checks. Unsigned development builds
say why checking is unavailable.

The page hears a state, a version, a whole percentage and which step failed, and
may ask for the state, a check or an install; none of them takes an argument and
each is answered only to the app's own page (`updateRequests` in
`src/updates.js`). A page that shows no updates, such as the offline one, leaves
the two menu items to native messages.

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

The QA launcher uses the actual checked-out server source. It checks the native
and server display-code labels before starting Postgres and refuses a mismatch;
it never patches either source or the test vector. Provider credentials are
never inherited by this fixture. The paired label still has to reach the deployed
server before releasing the desktop app.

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
desktop/scripts/runtime-smoke.mjs --with-server --auth-contract-full` to let the test start and stop its own disposable server. The smoke then
runs the complete provider contract file directly (without server pretest), then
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
and verifies the tag against `desktop/package.json`. With tag-only environment protection, run dispatch from that same tag, for example `gh workflow run desktop-release.yml --ref desktop-v0.0.1 -f tag=desktop-v0.0.1`. It does not trigger the
server's `release.yml` (`v*.*.*`) and does not deploy the web app.

For the first release, keep this order:

1. Deploy the reviewed phone web release.
2. Merge that main into the desktop branch and build/test the bundled interface.
3. Put the reviewed desktop branch in main and deploy its web/server release,
   including the matching `recipe-room-desktop-code` provider contract. Verify
   that deployment before continuing. Keep the web bridge's installed-app alias
   until the old app is replaced.
4. Only then create `desktop-v0.0.1` on that reviewed main commit. The tagged
   desktop workflow builds and verifies signed installers automatically.

The local provider-code test must use the merged server source without the QA
launcher's disposable label patch. An older deployed server cannot validate the
new app's display code, even though password sign-in still works.

Use the GitHub **environment named `desktop-release`**, restricted to deployment
tags `desktop-v*`. The owner has removed required reviewers: there is no manual
approval step. Keep the signing secrets scoped to that tag-only environment.
Add exactly these environment secrets through GitHub Settings → Environments;
never paste their values into chat, the repository or a workflow file:

| Secret | How the owner makes it |
| --- | --- |
| `CSC_LINK` | Base64 of the owner's approved password-protected Developer ID Application `.p12` for team `Y4RT2Q3K9R`. It is already configured in the protected environment. Use the existing owner-controlled backup for an authorized rotation; do not export anything from this Mac's keychain. Local builds use the existing keychain directly. |
| `CSC_KEY_PASSWORD` | The password for that approved `.p12` backup, already configured in the protected environment. |
| `APPLE_API_KEY_P8` | The base64 contents of the App Store Connect team API key's `.p8`. The owner creates a team key in App Store Connect → Users and Access → Integrations → App Store Connect API, chooses an appropriate role (Developer is documented for notarization; coordinate the later TestFlight lane), and downloads the key once. Keep the original outside this repository. |
| `APPLE_API_KEY_ID` | The Key ID shown beside that API key in App Store Connect. |
| `APPLE_API_ISSUER` | The Issuer ID shown for the team's API keys. |

These are exactly the five release secrets. No Apple ID, app-specific password or
team-ID secret is used. The expected team is public: `Y4RT2Q3K9R` in the workflow,
checked against `releaseTeamId` in package metadata. The runner decodes the `.p8`
into a 0600 file under its temporary directory, sets **`APPLE_API_KEY` to that
file path**, and removes the directory on success, failure or cancellation. The
same file, Key ID and Issuer ID are used by `notarytool` for the DMGs. The base64
value is removed from the environment before the build runs.

The variable names were checked against [Electron Builder's version-26 macOS
documentation](https://www.electron.build/v26/docs/mac/#notarize) and the installed
**26.18.0** `MacTargetHelper.getNotarizeOptions`; a unit test exercises that exact
parser without signing or accessing credentials. The default signer in that
version can pass a selected identity onward by common name, so local signing uses
a small hook to preserve the chosen fingerprint through the existing signer.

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
checks pass. Both draft creation and publication explicitly set `--latest=false`,
so a desktop release cannot replace the server updater's latest release. It refuses to replace an already published release. The separate
`desktop-test.yml` runs light unit checks for desktop changes without secrets.

## Signed local build, before any release workflow

Only the owner runs this after supplying credentials. No signing, notarization,
keychain export or secret creation is part of ordinary build/test commands.
The two valid keychain identities have the same name; **never select by name**.
Use only the owner-approved identity's complete 40-character SHA-1 fingerprint from the owner's local
`security find-identity -v -p codesigning` output. Do not paste it into chat or
commit it. The preflight requires exactly one valid Developer ID Application
identity matching that fingerprint and the expected team; missing, ambiguous,
name-only or wrong-team selections fail before any build.

The owner creates **`desktop/signing.local.json`**, which is ignored by Git, with
mode **0600**. It contains only local settings, using these placeholders:

```json
{
  "identitySha1": "<chosen 40-character fingerprint>",
  "apiKeyPath": "/absolute/path/to/AuthKey_KEYID.p8",
  "apiKeyId": "<Key ID>",
  "apiIssuer": "<Issuer ID>"
}
```

Keep the original `.p8` outside the repository. The local command copies it to a
0600 temporary file and always removes that copy; it never exports a certificate
or imports one into a keychain. It clears inherited Apple-ID and `.p12` settings,
preserves the exact fingerprint in the app signer and DMG signer, and never
publishes. These commands are explicit owner actions, not instructions for an
agent to run without signing authorization:

```sh
# Read-only identity and key-format preflight; does not sign or notarize
npm run dist:mac:local --prefix desktop -- --check
# First local Apple Silicon signed/notarized app and installers
npm run dist:mac:local --prefix desktop -- --arm64
# Both architectures, using the same verification as CI
npm run dist:mac:local --prefix desktop
```

Results are isolated under `desktop/dist/local-signed`. The command signs with
the selected keychain identity, notarizes the apps, verifies team/app identity,
stapling and Gatekeeper, submits/staples/checks the DMGs with the API key, checks
the signed apps inside ZIPs, and refreshes/verifies update metadata afterward.
CI always requires both architectures; an explicit local `--arm64` or `--x64`
verifies that architecture only. Ordinary unsigned `pack` remains development
and review only, with updates disabled. See [RELEASE.md](RELEASE.md) for the
first signed install and upgrade acceptance sequence.

## Changes outside desktop

These are the desktop-owned changes relative to the integrated web release at
`a5d6c72b`. Earlier owner-authorized rename and interface merges are separate.
The owner subsequently authorized the narrow paired server contract below.
No runner, plugin or iOS source was changed for desktop.

| Path under `web/` | Reason |
| --- | --- |
| `src/data/desktop.ts` | Narrow native adapter, existing desktop push registration, badge count and link events. Reuses `/ws/me`. |
| `src/data/push.ts` | Route existing notification controls to the native adapter inside Electron. |
| `src/main.tsx` | Receive native app links and skip service-worker registration only in bundled mode. |
| `src/ui/app/useAppPlace.ts` | Start/stop native push with the existing account/workspace lifecycle. |
| `src/ui/account/sessions.tsx` | Native notification wording and Dock preference in the existing Notifications section. |
| `src/words/desktop.ts` | Native English copy matching the existing native menus. |
| `src/data/api.ts` | Remove new account-bound desktop recovery/registration keys on sign-out. |
| `src/data/desktopBridge.ts` | Type the optional native theme choice. |
| `src/data/theme.ts` | Send Light/Dark/System choice with the existing chrome colors. |
| `src/ui/Access.tsx` | Give existing forced-dark recovery/confirmation pages matching native chrome. |
| `src/ui/SignUp.tsx`, `Setup.tsx`, `Join.tsx`, `Connect.tsx` | Give their existing forced-dark appearance matching native chrome. |
| `src/ui/app/signIn.tsx`, `hostSignIn.tsx` | Apply the saved theme and follow System while on sign-in. |
| `src/theme.css` | Windows, panels and menus drawn over the title strip take clicks instead of moving the app window, and a file's name and a picture's count stand clear of the window buttons. Scoped to `[data-mac-app]`, so nothing changes in a browser. |
| `test/desktop-theme.test.ts` | Verify both system appearances, deferred System round-trip and preference preservation. |

The other new files outside `desktop/` are `.github/workflows/desktop-test.yml`
and `desktop-release.yml`, plus the owner-requested review ledger and independent
review pack under `.reviews/`. No web deployment workflow was added.

The paired contract commit also changes `server/src/http/access.ts` (only the
display-code label), `server/test/github-sign-in.test.ts` (matching vectors),
`docs/api.md` and `docs/branding.md` (that same contract and release dependency).
It takes no retirement migration or credential reseal, and preserves the web
adapter for the app currently installed. `desktop/test/signin.test.js` checks the
actual private native code function against the same public server vector.

## What remains unproven

Local unsigned tests establish loading, local auth transport, offline storage,
native callback policy, download integrity checks and update state behavior.
They do **not** establish Developer ID signing, API-key notarization/stapling, Gatekeeper,
a real signed upgrade, native rejection of a differently signed update, or a
live provider login. Those need the owner's Apple credentials, a signed installed
build and (for OAuth) configured provider credentials. The workflow has not been
run as part of this change. Before publishing, install the first signed build,
exercise a correctly signed upgrade and tampered/wrong-signer fixtures on arm64
and x64, verify unsent text and drafts, and test provider MFA/link/cancel flows.
The local runtime fixture substitutes only the OS notification constructor in a temporary source copy, controls the foreground-state input, and intercepts protocol registration; installed associations and actual macOS notification delivery also
need that signed-device acceptance. Browser pop-up printing retains the existing
single-window shell limitation; it was not expanded into another native window.
