# Recipe Room identity and assets

The product name is exactly **Recipe Room**. The mark is the official Heroicons
24px outline **chat-bubble-bottom-center**, the plain bubble without text lines.
The unmodified source is [chat-bubble-bottom-center.svg](../web/public/brand/chat-bubble-bottom-center.svg),
fetched from the [official source](https://raw.githubusercontent.com/tailwindlabs/heroicons/master/optimized/24/outline/chat-bubble-bottom-center.svg).
The [original MIT notice](../web/public/brand/HEROICONS-LICENSE) credits Tailwind
Labs, Inc. Keep it with the source and redistributed assets. The app's AGPL
license and upstream copyright/history remain in force separately.

The light palette uses accent `#302d28` / on-accent `#fffaf2`; dark uses
`#eeeae3` / `#282622`, the app's own accents (`web/test/first-frame.test.ts`). Inline `BrandMark` uses the app's accent token, so a saved
app theme works independently of the OS theme. Public SVGs adapt to the OS
scheme. Fixed PNG/desktop tiles use the light pair so their contrast does not
depend on the desktop wallpaper. Splash and launch assets have both themes.
No letter, tick, disc or text line is added to the official path.

Regenerate from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium   # once, if the browser is missing
pnpm icons
cd desktop
npm run icons                          # macOS: sips + iconutil
npm run installer-art                  # the Mac installer window's background
```

`CHROMIUM_PATH=/absolute/path/to/chromium pnpm icons` can use an existing local
browser. Generation never fetches a new icon or font. It writes theme-adaptive
SVGs, PNGs at 192/512/1024, favicon, iOS full-bleed icon, splash images, all launch
images and the generated React `BrandMark`. The same generation step refreshes all three agent-plugin icons and their MIT
notices. Plugin metadata and preparation are documented in
[the source guide](../agent-plugin/README.md). The desktop generator uses the 1024px
source to produce actual 16–1024px ICNS resources and a PNG-compressed 256px ICO.
`web/scripts/icon.mjs` remains a compatibility entry point to this generator.

The browser manifest/icon URL version is 3 and the iOS launch images' is 4, so
existing PWA installs can discover the changed artwork. Public/auth pages use the same source. Workspace/project
custom brands remain their own. The previous app's App Store banner, artwork,
upstream hosted offer and one-click deployment template are not used as this
fork's product identity.

Desktop `productName` is Recipe Room and `build.appId` is
`co.cowen.reciperoom`. App-data storage follows Electron's product name; old
Upstream Tuff Desktop data is not automatically migrated. Database names, package IDs,
cookies and opaque key labels keep their existing identities for installed clients.
Product-named browser keys migrate on read. New desktop builds expose
`window.recipeRoomDesktop`; the web adapter also accepts `window.tuffDesktop`
until those installed builds retire. The paired desktop/server sign-in code uses
`recipe-room-desktop-code:<challenge>`; the fixed server/app vector is `V2Y-8WE`
for `Pa1NQwpeSjYoIJqLyfinxhCcEJk_v3T641mLcJH12u0`. Deploy that server contract
before releasing desktop0.0.1; older provider-code derivations do not match it.
Shell scripts write `RECIPE_ROOM_*` and
accept the supported legacy environment aliases.
What connects an agent does not: its variables are `RECIPE_ROOM_*`, its folder
`~/.config/recipe-room`, and its plugin and runner are `recipe-room`. Production URL,
code-signing credentials, notarization and an update service remain unconfigured.
