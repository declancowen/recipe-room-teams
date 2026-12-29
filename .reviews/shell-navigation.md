# Review: shell, navigation, and Electron

## Follow-up — the sidebar's travel between open and shut, 2026-12-29

- Base: `b15180a1`. Scope: Sidebar/Item, the workspace switcher heading it, the project tools drawn under its row, `useColumn`'s open width, the tab strip's width over the column (`WindowTabs`, and the one prop `App` gives it), and the sidebar rules in `theme.css`. No page, header, scrollbar or capped-width rule outside `[data-side-column]` changed.
- User report: the sidebar closes, its words are still there, and then it jumps to the collapsed sizes.
- **SIDE-R1 — resolved.** Root cause: `sideColumn` passed `shut={column.shut && !column.moving}` and `theme.css` held the rows at `min-width: 200px` while moving, so the rail layout could only arrive after the 240 ms settle, in one frame; `column-swap` also restarted the list's opacity, so names vanished at the press and faded back *in* under a closing edge. Measured on the old build: names at full opacity on a 52px column, then rows 180→32 wide, tool glyphs 49→26 across and the last row 22px down, in one frame.
- **SIDE-R2 — resolved, found by the regression.** The global reduced-motion rule gives every element a 1 ms `all` transition, which left values worked out from the travel a frame behind the column. Inside the column only the column takes that millisecond now.
- **SIDE-R3 — resolved, also on the base.** Dragged open by a hand that kept moving, every pointer move gave the `width` transition a new target and restarted it, so the column stood at 52px with its names out and then jumped to the hand (52→290 in one frame); the tab strip did the same. The width is no longer a transition of its own.
- Fix: one registered number, `--shut`, is the only thing in transition. The column's width and the start of the tabs above it (`SIDE_WIDTH` in `kit/layout.tsx`), row width, glyph step, name fade and cut, heading height, tool indent and the shut count are all worked out from it. `useColumn` stays the only state owner; no timer, listener or motion controller was added, and the `column-swap` keyframes and the 200px hold are deleted.
- Resting states are unchanged: open and shut sidebars at 1440 light and 1024 dark are pixel-identical to the base. Reopened, every element's box is where it was before the cycle; nine pixels of anti-aliasing differ from the base by at most 3/255.
- Reach: headings, the plus buttons and the row chevron are `inert` from the press and not drawn once shut. Every shut control is a titled 32px tile inside the rail. There is one `tools-fold` press in the document at any time.
- Regression: `e2e/sidebar-motion.spec.ts`, six cases. It takes the real transitions to fixed moments in the task of the press, so it does not depend on frames drawn. All six are red on the base (a 148px jump after the last moment, at 1440 and 1024; the drag's travel back at 0 on each move) and green on the fix. `project-column.spec.ts` now asks for `--shut` in transition where it asked for `width`.
- Verification, on the committed source: `sidebar-motion`, `project-column` and the thirteen neighbouring suites (project tools and home, window tabs, alignment, task peek, chat and unread, `stage3`), 92 of 93; the 62 further `stage9` tests that touch the sidebar, 54 passed, 1 skipped, 7 failed. Every one of the eight failures (`unread-only:27`; `stage9` 180, 239, 1448, 3353, 4375, 7050, 13133) fails on the base as well, the seven in `stage9` with the same errors; so does `stage9:33`. `stage3` 30 and 1091 come and go on both builds. Typecheck passes; Biome's one complaint is in the runner, untouched here.
- Fallow 4.1.0 against the base, advisory: `warn`, no dead code or duplication introduced. Its complexity and selector notes on the new rules and the column's frame loop are accepted.
- Not fixed, also on the base: in the narrow drawer, the workspace switcher's hover ground is painted over its mark and name.
- Known limits: the open list's scrollbar track is taken as the theme's own 12px. Firefox draws another width, so there a lit row's right edge can differ by up to 12px on the first and last frame. The foot card and an empty group's sentence close their height with `calc-size`, which only Chromium has; elsewhere they fade and then go. Checked in Chromium only.

## Project context

- Repository: tuff, branch `main`, base HEAD `ffae6fa84c1a54cafb82e74fcd73be677a67041f`.
- Target: accumulated working changes against HEAD, including the untracked desktop shell.
- Stack: React/TypeScript with a separate Electron package.

## Scope

- `web/src/data/{tabs,title,theme}.ts`, `ui/{WindowTabs,TopBar,Sidebar}.tsx`.
- App shell integration and changed app-state/fold/navigation paths: `App.tsx`, `app/{useAppState,useAppPlace,shellParts,shell,sideColumn}`, `project/{fold,foldToggle,toolsNav,projectHead}`.
- Deleted `app/members.tsx` consumers and old fold-state references.
- `desktop/`: startup, preload, origin/navigation/permission policy, native menu, state persistence, offline view, packaging/config checks, assets workflow.
- Relevant routing/storage consumers and window-tabs/project-column tests. Root owns the remaining shared kit/theme/task/page review.

## Hotspots

- Native controls and tabs must occupy one 44px row.
- Saved tab identity must survive native relaunch and workspace URL normalization.
- IPC stays restricted to the configured origin's main frame; external navigation must not inherit the bridge.

## Review status

- Reviewed 2026-12-28; one accumulated correctness pass and one separate maintainability pass.
- Open blocking findings in this scope: 0. Resolved findings: 3. Explicit limitations: below.
- Risk: High, because the new shell adds a persistent native bridge and navigation state.
- Outcome: scoped review complete with stated runtime/platform limits; final combined-tree checks remain root-owned.

## Turn 1 — 2026-12-28

### Correctness findings and resolution

- **SHELL-R1, resolved:** the new Open in new tab context menu used raw pointer Y and could place its only action below the viewport. WindowTabs now measures the menu and clamps it above the lower edge. Real Electron probe opened it at viewport bottom: menu bottom 732 in a 740px viewport, retaining 8px.
- **SHELL-R2, resolved:** every native relaunch from configured `/` added a duplicate My Tasks tab before the shell normalized the workspace URL. Tab matching now canonicalizes this implicit root through the existing route parser/formatter. Two consecutive real Electron launches retained 16 tabs instead of growing. A new Playwright regression preserves localStorage while removing the window's sessionStorage/history stamp and repeats the launch twice.
- **SHELL-R3, resolved:** a narrow native window rendered an extra 40px tab strip above a separate TopBar. The desktop bridge now selects TopBar's single 44px strip at all widths. At both 1100px and 900px, exactly one strip starts at y=0 and is 44px high.

### Correctness and security pass

- Main/preload/policy reviewed together: context isolation, sandbox, no Node integration, configured-origin and main-frame bridge gating, sender validation, restricted permissions, foreign-frame blocking, external URL schemes, sign-in redirects, window-open behavior, visible bounds and saved colors.
- Same-origin tab changes preserve the existing router; another workspace still requires the existing session/page transition. Tab title updates share the existing title owner. Removed member fold/redirect state has no remaining consumers.
- Windows source wiring checked: `data-mac-app` is a legacy name set for any desktop bridge, so drag/no-drag styling also applies to Windows. Its hidden title bar uses the native 44px overlay and reserves the right-side controls using overlay environment variables. Windows was not launched on this Mac.

### Maintainability pass

- Tab state remains in `data/tabs.ts`, title authority in `data/title.ts`, DOM controls in WindowTabs, and native policy in the desktop process. The narrow native bar fix removes a duplicate rendering branch.
- No new generic wrapper, dependency, global state mechanism, or unsupported UI control was added for these fixes.
- Fallow's manual icon-generator finding is addressed by a discoverable desktop `npm run icons` entry and matching README command. Generated ICNS/ICO assets remain application assets.
- Existing large App/Sidebar controllers were reviewed in the changed paths; broader decomposition is outside this reskin and was not introduced as cleanup.

### Validation

- `npm test --prefix desktop`: 3/3 passed.
- `node --check desktop/src/{main.js,preload.cjs}`: passed.
- Web typecheck and scoped Biome checks: passed.
- New default-launch Playwright regression: 1/1 passed, 5.3 seconds including startup.
- Real Electron 45.8.2 on macOS: native/content bounds identical, overlay 44px, traffic-light position `(12,13)`, reserved left area 88px, one app bar, drag/no-drag styles, menu New/Close Tab, Toggle Sidebar, New Task, narrow window, minimize/restore, fullscreen/restore, theme changes, and bridge close all passed.
- Runtime evidence: `/private/tmp/tuff-electron-audit/verification.json` and light/dark/narrow screenshots. Two relaunch reports retain the same count.
- Prior rendered audit also confirmed aligned project group/status columns, tool names, collapsed rail center line, board edge scrolling and mobile create control.

### Analyzer evidence

Reused root's same-session advisory Fallow full, production, duplicates and health reports under `/private/tmp/tuff-fallow-*.json`, plus base comparison. This repository has no configured Fallow gate/CI threshold. Advisory inventories are not a clean gate. Root owns the final affected-file rerun after the icon script entry and latest tab fixes; no analyzer policy/suppression changed here.

### Explicit limits

- Native OAuth/SSO does not return a session from the system browser to Electron. This is already explicit in desktop README; password sign-in is the verified local flow. No backend handoff or provider bypass was invented.
- Physical OS drag/double-click/traffic-light pointer gestures were not conclusively verified under the automation Window sharing overlay. Native minimize/fullscreen/close behavior and CSS event regions were verified. No speculative DOM double-click handler or dead control was added.
- Windows runtime, signed packaging, notarization and production deployment were not exercised. Packaging intentionally requires a real HTTPS URL; app identifier/signing remain documented release setup.
