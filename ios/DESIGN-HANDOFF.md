# Write behavior and component handoff

Starting point: `46a2b99c`. Implementation owns Core, Application, Seams and
write behavior. The design branch owns Design, Screens/Shell layout and Gallery.
No visual restyling is part of the implementation branch.

## Component inputs and callbacks

- Composers need a rich attributed-text binding, attachment items/progress,
  sending/error state, and Send, Retry, Attach, Mention and Dismiss callbacks.
  Retry preserves the original message ID. Return on a software keyboard is a
  newline; hardware Return sends and Shift-Return inserts a newline.
- Task creation needs title/body, selected project/list, assignee IDs, label IDs,
  due day and priority, plus Cancel/Create callbacks. A closed sheet retains its
  draft; successful creation clears only the revision actually sent.
- Field editing needs the value, options and Save/Cancel callbacks. Task-body
  editing also needs an explicit locked state and web callback. Never submit a
  locked original body. A stale response preserves the input for a decision.
- Comment/reply components need the parent comment ID and the same draft/send
  states; replies are one level deep. Author and server capabilities gate actions.
- New-conversation forms need channel/project/name or selected people, a
  creating/error state and Cancel/Create callbacks.

Keep view callbacks free of HTTP. Application models will translate their values
into Core requests, perform optimistic updates and expose the server's result.
Rich input will round-trip mention/reference runs and supported formatting; a
plain-text fallback must refuse existing rich structures it cannot preserve.

`DraftCenter.input(Drafts.Key)` now provides one shared `DraftInput` per scoped
target. It exposes title/text, `value` and `set(field,value)`, `sending`, `failure`
and `uncertain`. `begin` persists an immutable payload before sending; success
clears only that input revision. Retry of an uncertain message uses its stored
attempt ID and payload even if more words were typed afterwards. An unkeyed
creation cannot blindly retry after an ambiguous response. These are behavior
models, not the proposed visual components; adapters can preserve your callbacks.

## Board contract

The installed SDK exposes native `reorderable(collectionID:)` and
`reorderContainer`. The callback supplies moved IDs and a destination before an
item or at the end. `BoardOrder.move` translates that to `{list_id, after}`.
Never generate `sort_key` in a view. Optimistic order is a temporary ID overlay;
removing it on refusal reveals current server order, preserving concurrent work.
The nested scrolling/touch drag proof still requires the paused simulator walk.

## Persistence and authority

Drafts are actor/workspace/target scoped files, independent from answer-cache
eviction. They store input, attachment references and a manual-retry attempt ID;
they are not an offline sending queue. Draft writes have monotonic revisions,
and successful sends cannot erase text typed while a request was in flight.
Server responses remain authoritative. Hide unavailable actions using server
capabilities and authorship, never role names.

## Current verification and reserved files

The expanded package gate passed 48 tests and generated sync. Its generic iOS
build was interrupted at the agreed disk floor; no new write buttons are exposed
yet. The full task-writing part, local-server mutation probes and native walks
remain in progress. Projection.swift and TaskReading.swift are temporarily
reserved for Opus's read-only data mappings; implementation has not changed them.
Signing, version/build settings and TestFlight tooling stay with the parent.

## Task component adapters being built

- `TaskCreationModel.open(runtime:project:parent:tab:)`: durable `draft`,
  `canCreate`, `problem`, `createdID`, `submit()`. A parent selects step creation.
- `TaskCommentModel.open(runtime:task:parent:tab:)`: durable `draft`,
  `canComment`, `problem`, `sentID`, `submit()`. The parent is normalized to a
  root comment when already loaded; the server remains authoritative.
- `TaskFieldModel.open(runtime:task:field:tab:)`: durable `value`, capability
  gate, typed list/person/label/cycle options, `problem`, `saved`, `submit()`.
- `TaskBodyModel.open(runtime:task:tab:)`: durable JSON `body` and original
  version, `locked`, `canEdit`, `stale`, `problem`, `saved`, `submit()`; explicit
  `rebaseKeepingMine()` / `useServerVersion()` conflict choices. Reopening never
  silently moves an old draft onto the current server version.

These models are being compiled/probed before acceptance. Views may bind their
input and invoke callbacks, without HTTP or rollback state. Dismiss presentations
on account/workspace scope change. Enable native task writes separately: do not
flip the global chat composer off web handoff until Part 2 is wired and tested.

The parent also reserves Package.swift resource handling, Client.login and
RoomRuntime.signIn for its TestFlight/sign-in fixes until its merge SHA arrives.
Part 3 push is planned in `PUSH-PLAN.md`; server support already exists and needs
an evidence-based gap audit before another migration or sender is added.

# Design handoff: what to plug into

From the design branch. Every surface below is finished to look at and does
nothing by itself: values in, callbacks out. `SurfaceSamples.swift` builds each
one, and `Gallery <folder> --surfaces [name]` draws it.

## Surfaces

| Surface | File | Give it | It calls |
| --- | --- | --- | --- |
| `Composer` | `Screens/Composer.swift` | `ComposerState`, whether it is being written in, and your editor in its slot | `ComposerCalls` |
| `PlainComposer` | same | a `Binding<String>` in place of an editor | `ComposerCalls` |
| `RoomSheet` | `Screens/Sheets.swift` | title, the word that confirms, `canConfirm`, `busy` | `close`, `act` |
| `NewTaskForm` | `Screens/CreateForms.swift` | title, project, `[TaskField]`, attachments, `failure`, and the description's editor in its slot | `pickProject`, `pickField(kind)`, `attach`, `removeAttachment`, `retryAttachment` |
| `NewProjectForm` | same | name, tools, `failure` | bindings only |
| `NewConversationForm` | same | channel or direct, name, chosen people, `failure` | bindings only |
| `ChoiceList` | `Screens/Sheets.swift` | choices, the chosen ids, `many`, a "none" row | `pick(ids)`, `make(name)` for a new label |
| `DayPicker` | same | the day, today | `pick(day or nil)` |
| `WordsEditor` | same | text, `failure`, and `theirs` when somebody else changed it | `takeTheirs`, `keepMine` |
| `ConfirmForm` | same | title, words, `destroys`, `busy`, `failure` | `act`, `close` |
| `CommentList`, `CommentThread` | `Screens/Comments.swift` | `[DisplayMessage]`; an answer names its comment in `parent` | `ScreenActions.row`, `.react` |

How your states map to them:

- `DraftInput.sending` is `ComposerState.phase = .sending`. `failure` and
  `uncertain` are `.held(why)`: the words stay, the reason is under them, and
  "Try again" calls `send`, where you reuse the stored attempt.
- Read only is `.readOnly(why)`. The whole field is then a button to the web.
- A locked description: leave `ScreenActions.editWords` nil and the page offers
  no way to edit it.
- On a phone every window is a `RoomSheet`, which rises from the foot of the
  screen; a wide window centres the same form. Put nothing in a centred card.

To stand your composer in a conversation, a thread or a task, set
`ScreenActions.composer = AnyView(...)`. Without it a screen draws the read-only
field, or a plain one in Gallery.

## What a screen offers

`ScreenActions.offers` names what works. Nothing outside it is drawn, so an
action appears the moment it is added and there is never a dead one.

| `RowAction` | Where | `row(action, id)` gets |
| --- | --- | --- |
| `complete` | tap on a task's mark, swipe right, held menu | task id |
| `assignee`, `due` | swipe left on a task, held menu | task id |
| `status`, `priority`, `labels`, `copyLink`, `delete` | held menu on a task or card | task id |
| `reply`, `react` | swipe left on a message, held menu, a comment's foot | message or comment id |
| `copyText`, `taskFromMessage`, `markUnread`, `edit`, `delete` | held menu on a message | message or comment id |
| `retry`, `discard` | under a message that was not sent | message id |
| `markRead`, `markUnread` | swipe right on a room or a notification | room or notification id |
| `mute` | swipe left on a room, held menu | room id |

`edit` and `delete` are offered on a person's own words only. When the server
says something finer, set `DisplayMessage.offers` and it wins.

Other callbacks on `ScreenActions`: `field(kind)` when a fact on a task is
pressed (while it is nil, unset facts are not shown), `editWords(isTitle)`,
`react(messageID, emoji)` to add or take back one emoji, `refresh` for pulling
down and for "Try again", and `signOut`.

## Optional fields, and where each comes from

Filled now from what the server already sends, in `DisplayMapping.swift` and
`TaskReading.swift`: a row's status, due day, priority, handle, faces, labels,
sub-task progress, project mark, unread count and excerpt; a message's moment,
face, `mine`, `edited`, reactions, repliers and first unread line; a comment's
parent; a task's fields; a document's author and time.

Left empty, because no answer the app reads holds it. The view leaves it out:

| Field | What it would show | What it needs |
| --- | --- | --- |
| `DisplayRow.progress` on a project | "3 of 12 · 2 late" and its line | counts in the project list, or `/api/reports` |
| `DisplayRow.excerpt`, `.time` on a room | the last thing said, and when | the last message in the conversation list |
| `DisplayRoom.count`, faces of a channel | "5 people" under its name | the channel's members |
| `DisplayMessage.card` | the task a message names, as a card | the task behind the mention |
| `DisplayMessage.delivery` | "Sending", "Not sent" | your optimistic messages |

Room details: the name in a conversation's bar opens `.roomPeople`. `RoomDetails`
draws it (search, shared, notifications, people, leave); until the app has the
members it goes to the web.
