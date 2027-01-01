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
