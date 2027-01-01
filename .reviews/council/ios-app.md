# Native Recipe Room first pass: review evidence pack

This is a public, self-contained handoff for a later review. **Council has not
been invoked.** It contains no private design plan, machine-local reference
paths, credentials or session captures.

## Target and authority

- Repository: `declancowen/recipe-room-teams`.
- Base: `9d5c9686`. Branch: `t3/recipe-room-ios-foundations-and-every`.
- Checkpoints: `91b04efa` design package; `cfaaca3f` client/store; `d888d975`
  app/native readers; `9a1d07d6` final implementation and source-finding fixes.
  Resolve the branch head for the final gallery/documentation evidence commit.
- Allowed ownership: `ios/`, its `.dockerignore` exclusion, and these two review
  documents. Existing server/web/schema/desktop/runner/e2e/CI trees are unchanged.
- Product request: one native front end on the current API, iPhone and iPad,
  visibly this product, all native screen designs before real wiring; foundations,
  Phase 1 then Phase 2 readers. Stop before broad writing and release work.
- No third-party app packages; Swift 6; iOS/iPadOS 27; macOS 27 shared design
  target. Xcode became available during work; no installer, licence acceptance
  or global developer-folder selection was performed by the implementation agent.
- No push, PR, merge, upload, distribution signing, live server or subdelegates.

## Architecture and owners

| Owner | Responsibility / source of truth |
|---|---|
| Shared web schema | REST response contract; sync generates tolerant Swift DTOs. |
| Web theme + words | Computed theme tokens and English strings; generated drift check. |
| RecipeRoomCore Client | API/version/device/window headers, GET retry, same-origin transport; no blind write retry. |
| Session + Secrets | Single-use process refresh, generation guards, serialized durable secret writes, Keychain adapter. |
| Answers + KeptAnswers | Typed decoding over original JSON, REST truth, bounded actor/workspace disk scope, field-only completion reconciliation. |
| Address + Can + RichDoc | Web-compatible address parsing; exact capability membership; strict no-partial-save rule. |
| LiveHub + Socket | Reference-counted active sockets, own-tab filtering, invalidation; REST supplies content. |
| RoomRuntime | Process session/scope, shell answers, background/live state, logout cleanup. |
| WindowModel | Per-window tab ID, address/history, page requests and projection; no device-type layout checks. |
| RecipeRoomUI | Width-based native shell, screens, shared components, generated design values, platform seams. |
| App | Thin @main and configuration; version 0.0.1/build 1 and confirmed identifier in Base.xcconfig. |
| Gallery / Probe | Explicit sample/recorded design and loopback-only verification tools, not app runtime alternatives. |

## Invariants reviewers must preserve

1. Refresh is shared by every caller and persists before delivery. A view must
   not cancel a spent single-use renewal. 502/network errors do not erase a
   session; explicit refresh refusal does. Logout wins late durable writes.
2. Reads/writes carry the correct window tab and stable device identity. Device
   key appears only at sign-in/refresh, never in rendered diagnostics.
3. Cache namespaces include actor/workspace. Logout closes scope and clears
   kept answers, previews and cached URL responses. A late read cannot revive
   the previous session or create a deleted namespace.
4. Server capabilities decide controls, without role-name inference. Backend
   RLS and mutation refusal remain authoritative; no backend change is assumed.
5. Completion changes only its field optimistically, restores only that field
   on refusal and preserves concurrent content. Rich reference attrs must never
   be traversed as if they were task entity records.
6. Rich JSON must survive unknown nodes/marks/attrs byte-for-byte when read from
   original data. Any unsupported feature locks native saving. There is no
   native body save path in this branch.
7. Cursor page order comes from the server; public millisecond timestamps must
   not be re-sorted to invent a database microsecond order. Older pages precede
   current content; anchored/newer windows must not mark unseen latest read.
8. Chat is reading only. The paper plane opens the web. No message send, comment,
   attachment, task creation, push or deferred writing path is hidden behind it.
9. Five compact tabs are Tasks, Projects, Chat, Search, More. Width chooses the
   form. One open task header; a roomy task keeps its list/chat beside it.
10. App-specific UIKit is confined to seams; Gallery chrome is design-only.
    Existing web code and backend contracts remain separate authoritative inputs.

## Evidence and acceptance gaps

Read `ios/README.md` for all 68 screen IDs and whether each is wired or sample,
exact simulator build/install/test commands and required walks. Read
`ios/DESIGN-DIFFERENCES.md` for every known prototype/native/web gap. The external
gallery index inventories all images without committing private paths or PNGs.
Fourteen reading destinations also have a Gallery mode that runs fixture JSON
through Client → Answers → WindowModel before rendering the same screen views.

The final 2027-01-01 serial gate passed 32 Swift tests, generated sync and a
generic simulator build for arm64 and x86_64 with zero warnings. Five Node checks pass, including
intentional removed-field/type/nullability/optional compatibility failures and
protocol/token/word drift. Twenty-two captured throwaway-server DTO shapes decode.
No unexpired `ios-v*` tag exists: compat's zero incompatible result proves no
installed release compatibility.

The gallery has 680 ready, 680 phone-state and 136 full long-content images,
136 contact sheets and 140 additional images from the recorded reading mode.
Two labelled first-screen rendering proofs bring the total to 1,774 PNGs.
Every PNG is indexed, and index links and PNG headers passed validation.
All destination contact sheets were inspected across design iterations, with
selected original-size reader/long/calendar checks. This does not claim every
final image was individually inspected at full size or exact web parity. Tablet
state variants and native largest-text/accessibility proof remain outstanding.

The local-only probe checked wrong password, login, REST data, number lookup,
restored completion/title changes, sockets and logout. It observed 3 events in
0.15 s, read 20 document responses from **1 distinct document**, and decoded
4 projects / 5 people / 6 conversations / 7 assigned tasks. A new offline process
restored protected projects/task-list/task answers after the server stopped.
This is not native Keychain/relaunch or 20 native reader opens.

Fallow 4.1.0 analysed only the six JavaScript verification script entries: exit0,
no dead/duplicate/error findings, three advisory estimated-coverage CRAP findings
in compatibility traversal. No Swift, whole-repository, configured-boundary or
CI-production analyzer guarantee is implied. No policy/suppressions changed.

T3's device service cached discovery from before Xcode installation. It returned
only Android and rejected the installed iPhone ID, then its advised rediscovery
returned the same inventory. The parent paused attempts until restart. Therefore
there is **no** native simulator, keyboard, accessibility, resize, background,
Quick Look, native unread or Keychain evidence. The first walks and subsequent
Opus UI review are explicitly next, before any claim of completed acceptance.

## Closed findings and tradeoffs

The source-finding table in `.reviews/ios-app.md` is authoritative. It records
refresh/logout races, stale workspace answers, unsafe completion traversal,
query/count boundaries, per-window headers, thread parameters, old-page order,
auth route reservation, offline-band ownership, unsigned root work, rich-attribute
locking, anchored-read receipts, sample loading titles, cross-project task routes
and calendar ID collisions, with tests or explicit remaining UI proof.

Accepted/deferred: native 44-point controls; token-derived tint with an opacity
wash instead of CSS colour mixing; initials instead of photos; 600-message/8MB
history bound with explicit web handoff; tombstones pending leaf deletion parity;
prototype later-phase forms; tablet thread inspector and centre/full preferences;
no release compatibility date until release tags; no CI/release lane in protected
`.github`; no writing beyond completion and read/session metadata.

Server constraints: reader-bound blob links require authenticated same-origin
fetch before Quick Look. Conversation reads mark through now, not an explicit
visible message ID, so client visibility guards are essential. The implementation
made no server changes and found no need to contact production.

## Questions for the next reviewer

- Run the complete phone/tablet acceptance walks after the device-service refresh.
  Verify the native bars, selected tab, one task header, keyboard, safe areas,
  task/list/chat coexistence and resizing against the design images and web.
- Stress cursor boundaries, same-millisecond order, edit/deletion/reconnect,
  anchored reads and web/native counts. Check message-limit handoff clearly.
- Exercise native Keychain cold launch and concurrent window workspace/sign-out
  transitions, including unreachable network and delayed requests.
- Open 20 native documents, including table/future blocks and reference links;
  prove no partial save path and no cross-project navigation assumption.
- Review the sample-only future screens for actual web structure before expanding
  their phase. In particular GIF, room-find, agent approvals, scheduling and
  advanced preference prototypes need a deeper design pass.
- Review privacy declarations and release identity at release time. App Store
  name is Recipe Room Teams; icon name Recipe Room; bundle teams.reciperoom.mobile.
  Do not use another product's identifier, groups or associated domains. No key
  or certificate export is part of this handoff.

## Follow-on writing work in progress

Work after `46a2b99c` adds task-write and draft foundations. The first pass
remains the last completed implementation slice; Part 1 writing is not accepted
yet. The expanded package gate passed 48 tests and generated sync. Its generic
simulator build was interrupted when disk fell to 11.62 GiB; cleanup of owned
build data recovered only 12.17 GiB. The recorded build process tree is stopped
and its shared lock released. Native drag/interaction, the full simulator build
and all new isolated-server write proofs remain outstanding.
Read the newest ledger turn and `ios/DESIGN-HANDOFF.md` before reviewing this
follow-on. No Council or independent review has been run.

## Task-writing verification checkpoint

After disk recovery, the Core/Probe product built and 51 package tests passed.
The isolated-server write probe passed create/edit/comment/reply/step/completion,
refusals, stale and locked-body variants, 20 mixed moves and injected loss of
committed create/patch responses with one wire send each. It cleaned only its
own created IDs and signed out. The coordinator asked that the shared local
server remain up. The first attempted probe found no listeners; the coordinator
was notified before a fresh throwaway instance was started. No live API was used.

New native controls are not yet wired: this is not Part 1 acceptance. Component
225746ab and sign-in fix 8b3526de are next to merge; preserve their UI, resource
processing and sign-in screen. Device/drag, app build and final integrated review
remain open. Push is planned after chat, using the existing APNs pipeline unless
a specific gap requires a separately released server change.

## Integrated task UI checkpoint — 2027-01-02

Final UI/sign-in4357f93e is merged aseac20b3c, including supplied upstream
main ancestry unchanged. Task creation/steps, field/title/plain-safe description
sheets, comment/reply composer, per-row completion and board moves are connected.
63 package tests passed without diagnostics. Generated assets match and all
5 drift/compatibility tests passed using an already-installed Chromium executable
after the default browser revision was absent. The fresh integrated isolated
server passed the full task-write probe, including refusals, stale/locked bodies,
20 mixed moves and single-send committed-response loss. Its shared processes
remain up for the coordinator's native acceptance at their request; the ignored
process record identifies them. No devices/Electron/production API were used by
this worktree, and no heavy jobs remain active.

The implementation's source review restricts the plain surface further than
Core rich syntax, preserving paragraph identities and refusing formatting or
references it would flatten. Task comments cannot replace adjacent chat input;
scope changes clear presentations and late saves cannot close another sheet.
Short picker detents derive from options; create input remains above the keyboard
using native safe areas. Interactive keyboard/sheet/drag acceptance and generic
iOS compilation are still the coordinator's next checks. Do not call those green
from the package/API evidence. Chat/push and other creation are explicitly held.
No Council was invoked.
