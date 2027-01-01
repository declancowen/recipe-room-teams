# Recipe Room for iPhone and iPad

A SwiftUI front end for the existing Recipe Room Teams REST API. Minimum
iOS/iPadOS 27 and macOS 27 for the design tool; Swift 6 language mode; no
third-party app packages. The app identifier is `teams.reciperoom.mobile`, the
marketing version is `0.0.1`, and the build is `1`, all set in
`Config/Base.xcconfig`. Read `RELEASE-NOTES.md` before any release work.

This branch implements the foundations, the native destination designs, the
Phase 1 thin slice, Phase 2 readers and task writing. The coordinator has checked
the redesigned reading screens on a simulator; task writing and keyboard
acceptance are the next native checks. This implementation worktree has not
pushed, uploaded, deployed or signed for distribution.

## Source boundaries

`Core/` is one package. `RecipeRoomCore` owns generated DTOs, HTTP, sessions,
protected answer caching, routes, rights and rich-text safety. It imports no UI.
`RecipeRoomUI` owns generated design tokens/words, typed presentation models,
components, screens, per-window navigation and the native shell. UIKit adapters
are isolated in `Seams/`, with small macOS stand-ins. `App/` only creates the
process runtime and window root. `Gallery` and `Probe` are local verification
executables; they are not included in the app.

Screens use `@LocalState` (a SwiftUI.State alias), not additional state macros.
There is one process session and live hub, scoped answers and a route/tab ID per
window. Form is selected from width; no device-name or idiom check chooses it.
REST answers are truth; websocket events trigger reads. Durable input drafts
are separate from the answer cache and never send themselves. Native description
saves are limited to plain paragraphs that can be preserved, including existing
block identities. Formatted, referenced and unknown rich JSON stays intact and
uses the web editor.

## What is wired

All rows below also have typed sample designs in Gallery. “Server” means a real
API path and app projection, verified by contracts/probes where stated; it does
not mean that its native interaction has passed a simulator walk.

| Screen ID | App behaviour / source |
|---|---|
| arrival | Brand canvas while restoring the process runtime/session. |
| signIn | Server login, server error copy, optional authenticator code, refresh; Keychain adapter. |
| workspace | Server workspace list and guarded enter; resets cache/live scope. |
| notThere | Native missing/inaccessible destination. |
| nowhere | Session without a workspace; web handoff. |
| update | API/server version refusal screen; no upgrade/upload action. |
| myTasks | Server assigned/created/subscribed tabs; due buckets, ordered rows, paging. |
| myCalendar | Sample agenda/month design; opens web in this pass. |
| projects | Server active and archived projects, paging, capability-based Create handoff. |
| projectHome | Sample cards/rows design; opens web. |
| taskList | Server tasks/lists/cycles, label names/colours, address filters/group/sort and child matches. |
| board | Server board; native collection reorder for manual list grouping when all loaded rows are editable parents; status picker moves remain available per row. Gesture acceptance is pending. |
| timeline | Sample wide timeline, compact-width explanation; web. |
| filters | Current address choices readable/changeable in menus; no saved preferences or server write. |
| bulk | Sample selection/actions design; web. |
| task | Server reader plus title, plain-safe description, assignees, labels, due day, priority, status and cycle editing; step creation, completion and comment/reply input. Richer existing descriptions keep the web editor. |
| comments | Server comments inline on task/document/announcement, including read-only reaction counts; standalone sample design. |
| runs | Sample agent-run list; web. |
| approval | Sample approval buttons; web. |
| newTask | Native durable creation form: project, title, plain description, list, people, labels, due day, priority and cycle; Create more and server errors. Step creation fixes the parent project and omits unsupported cycle input. |
| taskOver | Same task reader/writes, compact push or wide task beside chat; task comments do not replace the adjacent chat composer. |
| conversations | Server conversation list, unread filter/count, sidebar routes. |
| conversation | Server pages, older/newer/anchored reading, message re-reads, read marker metadata; disabled native composer opens web. |
| thread | Server `thread` query plus parent message; pushed native reader. Tablet inspector behaviour remains to be checked/refined. |
| reactions | Sample picker/sheet; existing reaction counts read inline, changes on web. |
| emoji | Sample picker; web. |
| gifs | Sample picker; web. |
| shared | Sample shared media/files/links list; web. |
| roomPeople | Sample room-members design; web. |
| newConversation | Sample channel/direct-message form; web. |
| scheduled | Sample schedule list; web. |
| reminder | Sample reminder picker; web. |
| findRoom | Sample in-room search design; web. |
| seenBy | Sample list; web. |
| notify | Sample notification-level choices; web. |
| leaveRoom | Sample confirmation; web. |
| announcements | Server project announcement list/paging. |
| announcement | Server body and inline comments. |
| files | Server file/folder list and nested folder navigation/paging. |
| deletedFiles | Sample deleted-file list; web. |
| document | Server rich reader, inline comments and uploaded-file preview action. |
| versions | Sample history list; web. |
| version | Sample history reader; web. |
| docAccess | Sample audience/editor choices; web. |
| filePreview | Authenticated same-origin blob download and iOS Quick Look adapter; filename stand-in on macOS. |
| calendar | Sample month/agenda; web. |
| event | Sample event detail; web. |
| inbox | Server notifications, paging and mark-opened notification read. |
| search | Server task/file/announcement/message query, stable IDs and object/room routes. |
| people | Sample people list; real people are loaded for labels/names, full people screen is later. |
| person | Sample person page; web. |
| personCard | Sample card; web. |
| agents | Sample read-only agent list; web. |
| activity | Sample history/feed; web. |
| reports | Sample Swift Charts and report cards; web. |
| hours | Sample sheet; existing task time is read inline, edits on web. |
| more | Native navigation to workspace, settings, about and web-only sections. |
| settings | Sample settings sections; app opens sections on web. |
| profile | Sample form; web. |
| preferences | Sample native preferences design; web. |
| notifications | Sample preferences; web. |
| quietHours | Sample picker; web. |
| device | Sample current-device preferences; web. |
| sessions | Sample session list; web. |
| about | Health/server/API, development app info, source link, diagnostics and kept-data clearing. Release compatibility date deferred. |
| diagnostics | Native request/decode diagnostics without session tokens. |
| projectSettings | Sample basic project settings; web. |
| newProject | Sample creation form; app opens web. |

Task content writes use the existing server and capability checks. Comment and
creation endpoints do not provide idempotency keys: ambiguous responses preserve
words and require checking the web before another creation, without blind retry.
Chat sending/editing/reactions, non-task creation, attachments, calendar writes,
formatted native editing and push registration remain deferred by the coordinator.
Task delete, start date and dependency editing remain on the web.

## Checks

From the repository root, with Xcode 27.3 and its iOS component ready:

```sh
node ios/scripts/sync.mjs --check
node --test ios/scripts/sync.test.mjs ios/scripts/compat.test.mjs
./ios/scripts/check.sh
```

`check.sh` serialises sync, package tests and one generic iOS simulator build.
Each Swift/build wrapper checks load and free disk, never runs `xcode-select`,
uses `DEVELOPER_DIR` per command, keeps builds in this worktree, and uses one job.
Do not build twice at once. Stop if free disk is below 12 GB; wait if load is
above 20. Once finished, remove only this worktree's `ios/Core/.build` and
`ios/DerivedData`.

Sync uses the repo's installed esbuild and Playwright, with no installation.
`RECIPE_ROOM_NODE_MODULES` can point to existing dependencies; `CHROMIUM_PATH`
can point to an existing compatible Chromium executable if Playwright's default
browser revision is absent. Contract enums tolerate unknown values; words come
from the English registry; Chromium computes colours from `web/src/theme.css`.
Generated-file drift is a failure. The compatibility checker compares unexpired
`ios-v*` tags; zero such tags is not installed-version compatibility evidence.

On 2027-01-01, 32 Swift tests passed and the generic simulator target built with
zero warnings. Tests cover refresh singleflight, sign-out races, scoped/closed
caches, rights membership, safe counts/dates, three-way fields, raw rich JSON,
address parity, headers, rollback, chat page order and task filtering. Twenty-two
captured local-server response shapes decode. Node sync/compat checks and
intentional generated-file drift tests are recorded in the review ledger.
A generic iOS device build also passed earlier in the implementation; native
interaction and signing remain unproven.

The 2027-01-02 task integration gate passed 63 Swift tests and 5 Node
drift/compatibility tests; generated assets match. The isolated write probe
passed against the integrated server source. Native write, keyboard and drag
acceptance remains with the coordinator; package and API checks do not establish
those interactions. See the newest review-ledger turn for exact evidence limits.

## Isolated server and store proof

Never use the production service for development checks. The helper starts a
throwaway PostgreSQL 16 cluster on 5481 and this checkout's server on 8821,
using random throwaway signing material and local storage. It only reuses
installed Node dependencies read-only; it does not read `.env` files. The server
seed contains fictional sample accounts.

```sh
node ios/scripts/local-server.mjs
./ios/scripts/swift.sh build --product Probe
PROBE_FIXTURES=ios/Core/Tests/RecipeRoomCoreTests/Fixtures/Recorded \
  PROBE_KEPT=ios/.tooling/kept ios/Core/.build/out/Products/Debug/Probe
node ios/scripts/local-server.mjs --stop
PROBE_KEPT=ios/.tooling/kept ios/Core/.build/out/Products/Debug/Probe --offline
```

The probe rejects non-loopback/non-8821 destinations. It checks wrong-password
refusal, login, in-memory secret restoration, task number lookup, REST reads,
completion/title changes restored afterwards, socket events and logout. The
2027-01-01 run decoded 4 projects, 5 people, 6 rooms and 7 assigned tasks;
20 document responses across 1 distinct seeded document; 3 socket changes in
0.15 seconds. After stopping the server, a new process restored protected cached
projects, task list and task and set offline state. This proves store recovery,
not an iOS relaunch, native Keychain persistence or native reader interaction.

The server's conversation-read endpoint marks through now, not a supplied
message ID. The app sends it only at the visible latest edge in an active
window. Reader-bound file URLs need a bearer-authenticated same-origin blob
request; the preview adapter does that. No backend files were authored for task writing. The supplied UI integration
merge includes newer upstream server/schema/web ancestry unchanged.

## Gallery

Build once with `./ios/scripts/swift.sh build --product Gallery`, then run the
executable serially. Supply an absolute output path outside this repository:

```sh
ios/Core/.build/out/Products/Debug/Gallery /absolute/external/renders
ios/Core/.build/out/Products/Debug/Gallery /absolute/external/renders --variants
ios/Core/.build/out/Products/Debug/Gallery /absolute/external/renders --full
ios/Core/.build/out/Products/Debug/Gallery /absolute/external/renders --contacts
ios/Core/.build/out/Products/Debug/Gallery /absolute/external/renders/through-store \
  --recorded "$PWD/ios/Core/Tests/RecipeRoomCoreTests/Fixtures/Recorded"
node ios/scripts/gallery-index.mjs /absolute/external/renders
```

Ready screens: 393×852 and 375×667 phones, 1194×834 and 834×1194 iPads,
507×834 narrow window, both themes, at 2× pixels. State variants cover empty,
loading, offline, error and long at phone width; full images expose long content.
`--screen task` narrows a render; `--large-type` applies a gallery text scale,
which does not replace native Dynamic Type testing. `--surfaces [name]` draws
what has no screen of its own (the composer, pickers, forms, comments, a
confirmation) in the phone's sheet; `DESIGN-HANDOFF.md` says what each takes.

`--recorded` feeds 14 reading destinations
through the production Client → Answers → WindowModel projection, using a local
fixture transport with no network. Put those in a separate output folder.
The remaining later-phase designs use typed presentation samples. The design
stand-in sidebar, adjacent panes and action states are still sample chrome;
the recorded mode proves data projection, not the app's capability/reading gates.

Read `DESIGN-DIFFERENCES.md` and the external `index.md` alongside the PNGs.
The images are not simulator evidence. Icons and art come from the web's source:
`scripts/sync.mjs` runs `scripts/drawings.mjs`, which writes the names listed in
`Design/Icons.swift` to `Drawings.generated.swift` with Lucide's licence. Font licences are bundled under `Resources/Fonts/OFL.txt`;
Heroicons' licence accompanies the original arrival mark; app source is AGPL.

The design inventory is 680 ready images, 680 phone state images and 136 full
long-content images, plus 136 contact sheets. Fourteen recorded reading
destinations add 140 images in `through-store/`. Two earlier rendering proofs
are retained and labelled in the index: 1,774 PNGs altogether. Contact sheets for every screen
were visually inspected across the design iterations, with selected readers,
long content and the corrected calendar checked at original image size. This
does not claim an individual full-size inspection of every PNG or final pixel
parity. State variants at every tablet width, largest-text captures and the
native acceptance walks remain outstanding.

## First simulator run after the device service refresh

The app's Debug URL is `http://127.0.0.1:8821`. Start the isolated server above.
Do not accept licences, install components or change the selected developer
folder automatically. Build with:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  ./ios/scripts/build-ios.sh
```

In T3 Code, call `device_list`, then `device_open` with the returned local host
and iPhone ID. It returns a device-bound `agent-device` command. Use that command
for every launch, tap, text entry, alert, orientation, screenshot and recording;
use `device_screenshot` to inspect it. Do not substitute simctl/adb/UI scripts.
Installation alone may use:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  xcrun simctl install "$IOS_SIMULATOR_ID" \
  'ios/DerivedData/Build/Products/Debug-iphonesimulator/Recipe Room.app'
```

Follow `help open` on the returned bound command, then open
`teams.reciperoom.mobile`. Enter the local seeded sample account
`dev@example.com` / `correct-horse-battery-staple`. Never use a live account.
Repeat on one iPad after finishing the iPhone; one simulator at a time.

Required walks: wrong/correct password and authenticator challenge; quit/reopen;
five tabs and selected state; project/list/task data/order; one task header;
completion and offline rollback; REST title change reflected through socket;
server-stop offline relaunch/recovery; forced update error; chat older/newer,
thread, jump/anchor, edits/deletions and no duplicates; read counts on both sides;
20 native document opens including unknown blocks; folder/search/inbox links;
workspace switch without stale content; Quick Look; sign-out cleanup; background
return; largest text and accessibility audit; iPad sidebar, task beside chat,
portrait/narrow resizing while preserving the task; both themes.

`UITests/RecipeRoomWalks.swift` contains a first accessibility smoke walk. Once
the service can run the chosen simulator, its test command is:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  xcodebuild -project ios/RecipeRoom.xcodeproj -scheme RecipeRoom \
  -configuration Debug -destination "platform=iOS Simulator,id=$IOS_SIMULATOR_ID" \
  -derivedDataPath ios/DerivedData CODE_SIGNING_ALLOWED=NO -jobs 1 test
```

Do not treat a build, install or this smoke test as the full acceptance walk.
At the implementation checkpoint T3's device inventory was stale and reported
only Android; it rejected the supplied installed iPhone ID. The parent explicitly
paused device attempts until T3 Code restarts. No simulator was driven or booted
by this implementation agent.
