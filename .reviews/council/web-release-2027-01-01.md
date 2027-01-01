# Evidence pack: web release of 1 January 2027

For a reviewer who has only this repository. The review itself, turn by turn,
is in [`../task-over-chat-and-phone-shell.md`](../task-over-chat-and-phone-shell.md).

## What to review

| | |
|---|---|
| Base | `13ddd2e9834eb2aee26a1c12067029ca0ebd4cb9` |
| Head | `9d5c96865490544b1672bc8ee4c281a6809fe219` |
| Size | 171 files, 3,301 lines added, 1,601 removed |
| See it | `git fetch origin && git diff 13ddd2e9 9d5c9686` |
| State | Live. No database migration in this range. |

## What was asked for

1. Mention a task in chat with `@` and words of its title, and preview tasks in channels and direct messages.
2. Open a task from a conversation over it, in side, centre or full view, and come back to the same place.
3. The offline bar must not sit across the Mac app's window buttons.
4. A phone web app that installs, opens offline and matches the current theme. Tabs: Tasks, Projects, Chat, Search, More. Create windows slide up on a phone only.
5. Sidebar: hovering must not hide the workspace's name, and the open row must look the same way in light as in dark.
6. Names a person sees when connecting an agent say Recipe Room. The old names need no support.

Out of scope: the desktop app's own code beyond its version number, a native iOS app, and the deploy pipeline. Each has its own review.

## Rules that apply

`docs/architecture.md`, in short:

- The address is the only record of where somebody is.
- One way into the data, over REST, with one permission model. A socket says that something changed; the screen reads it again.
- Writes are optimistic, and a refusal puts them back.
- An object somebody may not see answers 404.
- Every word on a screen lives in `web/src/words/`.

Specs changed with the code: `task-peek.md`, `chat-composer.md`, `chat-threads.md`, `narrow.md`, `offline.md`, and `docs/branding.md`.

## Where the change is

| Owner | Paths |
|---|---|
| Address and history | `web/src/data/route.ts`, `web/src/data/taskPeek.ts` |
| Task over a conversation | `web/src/ui/app/{taskOver,shell,shellParts,projectsScreen,sideColumn}.tsx`, `web/src/ui/{App,TaskDetail,TaskCard}.tsx`, `web/src/ui/taskDetail/blockers.tsx` |
| Chat | `web/src/ui/ChatComposer.tsx`, `web/src/ui/chat/{useRoomHistory,useRoomTools,thread}` |
| Project socket, moved out of a screen | `web/src/ui/project/hearProject.ts` |
| Phone shell and first frames | `web/src/ui/PhoneTabs.tsx`, `web/src/ui/kit/dialog.tsx`, `web/index.html`, `web/public/manifest.webmanifest`, `web/public/launch/*`, `scripts/icons.mjs` |
| Colours | `web/src/theme.css` |
| Server | `server/src/http/chat.ts` (the room's task search), `server/src/hookSource.ts`, `server/src/mcp/*` |
| Agents | `runner/`, `agent-plugin/`, `web/src/data/agentSetup.ts`, `web/src/ui/account/security.tsx` |

## Decisions, and what was turned down

| Decision | Turned down | Why |
|---|---|---|
| The open task is in the address (`?task=`), read at every draw with `useSyncExternalStore` | State kept in the shell | State outlived the address: the task stayed over the next conversation |
| Each step in the history says how many tasks deep it is, so Close is one press | Walking back one task at a time, or replacing the entry | Back still walks the tasks; Close always means the conversation |
| The conversation is told a task covers it, through one context | Asking the page what is on top | The read mark, the sound, the sidebar count and the keyboard all need the same answer |
| One `--side-on` colour in both themes, and a see-through hover | A rule for each theme | Two rules had drifted apart |
| The launch colours are held to `theme.css` by a test | Reading the theme at start | They are drawn before the stylesheet arrives |
| The old key names were removed with no fallback | Reading both | The owner has none in use. The old variables are still stripped from child processes |

## Invariants and their proof

| Invariant | Proof |
|---|---|
| A task never stays over a conversation it was not opened from | `e2e/chat-task-open.spec.ts`, "another conversation takes the task away" |
| A message arriving under a covering task stays unread, also while the task is still loading | The same file, "a message that arrives under the whole page waits unread" and "a link to a covering task waits for its project before marking the room read" |
| Closing lands on the conversation, with its draft, after a reload and from a shared link too | The same file, first two tests |
| A card never leads to a project the reader has left, and a malformed id is never requested | The same file, "an invalid reference and one from a lost project" |
| Only tasks that everybody in the room can open are offered | `server/test/chat.test.ts`, "a direct conversation names the tasks of projects all its people share" |
| An exact number or handle comes first, past the 50-row limit | The same file |
| A hover never hides a name, and the open row stands out more than a hovered one, in both themes | `e2e/lit-rows.spec.ts`; its light case fails on the base |
| The first frame is in the theme's colours | `web/test/first-frame.test.ts` |
| Create windows slide on a phone and are centred elsewhere | `e2e/create-slides.spec.ts` |
| A runner's credentials, old names included, never reach a child process or an upload | `runner/test/{fields,upload,hook}.test.js` |
| The stdio MCP server starts without database settings | `server/test/mcp-stdio.test.ts` |

## Checks run on the head, 1 January 2027

| Check | Result |
|---|---|
| Workspace typecheck, Biome (2,719 files), web build | Passed |
| Web unit tests | 257 of 257 |
| Runner, agent plugin | 520 of 520, 3 of 3 |
| Server: chat, MCP and webhooks | 176 of 176, on a throwaway PostgreSQL 16 |
| Playwright, chosen specs, Chromium, two workers | 51 of 51 |
| Fallow, changed files | Passed with warnings, no new dead code, no new cycle |

Not run: the whole browser suite, Safari or Firefox, a physical phone, and the whole server suite.

Known to fail on the base as well, and not fixed here: `agent-beside:97`, `agent-messages:189`, `blocked-by:14`, `chat-more:58` (sometimes), `run-line:99`, `run-pause:51`, `run-window:97`, `run-window:312`, `touch-links:80`, `post-drafts:18`, and in `stage9` the tests at 180, 2945, 4029, 5534 and 7050, and the webhook agent in Members. Line numbers are those of the base.

## What the review found

Five turns, 23 findings closed, two accepted, none open. The ones that mattered most:

- **High:** a task stayed over the next conversation.
- **High:** messages were marked read under a task that covered them. Found in turn 1; a second path, while the task was still loading, was found in turn 5 by a reviewer who had not written the code.
- **High:** hovering hid the workspace's name in light mode.
- **High:** retired credentials could still reach a child process.

Accepted: a task over its own project's Chat tab opens a second socket to that project while it is open, and the side view's width is written in two places that name each other.

## What happened when it was released

The first activation served 24 public files that the app could not read, because the release checkout was made with a restrictive umask. `/health` passed; comparing the bodies of the manifest and a launch image caught it. It was rolled back, rebuilt with normal modes, and all 483 served files were compared byte for byte, as the image's own user, before the second activation. The site was interrupted for about 14, 11 and 17 seconds across the three restarts.

## Gaps

- No physical iPhone, iPad or Android device. The phone shell was checked in an emulated one.
- "@5 " with a space after it has no test of its own.
- The copied setup commands were run against stand-ins for `git`, `claude` and `codex`, not the real ones.
- Repository-wide analyzer debt is older than this range and was not reduced.

## Where a second opinion would help most

1. Is `?task=` with a depth in `history.state` sound under every mix of reload, a link opened from elsewhere, the desktop's window tabs, and a run opened over the task?
2. Is there any other path that marks a conversation read while nobody can see it?
3. Is a context for "a task covers this" the right owner, or should the address answer that as well?
4. After the rename, can any tool, folder or variable still pass the runner's guards under an old or a look-alike name?
5. Should a task opened over its own project's Chat tab share that project's socket?
