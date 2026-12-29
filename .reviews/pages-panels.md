# Review: pages, panels, task detail, and editor menus

## Follow-up — shared page origin, 2026-12-29

- Base: `33986f57`. Scope: Reports, the global Projects list, People/Agents roster and details, account/workspace Settings, Instance, and Notifications. This follow-up examines horizontal page geometry; it does not replace the broader source/action review below.
- Cause: Reports, Projects and the roster each centered a 1160px outer column; person detail repeated that column, while agent detail centered an 860px column. Their headings therefore moved away from the shared pane gutter as the window widened. Reports/Projects/roster also forced a scrollbar reservation independently of My Tasks. Settings centered its 760px section inside an additional pane and requested the shared `data-steady` scrollbar policy.
- Local fixes: Reports and Projects now fill their available pane inside `--gutter`; People/Agents roster and both detail types do the same. Their forced scrollbar utilities were removed so root's shared scrollbar policy owns reservation consistently. Top-level data wrappers carry `data-surface-content` for direct rendered geometry assertions. Settings retains its 760px reading width but begins at its section gutter instead of centering. No row, query, permission, callback, tab, or action changed.
- Inspected source: `Reports.tsx` outer scroller/content at 451–464; `Projects.tsx` at 166–170; `app/membersScreen.tsx` detail at 75–128 and roster at 148–151; `Agents.tsx` detail at 692–694; `app/person.tsx` body/grid at 118 and 269; `app/settingsScreen.tsx` section at 382–406. Account field widths and AgentSettings' bounded pickers are local controls, not page offsets, and remain intentional.
- Shared integration completed: `--gutter` remains 24px desktop and 16px below 1024px. Page scrollers reserve one trailing track; `.reads` starts at that gutter and leaves excess space at the end. Instance heading/body and the restricted People screen are left aligned. Chat's obsolete centering-only translation was removed after a regression reproduced 192px of unwanted movement; its thread-pane animation remains intact.
- Intentional exception: Notifications is a fixed right-hand drawer (`app/notes.tsx`, 183–196), 420px or 92vw wide, opened over the current route. Its scroll body uses `data-own-bar` at 253–258; it does not participate in page centering. The current local edition has `admin: null` (`edition.tsx`, 29); Webhooks administration is a Settings section. These surfaces were inspected without adding new page wrappers or actions.
- Combined-tree validation is complete: the persistent global/project/chat geometry regressions and temporary rendered matrix cover 2000/1440/1024/768/390px, person/agent details, Settings, Home, Files, Announcements, Activity, full tasks, board scrolling and Instance. Light/dark screenshots were inspected. Scoped Biome, web typecheck, production web build and whitespace checks pass. Final batch/rerun details, analyzer caveats and source fingerprint are recorded in `.reviews/ui-reskin.md`; the early CUA availability failure is superseded by the successful headless rendered checks.

## Context and review boundary

- Repository: tuff, branch `main`, base HEAD `ffae6fa84c1a54cafb82e74fcd73be677a67041f`.
- Reviewed 2026-12-28: accumulated working changes against HEAD, including new RecordTable and task-peek files, rather than only this agent's latest edits.
- Two passes: correctness/permissions/action wiring first, then maintainability/ownership/dead branches. Follow-up changes received focused review and rendered regression checks.
- The existing uncommitted reskin was preserved. No commit, reset, dependency, backend feature, or unsupported UI action was introduced by this agent.
- Outcome: no remaining high-confidence blocking finding in this bounded scope. Final combined-tree build, checks, and release are root-owned and were still running when this ledger was written.

## Reviewed scope

Changed hunks and their immediate consumers were reviewed in these page families:

- People/agents and record tables: `RecordTable.tsx`, `app/membersScreen.tsx`, `app/person.tsx`, `PersonCard.tsx`, `TheirWork.tsx`, `Agents.tsx`, `AgentSettings.tsx`, `AgentReach.tsx`, `AgentWeek.tsx`, `Projects.tsx`, `AuditLog.tsx`, and token table rendering in `account/security.tsx`.
- Settings/account/instance: `Account.tsx`, changed `account/*` files, `app/settingsScreen.tsx`, `WorkspaceSettings.tsx`, `WorkspaceExport.tsx`, `Admin.tsx`, `Instance.tsx`, `InstanceHealth.tsx`, `FeedbackSettings.tsx`, `WaysIn.tsx`, `Github.tsx`, and `Slack.tsx`.
- Public/auth/invitation pages: `Access.tsx`, `Connect.tsx`, `Join.tsx`, `Setup.tsx`, `SignUp.tsx`, `NewWorkspace.tsx`, `Nowhere.tsx`, `Unconfirmed.tsx`, `AddMembers.tsx`, `InviteDialog.tsx`, `Leaving.tsx`, `app/hostJoin.tsx`, `app/hostSignIn.tsx`, `app/signIn.tsx`, `app/signInNotice.tsx`, `PublicBoard.tsx`, `PublicDoc.tsx`, and `FeedbackPage.tsx`.
- Activity/announcements/files/reports: `Activity.tsx`, `app/notes.tsx`, `PostDetail.tsx`, `project/postsList.tsx`, `Docs.tsx`, `project/filesList.tsx`, `ProjectSettings.tsx`, `Reports.tsx`, and changed `reports/*` presentation code.
- Chat: `Chat.tsx`, `Channels.tsx`, `ChatComposer.tsx`, `chat/Chats.tsx`, and changed room header/people/settings/new-channel, message row/menu, shared pane, thread, and room tool/history presentation paths.
- Task details: the accumulated `TaskDetail.tsx` diff and changed `taskDetail/*` files, including property/action relocation, blockers, subtasks, history, time, triage, and task-model readiness. Relevant existing permission, paging, focus, cache, and edit callbacks were traced.
- Integration changes made here: My Tasks' local creation guard in `App.tsx`; announcement action placement in `Project.tsx`/`projectHead.tsx`; task default/expansion plumbing in `Tasks.tsx`, `Project.tsx`, and `project/useProjectFrame.ts`; editor suggestion-menu portals in `Editor.tsx`.
- Relevant tests and documentation: `e2e/task-peek.spec.ts`, `e2e/settings.spec.ts`, changed author/heading/arrival assertions in `e2e/stage3.spec.ts`, `e2e/chat-keys.spec.ts`, and `docs/specs/task-peek.md`.

This is a review of the changed UI surface and necessary supporting paths, not a fresh audit of every unchanged implementation in those files. In particular, unchanged collaboration/upload internals, credential protocols, server authorization, and the editor's full extension set were not comprehensively re-audited.

## Correctness findings and resolutions

- **PAGES-R1 — resolved, P2:** the new task History tab could remain selected and display cached history after refreshed permissions removed `activity.read`. `TaskDetail` now derives the shown tab from the current permission and falls back to Comments immediately. Agent tabs already settle retained selection against currently offered tabs; Activity's route guard remains in place. A mounted reconnect/permission-refresh regression confirms the History control and panel disappear while the same task stays open.
- **PAGES-R2 — resolved, P2:** the token table changed actions to `display:none` until hover/focus-within, but its desktop rows contained no other focusable element. Tab could never enter the row to reveal access/revoke. The actions now remain tabbable, become visible on focus-within, and overlay the dates without changing row geometry. Small/touch layouts retain their action line. A mounted keyboard test tabs from New token through access and revoke without hovering.
- **PAGES-R3 — resolved, P2:** the new My Tasks creation action treated any accessible project as a creation grant. The local `canMake` expression now requires workspace `task.create` or an actual project's `task.create`. Existing global TopBar creation behavior was traced and recorded as preexisting; it was not expanded into a separate permission framework. Root owns the final negative-grant fixture regression.
- **PAGES-R4 — resolved:** regression diagnosis showed the editor's fixed block menu painted below the later Comments composer because it remained inside FileDetail's isolated body stack. That isolated ancestor predated this reskin. The `/`, `@`, and `#` suggestion menus now portal to `document.body`, matching the existing floating editor controls. Mouse picking, focus retention, menu placement, and Escape handlers remain wired. The previously intercepted block-menu task-link test passes without forced clicks or relaxed assertions.

Other concrete alignment fixes completed in this scope:

- Empty Activity retains its filter tabs, as populated/loading states do.
- File columns use the pane's width rather than only the window width. Filename and origin metadata occupy separate lines, so origin controls do not shrink to zero in a narrow pane.
- Task peek headers use the same 48px height as the tool heads.
- New announcement sits at the right of the project tab row on desktop; the redundant toolbar row is removed. The existing creation dialog, permission guard, loading path, and phone menu-row action remain intact.
- Chat author tests use a semantic `data-message-author` marker rather than a font-weight class changed by the reskin.

## Clarified task presentation behavior

The user's later instruction supersedes the original universal mode switcher:

- Settings retains three device defaults: side peek, centre peek, and full page.
- Full page has no presentation buttons.
- A centre peek opened by default has no presentation buttons.
- Side peek has one expand control. Only a centre peek expanded from that side peek has one collapse control back to the side.
- Expanding/collapsing preserves the mounted task, comment draft, and URL. Closing still closes the task. Paging or closing clears the temporary expansion; the next task uses the preference. Phone presentation stays full page.

Temporary expansion is a task-local ID in Tasks. The obsolete universal `onHow`/`onTaskIn` callback and ProjectFrame override were removed, avoiding parallel authorities for the same preference.

## Side peek close animation and race review

- Header close and eligible Escape now animate the existing side panel out before route closure. The list remains in its original layout, while the current draft and address stay available during exit.
- Existing `useShown`, Dialog, and Beside motion were inspected first. This action uses shared `SLIDING` timing and a cancellable browser Animation whose completion controls route closure; no new generic motion layer or timeout-based navigation was added.
- Repeated close requests reuse one pending exit. Task/presentation changes and unmount cancel that animation. Completion verifies the same pending animation, task identity, and side presentation before invoking the current close callback.
- Deferred Escape frames are cancelled and identity-checked as well. Full/centre close behavior and deletion paths are unchanged.
- Reduced motion bypasses the animation and closes immediately.
- Rendered tests inspect an actual middle animation frame: the 620px panel has moved right while remaining partly on screen; the list bounds are identical, the draft remains, and the task URL remains. They then verify removal, list URL, and returned focus.
- A separate mounted test pauses an exit, opens another task through the list, and verifies the old animation is cancelled/idle, its completion is rejected, and the new task remains open. The reduced-motion case verifies no exit animation/closing marker is started.

## Chat keyboard harness correction

The full regression run exposed intermittent failures at either ArrowUp or the final E shortcut. Error snapshots retained the text that `fill('')` had supposedly cleared (`half a thought` or `e`). The synthetic contenteditable replacement raced ProseMirror's DOM reconciliation.

The test now clears through the editor's real select-all/Backspace keymap and asserts the line is empty; before E it also asserts focus has left the composer. All original edit-focus assertions remain unchanged. No chat keyboard product logic was changed. Five consecutive repeats passed after this correction.

## Maintainability pass

- Shared RecordTable owns table geometry; row actions, rights, and callbacks stay with their owning pages. Existing per-project permission sources remain authoritative.
- Agent selection settles against offered tabs; settings continue to use the existing section/permission model. Auth/public-page diffs predominantly change presentation and preserve submit, disabled, busy, proof, and navigation guards.
- Editor menu fixes cover the three sibling suggestion menus together instead of one isolated z-index adjustment.
- The revised peek API expresses expansion only, removing unsupported cross-mode controls and unused plumbing. An unreachable desktop/phone button variant branch was removed from the phone-only announcements head.
- The side-close effect has one narrow Biome dependency suppression: identity/presentation dependencies intentionally cancel a previous exit. Removing them would reintroduce the stale completion race. No analyzer policy was weakened.
- Large existing controllers were reviewed in the relevant changed paths; broader decomposition was not folded into the reskin.

## Validation and evidence

- `pnpm --filter @tracker/web typecheck`: passed repeatedly, including after the final peek mapping and side-close source changes.
- `pnpm exec biome check web/src/ui/TaskDetail.tsx e2e/task-peek.spec.ts e2e/chat-keys.spec.ts`: 3 files checked, passed after the narrow lifecycle-dependency comment.
- Scoped `git diff --check`: passed for this agent's changed source, tests, and spec.
- Five prior failing cases on current source at `http://localhost:5182`, API 8789: **5 passed in 28.6s**. Covered drag tint with exact box geometry, ArrowUp/E, block-menu task linking, departed-chat reading, and attachment foot geometry. Output: `/private/tmp/tuff-pages-final`.
- Clarified three-default mapping: **6 passed in 18.8s**. Output: `/private/tmp/tuff-peek-controls-final`.
- Final side-exit batch: **all 9 task-peek cases passed**; its tenth case was the old synthetic-clear chat failure, so the combined batch was 9 passed / 1 failed in 54.4s. Output: `/private/tmp/tuff-side-exit-final`.
- After the chat harness correction: **5/5 consecutive repeats passed in 14.6s**, one worker, retries disabled. Output: `/private/tmp/tuff-chat-key-clear-final`.
- Representative rendered review included dark desktop People/Agents and Settings, desktop/mobile notifications panel, light desktop notifications, side/centre peek property alignment, phone full-page fallback, narrow file columns, and desktop/phone announcements. Announcement New opens the existing title/body/draft/publish dialog; it was closed without publishing audit content.
- The two geometry harnesses now await only the `page-in` arrival animation before establishing initial bounds. Exact no-movement assertions were retained; product arrival motion was preserved.

## Residual limits and ownership

- Shell/sidebar/navigation/Electron are covered by the shell agent. Task list/board/timeline/calendar implementations and their broader cleanup are covered by root/the tasks agent. This ledger covers only the explicit integration/peek edits in those shared files, not their complete accumulated diff.
- Shared kit/theme/glyph/data changes and My Tasks/Stats layout are root-owned; this review traced only the consumers needed for these page fixes and the one local creation guard.
- No independent full backend authorization, storage, cryptography, native platform, packaging, or production deployment review was performed here.
- Visual checks are representative English desktop/phone/light/dark cases, not every route, locale, data volume, or physical device. Translation catalogs were not linguistically re-reviewed.
- Projects' Bin hover-only actions were compared with HEAD and their ancestors. The same static Bin parent and hidden actions were already present; Archive already had a tabbable opener. This was recorded as a preexisting low-priority accessibility advisory, not attributed to the new RecordTable layout or expanded into new functionality.
- Root owns Fallow advisory reports, final combined-tree lint/build/test results, and the integrated rerun after the last freeze. Earlier partial failures are documented above rather than represented as a clean final suite.
