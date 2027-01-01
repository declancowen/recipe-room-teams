# Review: tasks over chat, @ mentions of tasks, offline bar, phone shell, sidebar colours

## Project context

| Field | Value |
|-------|-------|
| **Branch** | main (uncommitted on 13ddd2e9) |
| **Repo type** | pnpm monorepo: web, server, shared-schema; plus runner, agent-plugin, desktop, e2e |
| **Stack** | React 19 / Vite / Tailwind 4 / Tiptap, Hono / Postgres, Electron, Playwright |
| **Standards** | `docs/architecture.md`, `docs/specs/*`, React / TypeScript / Node criteria |

## Scope (cumulative)

- Turn 1: `web/src/data/{route,taskPeek}.ts`, `web/src/ui/{App,ChatComposer,OfflineBand,TaskCard,TaskDetail}.tsx`, `web/src/ui/app/{projectsScreen,shell,shellParts,taskOver}.tsx`, `web/src/ui/chat/thread.tsx`, `web/src/ui/project/{hearProject,useProjectContent,useProjectFrame}.ts`, `web/src/theme.css`, `server/src/http/chat.ts`, manifest and maskable icon
- Turn 2: `web/src/ui/chat/{useRoomHistory,useRoomTools}`, `web/src/ui/app/sideColumn.tsx`, `web/src/ui/taskDetail/blockers.tsx`, `server/test/chat.test.ts`
- Turn 4: `web/src/ui/{PhoneTabs,Account,WindowTabs,Sidebar,Choices,glyphs}.tsx`, `web/src/ui/app/settingsScreen.tsx`, `web/src/ui/project/toolsNav.tsx`, `web/index.html`, `scripts/icons.mjs`, launch images, `web/src/ui/account/security.tsx`, `web/src/data/agentSetup.ts`, `web/src/ui/kit/dialog.tsx`, `web/src/ui/{New,Channels}.tsx`, `web/src/ui/chat/newChannel.tsx`
- Turn 5: integrated review of all 171 paths against `13ddd2e9`, including the 12 new files, server, runner, both generated hooks, agent setup, token settings, translations, launch assets and desktop version.

## Review status

| Field | Value |
|-------|-------|
| **Last reviewed** | 2027-01-01 |
| **Total turns** | 5 |
| **Open findings** | 0 |
| **Resolved findings** | 23 |
| **Accepted findings** | 2 |

---

## Turn 5 — independent review of the release

- **B5-01 [BUG] High — RESOLVED — `runner/src/fields.js`, `basics.js`, `run.js`, `mask.js`, `upload.js` — retired credentials could reach children or uploads.** Discard the old environment keys too, regardless of case. Deny access to both credential directories, including real paths, and mask their contents. Nothing reads the old secrets as a fallback. Regenerated both hooks and tested the guard, environment and upload paths.
- **B5-02 [BUG] High — RESOLVED — `web/src/ui/TaskCard.tsx`, `app/taskOver.tsx`, `App.tsx` — a slow link could mark the conversation read before the covering task arrived.** Use the requested view until the first card answer. History, focus, sound and the sidebar agree, and a missing card releases the conversation. Held the card response in `e2e/chat-task-open.spec.ts`.
- **B5-03 [BUG] Medium — RESOLVED — `web/src/ui/TaskCard.tsx`, `app/shellParts.tsx`, `web/src/data/route.ts` — message references could send a malformed id to hover prefetch or navigate away for a project the reader had left.** Check ids before fetching or navigating, check the available projects and clear remembered project ids at sign-out. Covered invalid, inaccessible and reloaded references.
- **B5-04 [BUG] Medium — RESOLVED — `web/src/ui/ChatComposer.tsx` — a slow paste lookup could replace another copy or move the caret back through newer typing.** Check the text at the paste position and preserve selection. `e2e/chat-task-mention.spec.ts` delays the lookup while the writer continues.
- **B5-05 [BUG] Low — RESOLVED — `web/src/ui/app/taskOver.tsx` — reopening the same task kept a temporary view.** Clear the choice on close or a different task. Tested reopening against the saved view.
- **O5-06 [OBSERVATION] Low — RESOLVED — `web/src/ui/TaskCard.tsx` — hover introduced a cycle through the task model and room preloading.** The shell supplies prefetch beside open in `PersonDoors`. Removed three unused exports from the route, overlay and webhook modules.

Reviewed the Tokens and MCP rows, shared calendar Copy button and 15 translations. The product test in `e2e/stage9.spec.ts` checks creation, copying and revocation after the name field reopens.

### Validation

Workspace typecheck, Biome (2,719 files), changed module syntax, generated hook check and web build passed. Build warnings covered a CSS selector, dependency annotations and bundle size. Web 257/257, runner 520/520, plugin 3/3, server chat, MCP and hook tasks 176/176 on disposable PostgreSQL 16. Playwright 51/51 on Chromium 1248 with two workers, including calendar links and four selected Stage 9 tests. After two rate limits on the initial run, fresh seeded accounts per group passed without throttling or retries. Reran the browser groups after the dependency fix. The full end-to-end suite was outside scope.

### Recheck

Traced the history stack, reloads, lost access, undo and incoming messages in channels and direct conversations. Checked keyboard focus and the desktop dialog against the base. Only phone creation sheets slide, and Search comes before More. Rechecked room membership restrictions, exact numbers and literal search, stdio startup, runner and plugin tool names, child credentials and both generated hooks. No migration. Desktop advances to 0.1.2 as required by its README. F1-08 and O1-09 remain accepted.

Fallow 4.1.0 `audit --changed-since HEAD` exited 0 with warnings, zero introduced dead code and no new cycle. Reviewed the two duplication groups (generated hook copies and the same task permission props in two screens), 13 new complexity warnings, 34 worsened ones, four CSS selectors and the two explained effect dependency exceptions. The static estimates do not measure browser coverage. No analyzer configuration changes. The advisory full inventory (4,434 findings, 717 errors) and production dead-code inventory (1,012 findings, 788 errors) both exited 1. Neither is a configured release gate.

---

## Turn 4 — phone shell, sidebar colours, key name

All resolved in the same turn.

- **B4-01 [BUG] High — `web/src/theme.css` — hovering the workspace hid its name.** A control's hover is a wash drawn over it; the three columns of places set `--hover` to a solid grey in light. The override is gone, so the wash is see-through. `e2e/lit-rows.spec.ts` fails on the old build.
- **B4-02 [BUG] Medium — open rows were white in light and filled in dark.** One token, `--side-on`, filled in both; `--side-on-shadow` removed with its seven uses.
- **B4-03 [BUG] Medium — first frames in the old palette.** The accent and the phone's dark ground changed in `theme.css` in `fc99f870`; launch images, splash, status bar, manifest and the digest page kept the old ones. `web/test/first-frame.test.ts` now holds them together.
- **B4-04 [BUG] Medium — two heads and two ways back on a phone's open task.** The bar asked for `objectId`, and the address says a number. The bar steps aside for a task as it does for a room.
- **B4-05 [BUG] Low — `web/src/ui/Account.tsx` — the language menu was cut off at the card's edge on a phone.** The row wraps.
- **B4-06 [BUG] Low — the 12px desktop scrollbar took width on Android.** Styled under a fine pointer only.
- **O4-08 [OBSERVATION] Low — the phone's shell, as the owner asked.** The tabs are a flat bar across the foot (Tasks, Projects, Chat, Search, More), and `Dialog`'s `sheet` slides a small window up from the foot as it did a large one, for a project, a chat and a channel too. Its bar's buttons are 32 to see and 44 to press. A wider screen's windows are as they were. `e2e/create-slides.spec.ts`.
- **O4-07 [OBSERVATION] Low — `TUFF_TOKEN` shown on the API token screen.** Renamed to `RECIPE_ROOM_TOKEN` / `RECIPE_ROOM_URL`, with no fallback, as the owner asked.

---

## Turn 3

- **B3-01 [BUG] Low — RESOLVED — `web/src/ui/TaskDetail.tsx` — a slow full-page task drew its back arrow on the right.** One element for both waiting states; test added, failing before (1137px off).

---

## Turn 2

- **B2-01 [BUG] Medium — RESOLVED — `web/src/ui/chat/useRoomHistory.ts` — a room arriving after its task took the keyboard from it**, so Escape worked or not by which was read first. The room knows a task is over it (`TaskOverContext`) and leaves the keys.

---

## Turn 1

- **B1-01 [BUG] High — RESOLVED — `web/src/data/route.ts` — a task open over one conversation stayed over the next.** What the address holds was kept in state and read again only on Back; `go` says nothing. Read at every draw with `useSyncExternalStore`, as the architecture's "the address is the only record of where you are" asks.
- **B1-02 [BUG] High — RESOLVED — messages arriving under a task that covers the chat were marked read**, with no badge and no sound. `UnderTask` says it is covered; the read mark, the chime and the sidebar count follow it.
- **B1-03 [BUG] Medium — RESOLVED — `web/src/ui/chat/thread.tsx` — Escape in a thread's empty line did nothing while any task was on the screen.**
- **B1-04 [BUG] Medium — RESOLVED — `web/src/ui/taskDetail/blockers.tsx`, `TaskDetail.tsx` — a blocker or a copy opened from a task over a chat left the chat.** Both go by the shell's door.
- **B1-05 [BUG] Low — RESOLVED — `web/src/ui/ChatComposer.tsx` — "@5 " with its space could offer a task.** No test of its own.
- **O1-06 [OBSERVATION] Low — RESOLVED — `server/src/http/chat.ts` — exact-number-first ordering had no test.**
- **O1-07 [OBSERVATION] Low — RESOLVED — the palette's "blocked by" did not know the task open over a chat.**
- **F1-08 [FLAG] Low — ACCEPTED — a task over its own project's Chat tab opens a second socket to that project.** Both handlers are idempotent and it lasts while the task is open.
- **O1-09 [OBSERVATION] Low — ACCEPTED — the side view's 620px is in a Tailwind class and in `TASK_SIDE`.** Each names the other, and `e2e/chat-task-open.spec.ts` measures it.

## Failures that are not this change's

Each was run on the build of `13ddd2e9` and fails there too: `agent-beside:97`, `agent-messages:189`, `blocked-by:14`, `chat-more:58` (sometimes), `run-line:99`, `run-pause:51`, `run-window:97`, `run-window:312`, `touch-links:80`, `stage9` 180, 2945, 4029, 5534, 7050 and "an agent is connected from the plus in Members" (`Webhook`), `post-drafts:18`.
