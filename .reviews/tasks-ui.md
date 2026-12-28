# Review: task views, calendar, and board sharing

## Project context

- Repository: `tuff`, remote `https://github.com/declancowen/tuff.git`, branch `main`.
- Base: `ffae6fa84c1a54cafb82e74fcd73be677a67041f`.
- Target: the accumulated working tree against HEAD, including the earlier reskin work.
- Stack: React, TypeScript, browser renderers, existing task/event API clients.

## Scope

- Complete changed production files: `web/src/ui/tasks/{board,boardView,calendarView,cardRenderer,datesMenu,listView,peopleView,rowRenderer,taskMenu,timelineView,view}.tsx`, `tasks/{useTaskActions,useTaskData,useTaskKeys}.ts`, and `ui/{PublicBoard,BoardSharing,TaskTick}.tsx`.
- Task integration paths and removal of redundant renderer arguments in `ui/Tasks.tsx`; the root agent owns its complete review.
- Regression changes in `e2e/calendar.spec.ts`, `e2e/view-order.spec.ts`, and the calendar geometry case in `e2e/ui-alignment.spec.ts`. Root owns the remaining alignment cases.

## Hotspots

- Moving View from a persistent side panel into a transformed popover must preserve nested controls.
- Adding menu actions must preserve access to the last action near the viewport edge.
- Calendar layout must retain six complete weeks, week snapping, drag/resize dates, and the undated tray.
- Shared boards remain read-only; moving controls must retain filtering, sorting, grouping, selection, and route behavior.

## Review status

- Reviewed 2026-12-28 with separate correctness and maintainability passes.
- Open confirmed production findings in this scope: 0. Resolved correctness findings: 3; resolved maintainability finding: 1.
- Outcome: scoped source review complete; final combined-tree test and analyzer reruns remain root-owned. This is not a blanket test or release approval.
- Risk: medium, because the reskin relocates controls and changes the geometry used by drag/scroll interactions.
- Confidence: high for the confirmed fixes and inspected source paths; final automated regression results are pending at this handoff.

## Turn 2 — 2026-12-28, focused menu dismissal follow-up

- Root's final 91-case run passed the menu clamp assertions but exposed that the task context menu had no Escape handler. Its dismissal assertion failed; the separate assignee-menu regression passed.
- **TASKS-003 — resolved in source, validation pending:** the onTask state owner (`tasks/useTaskActions.ts`) now registers an Escape listener only while its menu is open, prevents the key's default action, closes the menu, and cleans up the listener. DatesMenu already had Escape handling; it now consumes the key before closing for consistent nearer-menu behavior. No menu action callback or positioning path changed.
- The existing task-menu regression now checks that Escape dismisses the menu while preserving a selected row, then a second Escape clears that selection. The calendar regression dismisses its date menu with Escape, verifies unchanged dates, then reopens it and clears dates through the real action.
- Correctness and maintainability recheck covered the state owner, selection capture-phase guard in useTaskKeys, row modifier-click behavior, and the DatesMenu sibling. No new abstraction or exported helper was added. Web typecheck, scoped Biome formatting, and scoped diff checks passed after the fix.
- Outcome: focused source fix complete; root owns the isolated/combined browser rerun because another pooled suite is active. The 91-case result is not recorded as a clean pass: it had 87 passes, 1 skip, and 3 failures, with the other two owned by root/pages.

## Turn 1 — 2026-12-28

- Scoped production diff SHA-256 after fixes: `b6e3e44b654873cd0bf82415cd487431991cd5a092c7b29b6c4cca25bb5aefb7` (`git diff --binary HEAD` over the scoped production paths and `Tasks.tsx`).
- Intended change: align the task/calendar UI with the supplied reference while keeping supported actions wired and avoiding dead UI/state.
- Intent versus actual: month/week/agenda presentation shares one toolbar; tray/grid headings align; narrow layouts remain usable; task filters, sorting, grouping, existing persistence keys, and API callbacks retain their owning paths.

### Correctness pass

- **TASKS-001 — resolved, P2:** the newly universal View popover has a transform and hidden overflow. WhoFilter's inline fixed submenu used viewport coordinates inside that transformed containing block. At 1280px the menu was offset and clipped, and autofocus scrolled the parent horizontally so its other controls disappeared. WhoFilter now portals its blocking overlay and menu to the body in the same z60 wrapper used by the existing person/date pickers. Verified at 1280, 768, and 390px: all first three choices hit-testable, parent button position retained, None/Everyone selections update the filter and leave View usable. A width-variant regression was added to `view-order.spec.ts`.
- **TASKS-002 — resolved, P2:** adding Open in new tab increased the date/task context-menu height while retaining raw pointer Y. A real calendar click at y748 produced menu bottom817 in an 800px viewport; a task-row click at y720 produced menu bottom819 and Delete bottom815. The previous two-row task menu would fit at the same point. Both owning menus now measure their rendered height in a ref and clamp Y with the existing WindowTabs pattern. After the fix both menus ended at792 and their last actions at788. Real clicks verified Clear dates persisted both dates as null and Delete removed only a temporary fixture task. That fixture project was deleted afterward. Regression checks cover the lower-right edge and retain the real Clear dates callback assertion.
- Reviewed sibling overlay paths: View's remaining choices are native selects or inline controls; shared RowPick, person, and date pickers already use portals. DatesMenu is shared by the timeline and calendar; taskMenu is shared by list/board renderers. The fix stays in those owners and preserves their permission checks and callbacks.
- Calendar geometry: fractional row height fits six weeks on short laptops rather than clipping the last week or showing a sliver of a seventh. Week scroll tests allow the browser's integer scrollTop rounding within1px. Weekday/date alignment, hover/touch create targets, month/week/agenda toolbar, tray heading, and phone day groups were inspected in light/dark and narrow states.
- PublicBoard still supplies read-only task capabilities through its existing adapter. Task mutation controls remain guarded, shared task windows disable editing, and project-only tab routes return null on public URLs. BoardSharing's changes are presentation-only; its existing rights and server actions remain intact.
- Traced current filter/sort/group/default paths through View questions/answers, `useTaskData`, `model`, `useListShape`, and `Tasks`. Parent/subtask inclusion, selected-row ordering, column grouping, persisted display preferences, and narrow-mode fallbacks retain their existing source of truth.
- Traced selection/bulk and movement paths through `useTaskKeys`, `takenBar`, `useBoardMoves`, `useBoardLayout`, `useColumnPanes`, and the calendar/timeline handlers. The new scrim checks prevent keyboard actions reaching the list behind a peek. Calendar/event write checks, optimistic updates, undo, and date payloads remain in their existing handlers.
- TaskTick retains its existing finish queue, confirm, and undo paths; only its cancel-button presentation changed.

### Maintainability pass

- **TASKS-M1 — resolved:** removing ViewPanel left filter/display arguments and types in listView, boardView, and peopleView solely to serve UI that no longer existed. Removed those arguments, their matching Tasks call payloads, imports, and obsolete panel-layout comments. Removed unused timeline `Row.last` and `Block.panel` fields and their calculations. Real View, filter, display, sort, and grouping handlers remain in Tasks/View and their data owners.
- Shared View questions continue to drive the row menus and View answers, avoiding a second set of sort/group choices. Calendar navigation/scale/tray remain owned by the shared CalendarView and existing calendar state hook.
- No new dependency, state owner, generic positioning abstraction, backend contract, or unsupported action was added for the review fixes. Large calendar/timeline controllers predate this pass; broad decomposition was deliberately deferred because it is not required to restore the reskin's behavior.

### Branch-totality proof and challenger pass

- Reviewed full changed files, not only current-turn hunks. Revisited the removed ViewPanel sites and their current callers after the first pass, which exposed TASKS-001; followed its overlay/containing-block family through shared pickers and the new menu rows, exposing TASKS-002.
- Non-delta source traced: `tasks/{model,useListShape,useBoardMoves,useBoardLayout,useColumnPanes,takenBar,calendarBar,calendarShow,timelineBar,fromList}`, shared Popover/Choice/RowPick/Over/person/date controls, project task route helpers, and WindowTabs' `placeIn`/`OpenInTab` contracts.
- Rechecked calendar drag/resize and month snap assumptions after the fractional row-height change. Root fixed the end-grip test to center the target day before measuring its grip; production resize semantics were preserved.
- Fixture investigation distinguished app behavior from repeated-test contamination: calendar staging left assigned projects behind, crowding My Tasks under +more. Cleanup now deletes only the project created by that page. It does not globally sweep or reseed data.
- Root owns the remaining complete Tasks/MyTasks/shared kit/theme review, other pages/task detail, native shell review, and the final integrated regression run.

### Validation

- `pnpm --filter @tracker/web typecheck` — passed after the final production changes.
- Scoped `git diff --check` — passed.
- Scoped Biome format — passed.
- Playwright discovery for both new `view-order.spec.ts` regressions — passed, 2 tests discovered. Root will execute them centrally against the final stable build.
- Direct browser checks: month/week/agenda, six-row laptop geometry, tray baseline, light/tablet/phone overflow; WhoFilter at1280/768/390; bottom-edge date/task menus and real action callbacks — passed.
- The earlier stable calendar run passed the task date/resize/scroll behavior after the test geometry fixes; My Tasks fixture isolation and the final added regressions require the root's fresh pooled run. No final-suite pass count is claimed here.

### Analyzer and architecture evidence

- Reused the same-session root Fallow4.1.0 advisory full, production, duplicates, and health inventories in `/private/tmp/tuff-fallow-{full,production,dupes,health}.json`. These reports precede the final scoped fixes; root owns the affected/final-tree rerun and baseline comparison.
- The repository has no configured Fallow blocking gate. Inventories include substantial existing unused-export, duplication, and controller complexity signals; they are not a clean gate or evidence for deleting public/dynamic entries without caller proof. No analyzer config, baseline, suppression, package boundary, or policy was changed here.
- Current architecture remains presentation renderers over existing task/event state and API owners. The remediation narrows renderer contracts and fixes overlay ownership; it does not introduce an alternate mutation path. The new regressions encode the affected geometry invariants.

### Residual limits

- Combined-tree automated checks and final analyzer evidence remain with root. No commit, push, deployment, or release was performed.
- Native OS gestures, production behavior, and every browser engine were not verified in this scoped browser pass. Broader existing controller complexity remains outside this reskin cleanup.
