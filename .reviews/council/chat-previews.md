# Evidence pack for chat previews · 1 January 2027

## Scope

The base is `9d5c96865490544b1672bc8ee4c281a6809fe219`. The release is the commit that added this pack. To review those exact 39 paths from any later checkout, run

```sh
release=$(git log --diff-filter=A -1 --format=%H -- .reviews/council/chat-previews.md)
git diff --stat 9d5c9686 "$release"
git diff 9d5c9686 "$release"
```

The [review record](../chat-previews.md) includes the findings and decisions. [The previous release](web-release-2027-01-01.md) documents the starting point. This release changes the web app and room task search. No migration, native app, agent software or production configuration is part of this diff.

## What a reader should see

- Typing `@onepage` offers “One page” and “One-page” where everyone in the conversation can open the task. Joining starts at four characters. People come first. An unmatched word gets an explanation and Enter can send it.
- A task alone becomes its card. In a sentence its handle remains. Hiding the card restores the name. An unavailable task keeps its name even beside another visible card.
- A link keeps its address. The writer can leave off a preview, including in a comment. Hiding a sent preview affects only that reader on this device. The bell count sits four pixels lower.

## Boundaries and evidence

The governing documents are [architecture](../../docs/architecture.md) and [the composer specification](../../docs/specs/chat-composer.md). Paths below are relative to the repository root.

| Question | Where to check | Proof |
|---|---|---|
| Can a partial or joined search reveal a private project? | `server/src/http/chat.ts` and `web/src/ui/ChatComposer.tsx` | `server/test/chat.test.ts` exercises shared membership, exact numbers, short words, literal percent, underscore and backslash. The client narrows only results the server allowed. |
| Can an older card win or a later message overtake it? | `web/src/data/linkCard.ts`, `web/src/ui/ChatComposer.tsx` and `web/src/ui/chat/thread.tsx` | `e2e/chat-task-mention.spec.ts` delays responses, replaces an address, sends twice and refuses a send during further typing. The room draws optimistically. Only delivery waits on earlier sends in the same room. |
| Could untrusted content start a fetch? | `web/src/ui/Doc.tsx`, `web/src/ui/LinkCard.tsx` and `web/src/ui/chat/messageRow.tsx` | The writer uses the existing server preview route. Quotes, code and this site's URLs are skipped. Readers use only signed proxy image paths. Webhooks retain real host labels and skip message preview cards. The preview server tests cover the network guard. |
| Does a task's title survive a missing card? | `web/src/ui/TaskCard.tsx`, `web/src/ui/chat/messageRow.tsx` and `web/src/data/doc.ts` | `e2e/chat-task-open.spec.ts` checks mixed deletion and undo, a missing project, history, focus, unread state and phone copy and selection. The message follows each existing card subscription. |
| Can a reader change the message by hiding it? | `web/src/data/previews.ts`, `web/src/ui/kit/composer.tsx` | The preference is separate from message storage, keyed by reader. The mention tests cover reload, accessible names, showing and hiding, and reusing a comment preview after hiding it. |

## Verification

A disposable PostgreSQL 16 cluster and a production web build served the browser checks. Chromium used two workers at most, fresh seeded accounts by group and the repository's immediate agent wake setting. No throttles or retries occurred in the final pass.

| Check | Outcome |
|---|---|
| Workspace typecheck and Biome across web, server, end-to-end tests, scripts, runner and plugin | Passed, 2,720 files checked by Biome |
| Web unit, server chat, previews, comments and selection comments | 257 web and 52 server passed |
| Production web build | Passed with existing CSS, dependency annotation and bundle-size warnings |
| Task opening and mentions | 12 and 11 passed |
| Chat keys, other chat actions, direct mention and scheduled messages | 4, 6, 1 and 2 passed |
| Comment notes, reactions and selection | 3 passed |
| Create windows, lit rows, Stage 3 task naming and message editing | 2, 2 and 2 passed |
| Fallow changed audit | Exit 0 with complexity warnings. No introduced dead code or duplication. Both repository-wide advisory inventories still exit 1. |

The baseline reproduced an occasional missing first character in selection, an exact-position measurement taken during animation, and a note timeout without the test wake setting. These remain distinguishable from the three new regressions reproduced before the fixes. All 45 selected browser cases passed together. No claim is made about the full suite or an assistive technology session.

## Limits and release checks

Only the first eligible address is considered. Sending allows up to 1.5 seconds for a card. Editing keeps its existing card unless removed. Each reader keeps up to 300 hidden message IDs. Browser tests use simulated third-party metadata. No external provider was needed to exercise the UI.

Before activation verify a current encrypted backup, unchanged database migration set, one matching image revision and every public file against the source build as the runtime user. Verify actual response bodies after activation, both service images, worker heartbeat and logs. The previous image is the rollback target. Operational receipts belong in the private deployment record.
