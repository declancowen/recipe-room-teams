# Review: shell, navigation, and Electron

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
