# Review: previews in chat, looser @ search, notification count

## Project context

| Field | Value |
|-------|-------|
| **Base** | `9d5c96865490544b1672bc8ee4c281a6809fe219` |
| **Areas** | `web/src/ui/{ChatComposer,LinkCard,TaskCard,Doc,TopBar}.tsx`, `web/src/ui/chat/{messageRow,messageMenu,thread,roomView}.tsx`, `web/src/ui/kit/composer.tsx`, `web/src/data/{linkCard,previews}.ts`, 16 `linkCard` word files, `server/src/http/chat.ts` |
| **Standards** | `docs/architecture.md`, `docs/specs/chat-composer.md` |

## Independent review · 1 January 2027

**Complete for this change.** All 39 paths against the base above were reviewed, including untracked files, the previous release's evidence and all 16 word files. Two passes covered optimistic sends, access and rendering, then the corrected paths and their callers. Medium release risk, high confidence in the tested flows. Seven findings closed, none deferred.

| ID | Severity | Finding and resolution |
|---|---|---|
| P1 | High | A delayed card let the next message arrive first, and a refused send could overwrite the next draft. Serialize delivery per conversation, prepare cards in parallel, and restore only the words to the original editor, preserving later typing. See `web/src/ui/chat/thread.tsx:439` and `web/src/ui/ChatComposer.tsx:740`. |
| P2 | High | Literal code could send an address to the preview endpoint. Exclude code and quoted content, use the shared address parser and actual link marks, and verify the address both at send time and on receipt. Reuse the pending read. See `web/src/ui/ChatComposer.tsx:187`, `:668` and `web/src/data/linkCard.ts:40`. |
| P3 | Medium | A missing or deleted task could leave a task-only message blank or repeat the other titles. Each visible card reports availability from its existing read, including after delete and undo. Older reads cannot replace a newer result. See `web/src/ui/TaskCard.tsx:177`, `:304` and `web/src/ui/chat/messageRow.tsx:114`. |
| P4 | Medium | A card-only message lost the phone's long-press actions, and copying could lose the title. Allow holding the task, expand names for selection, reuse the document labels for copying and keep a full accessible name on shortened handles. See `web/src/ui/chat/messageRow.tsx:31`, `:769`, `:836` and `web/src/ui/TaskCard.tsx:251`. |
| P5 | Medium | Hiding a card affected another account using the same browser. Key the bounded preference by reader and refresh on storage changes. See `web/src/data/previews.ts:4`. |
| P6 | Medium | The joined search could discard literal characters or accept an empty handle prefix. Remove only whitespace and dashes, count the unescaped query, escape SQL patterns and guard empty prefixes. See `server/src/http/chat.ts:2083` and `web/src/ui/ChatComposer.tsx:92`. |
| P7 | Low | The edit bin accepted a mouse press only. Use click activation so keyboard users can remove the card too. See `web/src/ui/chat/messageMenu.tsx:180`. |

**Recheck.** The permission filter precedes both title patterns. A webhook's links retain their true host and bypass the new preview list. Room and thread share the reader preference and send path. Quoting uses the source document, drops preview nodes and ignores quoted URLs for new previews. No change to stored message text, indexing, URL fetch policy, migrations or deployment configuration. The notification count moved down four pixels.

**Evidence.** Delayed delivery, inline code and a disappearing task failed before correction and passed afterwards. The inline-opening test now writes a sentence so it actually presses a visible handle. The typing test waits for the existing room entry animation, preserving exact box equality. The phone test waits for a steady card between gestures. The tests cover real browser interactions, including copy and selection. A physical device and a screen reader were not exercised.

**Checks.** Workspace typecheck, Biome on 2,720 files, web 257/257, server 52/52, production web build and Chromium 45/45 passed. No retries or rate limiting in the final run. The build still warns about a generated selector, dependency annotations and chunk size. On a separate build of the base, text selection produced “onday” once in three runs, the typing measurement caught a fractional pixel during entry and the note test timed out with the default wake delay. The final run used the repository's browser setting `WAKE_SETTLE_SECONDS=0`. The full browser suite was outside scope.

**Static analysis.** Fallow 4.1.0 changed audit exited 0 with warnings. No new dead code or duplication. Reviewed nine new and thirteen increased complexity warnings around matching, the composers, message delivery and card rendering. These estimates do not measure browser coverage. Full inventory 4,442 findings including 717 errors, production dead code 1,012 including 788 errors. Both advisory inventories exited 1, as on the prior release. No configuration or threshold changes. See [the evidence pack](council/chat-previews.md) for the checks and remaining limits.

## What was asked

1. `@onepage` did not offer a task, and said nothing.
2. A preview card for a mentioned task and for a link to another site.
3. Show and hide. A task is its card **or** its name. Another site's link always stays, with its card shown or hidden.
4. The notification count a little lower, clear of the window's edge.

## Decisions, and what was turned down

| Decision | Turned down | Why |
|---|---|---|
| Titles are also matched with spaces and dashes left out, from four letters, on the server and again on the list in hand | Fuzzy search | Four letters keeps "hca" from finding "Both can"; the two sides use the same rule |
| A task of a project somebody in the room is not on is still never offered; the line now says so | Offering it with a warning | Its title would be shown to somebody who may not see it |
| The link card is the one comments already had: same endpoint, same guard, same `preview` node in the body | A card fetched by each reader | One read by the server, at the time of writing, and the picture stays behind a signed address |
| A message sent before its card came is drawn at once and leaves up to 1.5 s later | Editing the message afterwards | No "edited" mark and no second event; the same path a file still uploading takes |
| No card for this app's own addresses | A card that says "Sign in" | The server reads them signed out |
| Hiding is the reader's own, kept on the device | Changing the message for everybody | The message is its writer's |
| With the card shown, a sentence keeps the task's handle | Taking the name out of the sentence | "Can you finish today?" would say something else |

## Invariants and their proof

| Invariant | Proof |
|---|---|
| Only tasks everybody in the room can open are found, spaces or not | `server/test/chat.test.ts`, "a direct conversation names the tasks of projects all its people share" |
| `%`, `_` and `\` in a search are letters, not wildcards | The same test |
| A card is sent, left out when hidden, sent in a hurry, kept by a reload and by an edit | `e2e/chat-task-mention.spec.ts`, "a link brings its card" |
| A task is its card or its name, and a link always stays | The same file, "a preview is hidden and shown" |
| A task with no card to draw keeps its whole name | `e2e/chat-task-open.spec.ts`, deletion and undo in a two-task message |

## Known limits

- The first link in a message only. An edit keeps the card it has and does not fetch a new one.
- Hidden previews are remembered for the newest 300 hidden messages per reader on each device.
- The cards were tested with an answer standing in for the other site. The server's own reader of other sites is unchanged and has its own tests.
