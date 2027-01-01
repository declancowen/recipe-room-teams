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
