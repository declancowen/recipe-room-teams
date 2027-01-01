# Task opening: measurements and fix

## Independent release review, 2027-01-01

Reviewed `de2c661f` against `033db528` with the toolbar change included.
The original investigation and its measurements follow this section.

**High, fixed.** A row knows the title and facts but supplies a null body.
On the candidate, typing into that apparent blank description while the GET
was held sent a body PATCH. The same risk existed after the old timeout.
`TaskDetail` now shows the known facts read-only until `wholeRead` succeeds.
It mounts no editor, comment count or write menu in that interval. The
400 ms timer can offer a way out. It cannot grant editing. A fully cached
task remains editable immediately.

**Medium, fixed.** A local edit could invalidate the panel's only pending
read. A per-task revision also distinguishes an edit in the same millisecond.
The panel retries an invalidated first read, shares valid work and asks for
fresh data after a write. A transient failure displays a status and retries.
A refusal clears the cached read, panel title, accessible name and tab title.
The test in `web/test/task-read.test.ts` fixes the clock and checks cache
and promise ordering. All 13 loading, peek and Back browser tests passed,
including delayed typing, a row edit, recovery from 503 and a subsequent 403.

### Repeat measurement

Median milliseconds from pointer down to a visible title and the actual
saved description, three non-adjacent task opens per condition. Local
production builds, Chromium at 1440 × 1000, reduced motion, service worker
disabled, seeded Postgres and the same frame observer on both builds.

| Added latency | Candidate title | Revised title | Candidate description | Revised description |
|---|---:|---:|---:|---:|
| 0 ms | 24 | 14 | 44 | 48 |
| 100 ms | 20 | 13 | 112 | 114 |

The candidate here is `de2c661f`. These small local samples establish the
order in which content appears. A few milliseconds' difference is within
the duration of a frame. They do not measure authenticated production use.

## Original investigation

Measured 2027-01-01 against base `8b9ff624` and the fix on
`t3/recipe-room-why-tasks-open-slowly`. Live public health reported `9ed57dc`.
No production account or authenticated production request was used.

## Finding

The panel waits for its full task read even when the list already knows the
title, and seeding a long list can evict that title before the click. A fast
click also asks for the same full task twice, adding an avoidable 59 KB
transfer and extra server work.

These causes are reproduced locally. Their exact cost in the owner's browser
is not established without an authenticated live trace.

## Click to content

Three samples per case; medians in milliseconds. Real Vite production output,
the real Hono API and Postgres with the application/authentication roles and
row policies. The server used its existing `tsx` entry point, without a Vite
development server or HMR. Chromium 156, 1440 × 1000, one browser at a time,
reduced motion, service worker disabled. CDP network emulation was enabled
after the task list had settled: 0 or 100 ms latency, 1,250,000 bytes/s down,
625,000 bytes/s up. Each fresh browser opened the first task, another task,
then the first task again. The pointer clicked without a deliberate hover
pause. A frame observer recorded DOM visibility/content on animation frames;
resolution is approximately one display frame, not submillisecond paint
precision. Initial sign-in/page-load costs are outside this click budget.

Fixture: 360 completed parent tasks, 40 sub-tasks, 144 comments, 6 synthetic
320 × 180 PNGs (173,098 bytes each), project labels/files and 5 announcements.
Eight tasks have 36 long paragraphs, 18 comments and 5 sub-tasks each. The
same fixture and measurement script were used before and after. Tests that
created extra tasks ran outside the measured comparisons.

| Network latency | Open | Panel/title before → fixed | Description before → fixed | Main-thread time before → fixed |
| --- | --- | ---: | ---: | ---: |
| 0 ms | First | 211.9 → 163.7 | 211.9 → 216.5 | 213.6 → 235.2 |
| 0 ms | Another task | 170.1 → 73.2 | 170.1 → 108.1 | 125.2 → 128.4 |
| 0 ms | Reopen | 90.4 → 84.6 | 90.4 → 84.6 | 132.5 → 122.4 |
| 100 ms | First | 257.5 → 125.0 | 257.5 → 201.4 | 215.0 → 201.1 |
| 100 ms | Another task | 228.9 → 62.8 | 228.9 → 183.5 | 127.7 → 121.9 |
| 100 ms | Reopen | 82.5 → 79.3 | 82.5 → 79.3 | 119.5 → 116.0 |

Comments, sub-tasks and the already warmed description images appeared on
the same sampled frame as the description in every case. Main-thread time
is the CDP `TaskDuration` delta through 350 ms after description/comments/
sub-tasks appeared; it includes list/background work, not just React render
time. First-open CPU can increase because the known row and full body render
separately. The fast first description's 4.6 ms difference is below one frame;
there is no demonstrated improvement for that particular case.

Panel means the actual `[data-task-in]` surface. On a response exceeding the
400 ms gate, the old code can first show that surface with only Close, then
leave it blank until the response. The stalled-response regression reproduces
the blank state, independently of normal round-trip variability.

| Open, either network setting | Requests before → fixed | Response body bytes before → fixed | Click-time JS bytes |
| --- | ---: | ---: | ---: |
| First | 6 → 5 | 120,079 → 60,944 | 0 |
| Another task | 6 → 5 | 121,345 → 62,210 | 0 |
| Reopen | 3 → 3 | 59,182 → 59,182 | 0 |

Counts include speculative adjacent-task reads and an occasional shell
`/workspaces` read. The selected task itself changed from two concurrent
full reads to one on a new open. The removed response was 59,135 bytes in
this fixture. Local API responses were uncompressed; production Caddy uses
gzip, so the byte/throughput penalty should not be copied literally to live.
Per-sample results, including the intermediate row-first-only change, are in
`task-open-measurements.csv` beside this report.

## Ranked costs and confidence

These costs overlap and must not be added. All measured costs below are
local, unless explicitly labelled live.

| Cause | Measured cost | Confidence and disposition |
| --- | --- | --- |
| Full-read rendering gate, made worse by row-seed eviction | Known title delayed an extra 132.5 ms on first open and 166.1 ms on another task at 100 ms latency. The code waits up to 400 ms even with a seed; an evicted seed can leave it empty beyond that. | Proven by the stalled-response test and row-first intermediate build; fixed. |
| Duplicate selected-task request from hover and mount | One extra 59,135-byte response and one extra 25-statement task request. Removing it improved the intermediate build's description from 305.1 to 201.4 ms first, and 288.9 to 183.5 ms next. | Proven by request capture and the intermediate comparison. Savings are subject to scheduling noise; fixed using existing in-flight state. |
| Network distance and payload delivery | 100 ms configured latency per round trip; the main response must still travel once. Cold images require a second leg after the task response unless preloaded. | Proven locally. Public live TTFB was about 190–220 ms after TLS; the owner's exact network is unknown. |
| Client mounting/rendering | Fixed-build whole-window main-thread time: 201 ms first, 122 ms next, 116 ms reopen at 100 ms latency. Title first visible at 125/63/79 ms. | Proven locally; includes the long list and other work. No redesign or broad rendering refactor. |
| Server/database work | Full task median 28.2 ms; individual warm SQL execution mostly below 2 ms. Live public DB round trip 1.3 ms. | No evidence this fixture needs a new index or cache. Production authenticated endpoint timings remain unknown. |

## The complete path

1. A task row/card calls the project's shared `useTaskData.setOpen`, then
   `onNavigate({objectId})` updates the address and mounts `TaskDetail` in the
   already mounted `Tasks` screen. Number-to-ID knowledge comes from the
   loaded list; a normal row click needs no task-handle lookup request.
2. `App` is lazy at initial application load. `Project`, `Tasks`, `TaskDetail`
   and `Editor` are static imports inside that loaded application graph.
   There is no lazy panel/editor chunk on this task-opening path. The local
   App chunk was 959,276 uncompressed bytes; all measured task clicks fetched
   zero JavaScript. Optional emoji, diagram, formula and document-import code
   does not block this ordinary description.
3. Pointer entry/down calls `near`, which starts `readTask`. The old mount's
   `load` bypassed it with a direct `api('/tasks/:id')`; the fix joins it.
4. The mount reads `/projects/:id/cycles` in parallel with the selected task.
   Cycles are initially taken from project memory. The task response carries
   title/facts/body, sub-tasks, comments and older-comment cursor, signed file
   URLs, time/spend, agent/integration/reminder/blocker data. Description,
   comments and sub-tasks have no separate initial HTTP waterfall.
5. The old `whole` gate hid row-seeded data until a complete read or its
   400 ms timeout. `memory.ts` bounds individual task entries to 60: seeding
   more than 60 list rows can evict the rows at the beginning. The project
   still owns these rows in its list state. The fix re-seeds the pressed row
   at `setOpen`, without increasing the cache limit, and allows that seed to
   draw immediately in the common panel.
6. After body/child components mount, `/tasks/:id/agent-messages` is read.
   History adds `/activity?object=…&limit=13` only when its panel is open.
   Older comments load on demand. Files already have signed URLs; a cold
   image's bytes follow the main response, without a per-file URL request.
   The longest ordinary observed API chain is two requests: task → agent
   messages. A cold image is also task → blob. These follow-ups do not gate
   the known title. Global reads can wait up to three seconds for pending
   writes (`afterWrites`), but no such write barrier explained this baseline.

## Server and storage evidence

Five direct samples per endpoint, real authenticated local session, no browser
traffic running concurrently. Query counts came from this isolated Postgres's
duration log, counting executed/simple statements rather than protocol
parse/bind messages. Counts include middleware, auth, transaction and context
statements as well as data queries.

| Endpoint | Median wall ms | SQL statements | Response body bytes |
| --- | ---: | ---: | ---: |
| `/tasks/:id` | 28.2 | 25 | 59,111 before fixture image-size metadata was updated |
| `/projects/:id/cycles` | 5.3 | 6 | 13 |
| `/tasks/:id/agent-messages` | 9.6 | 7 | 34 |
| `/activity?object=:id&limit=21` | 9.0 | 6 normally; one sample 7 including background maintenance | 32 |

Task reads submit 18 related data reads together in one actor transaction;
the database still executes them on one transaction connection. Two blocker
queries follow. No application loop issued a query per comment, sub-task or
file. Row policies do have per-row plan subexpressions; the measured cost
does not justify changing permission behavior.

`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`, as `tracker_app` with the same
actor/workspace and JIT off, on the actual captured parameterized queries:

| Query | Planning ms | Execution ms | Relevant access |
| --- | ---: | ---: | --- |
| Comments with author/reactions/permissions | 6.753 | 4.601 | Indexed/bitmap comment access, 18 kept comments |
| Main task with labels/ancestors/reactions | 2.525 | 2.273 | Task primary-key lookup; a policy subplan scans 400 tasks once |
| Five sub-tasks | 0.423 | 0.492 | Bitmap task access |
| Body/comment file references | 0.615 | 0.807 | Task primary key, indexed comments, six-file scan |

The warm logged executions of those four statements were 1.051, 1.608,
0.428 and 0.661 ms respectively. EXPLAIN adds instrumentation/cold-plan cost.
No schema migration is needed.

`linkForReader` signs locally and synchronously; it makes no network storage
call. All six 173,098-byte PNGs returned 200 locally in 1.84–2.86 ms each
(median 2.04 ms, server-timing 1 ms). They were read sequentially here only
to measure each file separately; the app's image preloading is parallel.
The main journey's images had already been warmed by existing project/read
ahead behavior. Production uses bucket storage through the server, and its
authenticated cold-object latency was not measured.

## Read-only production checks

Public `curl --compressed` only; no live login, account creation, credential
read, or mutation. `/health?db=1` reported commit `9ed57dc`, DB 1.3 ms, bucket
storage and server-mediated links. HTTP/2 was negotiated; HTTP/3 was advertised.
HTML and hashed JavaScript used gzip. Both tested hashed assets had
`cache-control: public, max-age=31536000, immutable`.

One cold root request took 2,413 ms (connect 2,019 ms, TLS completed 2,212 ms),
an outlier outside task-click timing. Subsequent public requests connected in
183–354 ms and completed TLS in 370–562 ms. The 959 KB App asset transferred
299,055 bytes compressed; startup cost is separate from opening a task after
the list has loaded. No authenticated production timing is inferred from
these unsigned requests.

Read-only `ssh workpod`: load 0.23/0.46/0.62, about 5,071 MB available of
7,941 MB RAM, no swap in use. `docker ps` returned permission denied for the
Docker socket. No privilege escalation or alternate log access was attempted;
the app's existing container request timings therefore remain unavailable.

## Scope, validation and remaining work

Production changes touch only `TaskDetail.tsx`, `taskDetail/model.ts` and
`tasks/useTaskData.ts`. No dependency, new cache, schema, backend, loaded-panel
styling or UI-agent-owned file changed. The existing bounded task memory and
in-flight read are reused. A read begun before an edit cannot replace its
refresh, and an old completion cannot erase a newer in-flight entry.

- New long-list/stalled-read browser regression fails on the original
  production build (title absent while the read is held); passes with the fix
  and checks that the selected-task read is shared.
- New read-order unit regression fails on the original source and passes with
  the fix; covers sharing, edits during a pending read, stale responses and
  in-flight cleanup ordering.
- All 11 task-loading/peek/back browser checks passed with one worker,
  including drafts, expansion, arrows, Escape/close, permission refresh and
  phone behavior.
- All 271 web unit tests passed with one test process at a time.
- Web production build, web typecheck, scoped Biome and `git diff --check`
  passed.

Speculative adjacent-task reads, the cycles refresh, cold network/storage
delivery, first-use rendering cost and the full-page `taskReady` behavior
remain. None needs a new caching layer or dependency to fix this complaint;
production-specific slow SQL or object storage would need an authenticated
trace before a backend change. The isolated server and database are stopped
after verification. Nothing was pushed, deployed, merged or opened as a PR.
