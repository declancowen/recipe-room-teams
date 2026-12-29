# Recipe Room

An independent AGPL-3.0-only Electron shell, written from scratch. One window and
one webContents; the web app draws its tabs and 44px draggable title strip.

## Run

Use Node 22.12 or later. Start the web app and API separately, then:

```sh
cd desktop
npm ci
npm start                         # http://localhost:5180
TUFF_URL=http://localhost:5180 npm start  # optional development override
npm test
```

This folder is independent of the pnpm workspace. OS app-data storage is named
**Recipe Room**. Existing Tuff Desktop local data is not migrated automatically. Window bounds, maximization
and strip colors are saved in `window.json`; bounds are fitted to a visible display.

## Configure and package

The packaged app targets `https://teams.reciperoom.io`. That origin must serve
the deployed app before an installer is released. Check these before shipping:

- `config.json`: `url` is the deployed **HTTPS** app. Empty/HTTP values fail
  packaging, including direct electron-builder calls. Packaged apps ignore
  `TUFF_URL`. Serve the app, API, authentication and WebSocket through that origin.
- `package.json`: the stable app identity is `co.cowen.reciperoom`, with display name
  **Recipe Room**. Keep it stable across updates. Increase `version` for each release.
  Signing, notarization and automatic updates remain unconfigured.
- `assets/`: ICNS/ICO files use this repo's `web/public/icon-512.png`. Regenerate on
  macOS with `npm run icons` if the mark changes; no image dependencies. The source is the licensed Heroicons outline bubble;
  see [brand assets](../docs/branding.md).

```sh
npm run dist:mac  # on macOS: DMG + ZIP, arm64 and x64
npm run dist:win  # on Windows: NSIS, x64 and arm64
# Local unpacked macOS build, explicitly unsigned:
CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack -- --mac --arm64 -c.mac.identity=null
```

Output is in `dist/`. These commands never publish. The shell bundles no server;
its configured deployment must already be running.

## Sign and ship later

The owner signs and deploys it themselves. Keep credentials outside the repo.
For macOS, they install Xcode command-line tools and their **Developer ID
Application** certificate/private key in Keychain, or supply `CSC_LINK` and
`CSC_KEY_PASSWORD` privately. Hardened runtime is enabled. They set `APPLE_ID`,
`APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` for notarization (or App Store
Connect API-key credentials), enable `build.mac.notarize: true` and
`build.forceCodeSigning: true`, and run `npm run dist:mac`. electron-builder signs,
notarizes and staples. They verify with `codesign --verify --deep --strict`,
`spctl --assess --type execute` and `xcrun stapler validate`, and test downloaded
artifacts on both architectures. See the
[macOS signing guide](https://www.electron.build/v26/docs/features/code-signing/code-signing-mac/).

On Windows they configure Authenticode signing through their certificate's
hardware token/HSM or cloud service, or an exportable PFX where permitted
(`CSC_LINK` / `CSC_KEY_PASSWORD`). Enable `build.forceCodeSigning: true`, timestamp
and verify both the app and installer, and test on Windows. See the
[Windows signing guide](https://www.electron.build/v26/docs/features/code-signing/code-signing-win/).

They ship signed artifacts on their chosen HTTPS download host, with the license
and corresponding source for the shipped version, including this shell and build
instructions. `LICENSE` is copied from this repository. Keep Electron current.

Auto-update is absent. To add it, install `electron-updater` as a runtime
dependency, configure a real electron-builder `publish` target, then call
`autoUpdater.checkForUpdatesAndNotify()` after ready only when packaged. Handle
errors and test signed upgrades before publishing update metadata. Until then,
they distribute updated installers manually.

## Page contract and limits

The configured origin's main frame gets `window.tuffDesktop`: `version`,
`platform`, `onCommand(cb)` with unsubscribe, `closeWindow()`, and
`setChrome({ color, ink })` (both `#rrggbb`), and `auth`. The page subscribes to the agreed
commands, closes the native window on the last tab, sets drag/no-drag regions and
reserves controls with `env(titlebar-area-x/y/width/height)`. It calls `setChrome`
on mount and theme changes. Both platforms enable a 44px overlay; macOS traffic
lights are positioned at `(12, 15)`, centred with the web controls; Windows controls use the supplied colors.
The native controls and page tabs share the same 44px row, including when the
window is narrower than the web app’s desktop breakpoint.

Tab shortcuts are Cmd/Ctrl+T/W, Ctrl+Tab / Ctrl+Shift+Tab and Cmd/Ctrl+1–9.
Navigation is Cmd+[/] on macOS, Alt+Left/Right on Windows. Sidebar is Ctrl+Cmd+S
on macOS, Ctrl+Alt+S on Windows. Ctrl+B and Ctrl+Shift+S stay available for editor
bold/strikethrough; bare `c` and Cmd/Ctrl+K stay with the page.

- Password sign-in uses the existing page flow and persistent storage.
  Google/Apple/GitHub/OIDC use the system browser through the narrow `auth`
  bridge. The main process keeps a fresh verifier and opens this deployment's
  existing `app_client=desktop` start. The browser asks for the code displayed
  in Recipe Room before offering **Open Recipe Room**. Only the active native
  attempt exchanges its short-lived, device-bound handoff; MFA and recovery
  codes are entered in the app. Browser sessions remain independent.
  Account's **Connect** uses the existing password/code proof, native link
  ticket and originating session. It changes a way in, without replacing the
  current session. Leaving the page or closing the window cancels pending work.
- `auth` exposes only `start`, `wait`, `code`, `link`, `waitLink` and `cancel`.
  IPC requires the configured origin's main frame. The return scheme is
  `reciperoom-desktop`, with only `signin?handoff=hof_…` or
  `linked?linked=lkd_…` accepted during an active matching attempt. It accepts
  no target URL or general navigation/request command. Tickets are one-use;
  cancellation, expiry and unexpected returns cannot install a session.
- Same-origin `window.open` / `target=_blank` navigates the existing webContents;
  it creates no page tab or native window. Other origins (including workspace
  domains) and `mailto:` open externally. Other schemes and foreign frame
  navigations are blocked.
- Failed document loads show a local light/dark page with **Try again**. API-only
  failures use the page's own error UI; a production service worker may serve
  cached content instead of the local offline page.
- Downloads, spellcheck and file pickers retain Electron defaults; page file
  drag/drop is preserved. Only own-origin notifications, sanitized clipboard
  writes and fullscreen are allowed. Clipboard reads, camera, microphone,
  geolocation and other permissions are denied. Native/background push delivery
  is not configured.
- macOS was exercised locally. Windows, signing and notarization were not tested
  here. Linux is reported by the bridge but has no packaging target.

## Authentication release acceptance

Serve web, `/auth`, `/api` and WebSocket paths through the configured HTTPS
origin. Set backend `APP_URL` to exactly that origin and use the same origin in
desktop `config.json`. Register Google's **web** callback as
`https://YOUR-DOMAIN/auth/oauth/google/callback` and its authorized JavaScript
origin as `https://YOUR-DOMAIN`. The provider does not redirect to the custom
desktop scheme; the backend/browser completes that handoff. Apple, GitHub and
OIDC are optional and appear only when configured, each with the corresponding
`/auth/oauth/{provider}/callback` under this deployment.

`build.protocols` registers `reciperoom-desktop` in packaged artifacts. Install
the signed app before testing **Open Recipe Room** from a browser. Check both
an already-running app and an app launched from the link on macOS and Windows;
a cold app has no pending verifier and cannot redeem the old link. Start again in the app.
Verify Google with a new invitation and an existing password account, MFA,
recovery codes, cancel/retry, expired return, logout/relaunch, and Account's
Connect/Remove. Use actual deployment credentials and verified Resend sender
for that final acceptance; keep them outside this repository.

The optional local runtime test uses a separate QA app/storage and ephemeral
loopback port. It intercepts OS protocol registration and real browser opening:

```sh
ELECTRON_PATH=/path/to/Electron pnpm test:desktop-auth
```

It exercises the real main/preload modules and the `open-url` and
`second-instance` handlers, including cancelled, repeated and stale callbacks.
It does not establish an installed OS association or a real provider login.
See [the auth verification ledger](../.audits/auth-flows.md) for exact evidence.
