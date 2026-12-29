# Review: accumulated UI reskin and desktop integration


## Follow-up — consistent pane gutters, 2026-12-29

- Base: `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`, `main`; review target is the complete inherited layout diff plus its integration corrections. Risk: medium, shared presentation and scrolling. Correctness and maintainability passes completed; no unresolved blocking finding remains in this scope.
- Outcome: My Tasks, Reports, Projects, People/Agents and Chats use one pane origin and available width. Roster/details, Home, Instance and Settings stop recentering as the window grows. Reading tools, chat and full tasks keep their existing reading measures while starting at the pane gutter. Centre-peek, public/auth/reader and local control widths remain intentional exceptions. The cream/charcoal palette, capabilities, API contracts and backend files are unchanged.
- Shared ownership: `--gutter`, `.reads` and page scrollbar reservation stay in the theme; page wrappers supply their own gutter; dense list/board scrollers keep their existing custom bars. The flush My Tasks heading and calendar body reserve the same trailing track. Removed obsolete Project width plumbing and outdated geometry comments; added no dependency, state store, public export or generic layout layer.
- **GRID-R1 — resolved:** Chat's old centering compensation still translated its room after the frame became left anchored. A frame-by-frame regression reproduced a 192px displacement. Removed only that obsolete compensation; thread entry/exit, resizing, overlay mode and reduced-motion behavior remain with their existing owners. The regression now keeps the room within 1px throughout opening and closing.
- Invariant/variant proof: global pane geometry at 2000/1440/1024/768/390px; project reading origins; full task and side/centre/phone presentations; empty and populated pages; Home/toolbar navigation; horizontal board scrolling and custom list bars. Rendered light/dark desktop and phone states were inspected. Existing menu, grant, draft, route, focus and side-exit regressions remain passing.
- Browser validation: the initial combined UI-alignment, task-peek, project-column and chat-key batch passed all 30 cases (1.1m, two workers, no retries). The final selected batch passed eight cases and exposed two harness issues: the old calendar test expected pure white after the approved ivory palette change, and the new reading test assumed Website already contained tasks. The calendar now asserts the resolved `--on-today` token; the reading test creates its own task through the existing UI helper. Both corrected cases passed together (7.9s). This gives 35 distinct persistent regression cases passing across the batches/reruns; no full-suite claim is made.
- Remaining-surface audit: a temporary geometry/screenshot harness passed the complete Reports, person/agent detail, six Settings sections, Home, Files, Announcements, Activity, Project Settings, board and full-task matrix (31.7s). Instance heading/body alignment passed separately at all five widths using the existing owner-screen fixture (3.9s). Temporary probes were removed from the checkout; source and screenshots remain under `/private/tmp/tuff-layout-rendered-audit.spec.ts` and `/private/tmp/tuff-layout-visual/`. Earlier probe failures were hidden-file-input/wrong-selector assumptions and a narrow heading intentionally absent; corrected probes passed without product changes or relaxed gutter assertions.
- Static/build checks: web typecheck passed; scoped Biome checked 16 supported source/test files; CSS compiled in the production web build, which passed in 42.50s. Existing third-party annotation and chunk-size warnings remain. Whitespace checks passed. Evidence: `/private/tmp/tuff-layout-{regressions,final-tests,final-rerun,build,typecheck,biome}.log`, plus `/private/tmp/tuff-room-motion-{before,after}.log`.
- Fallow 4.1.0: refreshed full, production dead-code and changed-file audit on this source tree. Full inventory is 4,428 versus 4,431 at the base; default error-severity count stays 725; duplicates fall 434→433; full dead-code identities are unchanged (876), production dead-code stays 1,011. Changed audit is `warn`, with zero introduced dead-code, complexity, duplication, styling or diff-risk candidates. Four worsened health signals describe the two explicit presentation class choices in the existing TaskDetail/frame functions; they remain owner-local, covered by the full/side/centre regressions, and do not justify a broad controller refactor. No analyzer policy, threshold or suppression changed. See `.audits/fallow.md` and `/private/tmp/tuff-layout-fallow-{full,production,changed}.json`.
- Review closure: reassessed the full working diff against the base and prior reskin decisions. Rechecked shared `.reads` consumers, page/own-bar scrollers, PageHead/menu portals, TaskDetail presentation mapping, Project frame/tool headers, chat thread/shared panes, public readers and local width caps. The challenger pass targeted ultrawide centering, narrow overflow and motion during thread/peek transitions. No backend/auth/deployment implementation is included; separate workstreams own those changes. Browser coverage is representative Chromium rendering, not every engine, locale or physical device. Prior native-shell evidence below remains tied to its recorded revision.
- Reviewed source/test SHA-256: `3cca2f3756fb7470272438778856d7ac2dad3ca836513ac896610471c7cb90b8`, computed from `git diff --cached --binary HEAD -- web e2e`; review/audit ledgers are excluded. The index identity and base must be rechecked immediately before the authorized commit. Delivery is a normal push to `origin/main`, with no PR or deployment. Test-only ports 8789/5182 are stopped after delivery; main 8788/5180 and PostgreSQL are kept running.

## Follow-up — warm neutral actions, 2026-12-28

- Base: `e4ffa2069c48a5a59dbf9130e0cf3ee081ca89a2`. User requested cream/beige actions in dark mode and charcoal actions in light mode.
- Shared palette: light accent `#302d28` with ivory `#fffaf2` labels; dark accent `#e8ddc9` with charcoal `#28241f` labels. Soft fills follow each palette. Hover/held states derive from those foreground/background pairs. Increased-contrast light mode uses deeper charcoal. Primary keyboard rings sit 2px outside the fill so they remain distinguishable from it.
- Consumer review: traced utility and inline accent fills, shared Button/Create/Access actions, notification badges, checked controls, calendar today markers and selection/focus consumers. Corrected the checked Switch thumb and accent notification glyphs to use `--on-accent`, avoiding white-on-cream marks. Data-series blue tokens are explicit so their existing paired series retain their colour relationships. Existing semantic/custom mark colours keep their separate owners. No action, grant, callback or persisted preference changed.
- Rendered checks used the real sign-in action in fresh headless contexts for both themes, with normal/hover/held/keyboard-focus/disabled and increased-contrast states. Normal label contrast is 13.19:1 light / 11.46:1 dark; held-state minimums are 7.49:1 / 8.17:1. Both hover and held feedback change the fill. Disabled actions retain their normal fill at 0.5 opacity. Focus-visible rings are solid, 2px wide and 2px outside the fill. Light/dark screenshots were inspected. Evidence: `/private/tmp/tuff-neutral-accent-{check.log,results.json}` and `/private/tmp/tuff-neutral-{light,dark}.png`.
- Correctness/maintainability review found no blocker. Palette and state logic stay in the shared theme; foreground corrections stay with existing semantic controls. Final production build passed in 15.96s, web typecheck and scoped Biome passed, and whitespace checks passed. No new repository test was added for this reversible theme change; live rendered states were measured instead.
- Full Fallow refresh is unchanged at 4,431 advisory findings, 725 default error-severity findings and 434 duplication groups; every rule count matches the preceding inventory. No analyzer configuration or policy changed. Evidence: `/private/tmp/tuff-neutral-accent-fallow.json`.

## Follow-up — announcement action spacing, 2026-12-28

- Base: `6aa716488465e59ac0b25a214355464e1fb8446e`. The announcement action's wrapper now gives it 8px above/below instead of 4px. Tabs stretch with that row so the underline continues to meet the divider and the labels stay centred with the button.
- Rendered check on Announcements: button 32px, row 48px, gaps 8px/8px, centre difference 0px, underline/divider difference 0px. The ordinary Tasks tab row stays 40px with its underline on the divider. Only shared header classes changed; actions, permissions and navigation callbacks are unchanged.
- Correctness and maintainability review found no blocker. Biome and whitespace checks pass. Fallow full inventory is unchanged at 4,431 advisory findings and 725 default error-severity findings. No new test was added for this small spacing change; actual rendered geometry was checked. Evidence: `/private/tmp/tuff-announcement-spacing-fallow.json`.

## Follow-up — project-row toggling, 2026-12-28

- Base: `9e06f2bda18c4fb4d55a07cce0c23ace7d6af455`. Scope: Sidebar/Item, sideColumn navigation, fold state, the sidebar spec and focused project-column regressions.
- User correction: the project's row must toggle its inline tools in both the expanded and icon-only sidebar; the chevron must not be the only working target.
- Root cause: the navigation callback handled toggling only for projects without Home enabled and without an open object. Its navigation policy could override the visible row's collapse action.
- Correctness pass: Sidebar now handles its active inline row through the same `tuck` owner as the chevron and exposes `aria-expanded`. Name, glyph, row and keyboard presses share that state. Chevron controls are siblings of the row, so one press cannot bubble into a second toggle. Existing motion, reduced-motion rules, new-tab attributes, drag handling and tool callbacks remain connected.
- Variant proof: four mounted cases cover expanded/collapsed sidebar × Home enabled/disabled. Every case closes and reopens its tools while retaining its address, and exercises keyboard reopening. The expanded cases also exercise chevron dismissal. Three existing regressions cover folding, navigation/persistence, keyboard motion and the icon rail. Home itself and drawer/new-project navigation keep their existing navigation paths; separate-column placement still uses its existing FoldToggle.
- Maintainability pass: removed the parallel toggle branch from sideColumn and its now-unused `isFolded` accessor. Sidebar reads the fold state it already owns visually; no new state owner, library or backend path was added.
- Validation: seven focused browser checks passed in 14.9s, one worker, retries disabled; web typecheck passed; Biome checked all four changed source/test files; whitespace checks passed. A local test-server restart initially pointed its application connection at the normal database and was corrected to use the isolated test database before the successful run. No product authentication change was made.
- Fallow full rerun: 4,431 advisory findings versus 4,430 before this follow-up; default error-severity count stays 725, duplication stays 434, no new dead-code candidates. The one additional health signal is a static-estimated CRAP-score candidate. Existing repo debt remains advisory; no analyzer policy changed. Evidence: `/private/tmp/tuff-project-row-{tests.log,typecheck.log,fallow.json}`.
- Outcome: no blocking finding remains in this follow-up. Original broad reskin/native evidence below remains scoped to its recorded revision; this follow-up changes no native code.

## Context

- Repository: `https://github.com/declancowen/tuff.git`, branch `main`.
- Base HEAD: `ffae6fa84c1a54cafb82e74fcd73be677a67041f`.
- Target: all accumulated tracked and new UI, desktop, documentation and test changes against that base.
- Intent: match the supplied Gr8r Studio reference, improve layout across existing screens and states, preserve supported actions, and integrate the native window controls into the app shell.
- Review date: 2026-12-28. Risk: high because shared controls, navigation, persistent tabs, task presentation and a native bridge change together.
- Method: owner reviews of correctness/permissions/action wiring, followed by maintainability/ownership checks, integration regression tests and a final shared-layout challenger pass. This is a review of the changed surface and necessary consumers, not a fresh audit of all unchanged server/editor/platform internals.

## Scope and ownership

- Task list/board/timeline/calendar/public-board behavior: `tasks-ui.md`.
- Shell/sidebar/window tabs/Electron policy and runtime: `shell-navigation.md`.
- Pages, people/agents, settings, activity, files, announcements, chat, task detail and editor menus: `pages-panels.md`.
- Root integration: MyTasks/Stats layout, shared kit and theme/glyph/type consumers, translation additions and assets, toolbar slots, project integrations, regression harness changes, complete intended diff inventory and analyzer interpretation. Supporting schema, runner and backend source files are unchanged.

## Acceptance and resulting behavior

- My Tasks puts Stats above a separate bordered task table. Its Task label aligns with the status icon, and trailing facts share row/header column widths. Phone tabs stay reachable and the table fits its pane.
- Calendar owns one scale/navigation toolbar. View sits immediately before Tasks/Events, with the creation action on that row where space allows. Six full weeks fit short laptop panes; the undated tray and weekday/date baselines align. Narrow layouts retain the existing day-list behavior.
- Project tabs remain. New announcement shares their desktop row, eliminating the redundant row. Phone navigation and creation remain available through the existing compact header.
- Full page, Side peek and Centre peek remain device defaults in Preferences. Full page and default Centre have no presentation switches. Side can expand to Centre; only that expansion can collapse back to Side. The task draft and address survive this temporary expansion; paging/close clears it.
- Side close moves the mounted panel out before closing the route, leaving list geometry steady. Repeated close uses one animation; opening another task cancels the old exit. Reduced motion closes immediately. Focus returns to the originating row.
- Electron's native controls and app tabs share one 44px strip at wide and narrow sizes. The traffic lights occupy reserved space inside the app shell. Existing native commands route through the page's current actions.

## Correctness findings resolved

- Task History now leaves its cached tab when refreshed permissions remove activity access.
- Token-row actions remain reachable from the keyboard and reveal on focus.
- My Tasks' new creation action requires an actual workspace/project creation grant.
- Nested assignee and editor suggestion menus portal outside transformed/isolated ancestors, retaining real hit targets and callbacks.
- Added tab actions no longer clip task/date/window-tab menus at the lower viewport edge. Task/date menus consume Escape; dismissing a menu preserves task selection and dates.
- Native narrow layouts no longer create two header strips. Repeated native root launches no longer accumulate duplicate My Tasks tabs.
- Pane-based file columns, empty Activity filters, responsive task-table controls, row/status alignment and tool/header sizing were corrected during the rendered review.

These fixes were checked across their sibling paths and existing permission, route, optimistic update, draft, focus and API owners. They do not add unsupported action buttons or backend features. Detailed root causes and bounded proof are in the scoped ledgers.

## Maintainability and branch interaction

- Shared geometry stays in the kit/RecordTable/theme, while row actions and grants stay with owning screens. Calendar controls have one owner; the toolbar slot carries existing actions rather than copying state into Project.
- The temporary peek expansion has one task-local owner. Obsolete universal presentation overrides, old member fold/redirect state, redundant ViewPanel renderer arguments and unused timeline fields were removed.
- Side-close navigation follows the browser Animation completion and cancels on task/presentation change or unmount. It does not use a free-running navigation timeout. One narrow effect-dependency comment preserves the intentional lifecycle cancellation.
- Tabs/title and desktop policy remain separate owners. Bridge calls are restricted to the configured origin's main frame; foreign navigation does not acquire the bridge. Packaging cannot silently ship the local development URL.
- Existing large App/TaskDetail/task controllers remain complexity debt; unrelated decomposition was not mixed into the reskin. Analyzer counts and the production/full distinction are recorded in `.audits/fallow.md`. No analyzer policy was weakened.
- Licensed local font and icon assets include their notices. Translation catalogs retain the existing key/type pattern; linguistic quality across all locales was not independently audited.

## Verification

- Production web build passed after the final motion and menu changes, 17.20s. Existing large-chunk and third-party annotation warnings remain.
- Web typecheck passed. Biome checked all 321 changed source/test/script files with zero errors or warnings. `git diff --check` passed.
- Web unit tests: 246 passed. Desktop policy tests: 3 passed. Later edits are UI motion/menu lifecycle and regression harness changes; their mounted coverage is below.
- Broad stable-build browser batch: 87 passed, 1 intentional screenshot-only skip, 3 failures. The three failures were resolved: task-menu Escape handling; a read-only fixture missing paginated project URLs; and synthetic contenteditable clearing racing editor reconciliation. Original focus, geometry and permission assertions were preserved.
- Final production-build rerun: all 13 affected cases passed in 18.5s, retries disabled. Includes all nine peek cases, the three previously failing cases and calendar dismissal/drag/undo/tray behavior. Across the broad batch and rerun, 93 distinct checks passed and one screenshot-only case was skipped.
- Chat keyboard stability after real-key clearing: five consecutive repeats passed; no product keyboard logic was changed.
- Native macOS Electron: actual app checks passed for integrated wide/narrow strip, equal native/content bounds, traffic-light position/reserved area, native menu actions, tabs, sidebar, new task, minimize/restore, fullscreen/restore, theme colors and bridge close. Two consecutive relaunches retained the same tab count.
- Representative rendered desktop/tablet/phone, light/dark, populated/empty, menu, task and panel states were reviewed. These checks do not claim every route, locale, data volume or physical device.

Local logs: `/private/tmp/tuff-release-{build,typecheck,biome,rechecks}.log`, `/private/tmp/tuff-final-{e2e,unit,desktop-unit}.log`, and `/private/tmp/tuff-electron-audit/verification.json`. The temporary isolated test API and browser servers were stopped; the normal app remains at `http://localhost:5180` with its API on port 8788.

## Residual limits

- The unconfigured Fallow default severity gate reports existing debt on both base and current trees (730→725 error-severity findings). This review does not claim a clean repository-wide static inventory.
- Superseded on 2026-12-29: the later authentication changes add the native provider return handoff, including invited accounts and cancellation during preflight. See `.reviews/authentication-followup.md` for local server, browser and Electron IPC evidence. Live Google credentials, installed protocol association and signed packaging remain unverified.
- Windows runtime, physical OS drag/double-click/traffic-light pointer gestures, signed packaging, notarization and production deployment were not verified. Native window operations and drag/no-drag CSS regions were verified.
- Source commit/push is the authorized delivery. This change does not publish an installer, configure signing or deploy a service.

## Final disposition

The read-only challenger pass reviewed staged theme rules, shared lists/controls/select/popover/layout/RowPick, MyTasks, Stats and the App permission mapping. No concrete blocker remained. Its unused MyTasks `canActivity` prop advisory was compared with HEAD and is preexisting; the independent `myTab` permission parameter remains active.

Reviewed source/assets/tests/specs SHA-256: `b4a4de8b9f3bc2fbdc47590192792141a2f619a21b394a748b2aa2dab930ddc6`, computed from `git diff --cached --binary HEAD -- web desktop e2e docs`. The review/audit files are excluded to avoid a self-referential fingerprint. The only post-build asset edit trims trailing whitespace in the bundled font license; its text is unchanged.

No unresolved blocking finding remains from the scoped reviews, challenger pass or final regression rerun. The intended index contains 348 files. Staged whitespace checks pass, HEAD remains the stated base, and origin/main matches it before commit. Final full-index fingerprint and preflight evidence are retained outside the tree under `/private/tmp/tuff-review-staged-*`; both source identity and the full index must remain unchanged between capture and commit.
