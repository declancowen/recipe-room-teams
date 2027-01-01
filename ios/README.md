# Recipe Room for iPhone and iPad

A native SwiftUI front end for the existing REST API. Minimum iOS/iPadOS 27;
Swift 6 language mode; no third-party app packages. The confirmed app identifier
is `teams.reciperoom.mobile`. Nothing here has been uploaded or signed.

`Core/` is one package with inward-only dependencies: RecipeRoomCore owns the
contract, session, answers, routes and rich-text safety; RecipeRoomUI owns
presentation; the app shell will depend on both. Gallery is a macOS design tool,
not the shipping UI chrome. Core can be tested without an iOS SDK.

Run from the repository root:

```sh
node ios/scripts/sync.mjs
./ios/scripts/check.sh
swift run --package-path ios/Core --jobs 1 Gallery /absolute/path/outside/repository
```

The sync step uses the repository's existing esbuild and Playwright dependencies.
`RECIPE_ROOM_NODE_MODULES` can point to an installed dependency folder and
`CHROMIUM_PATH` to an existing Chromium executable. It never installs tools.
Generated contracts tolerate unknown enum values, words come from the web's
English registry and token colours are computed by Chromium from theme.css.
Do not edit generated files. `--check` detects drift.

With command line tools, the check script supplies the testing macro plugin path.
Use `@LocalState`, not `@State`, and keep iOS adapters in `Seams/`. Gallery renders
content in an offscreen NSHostingView window. Its bars and sidebar are labelled
design stand-ins. Real system bars, safe areas, keyboard, touch, VoiceOver and
all iOS-specific adapters require a simulator pass after Xcode is installed.

No document editing or release lane is included in this pass. A rich document
must never be saved by a native editor unless its whole JSON round-trips and
every node and mark is supported. Unknown blocks remain intact and are labelled.

Resource licences: Geist is redistributed under the SIL Open Font License in
`Resources/Fonts/OFL.txt`; the application remains under this repository's AGPL.
