# Shared editor command picker — 29 December 2026

## Final combined review and release acceptance

Target: current `main` working changes against
`a0b59f3a1946157817ddac2b4cdf4d05106adde6`. Risk: medium, shared editor
interaction and native shell presentation. Correctness, maintainability and
challenger passes found no remaining blocking finding. The independent reviewer
approved production diff SHA256
`c8773cfb77488726c31cd40426409f0546d7b9e7197197e2b3405af8bdfae03e`
(`git diff --binary a0b59f3a -- desktop web/src`); root reproduced it after
the final Escape fix. The reference/no-result Escape finding was resolved
before approval. No schema, auth, backend, dependency or storage change.

The editor remains the sole owner of block selection and insertion; Dialog
only observes popup ownership before Escape bubbles. Shared TipTap extensions,
Yjs binding, task identity and save paths are reused. No new persistence model,
helper export, controller or second editor path was introduced. The sibling
mention/reference portals were reviewed with the same modal acquisition mode.

Mac traffic lights move from `(12, 13)` to `(12, 15)` in the existing 44px
shell strip. A real Electron negative-control probe measured the web controls
at y=22: old native centre y=20 (offset -2), new centre y=22 (offset 0).
Root also inspected the native window visually. Windows behavior is unchanged.
Receipt: `/private/tmp/recipe-room-control-alignment.json`.

Validation: full workspace typecheck and build pass; the final web build and
workspace typecheck were repeated after the Escape change. Web unit tests:
255/255; desktop unit tests: 12/12; real native auth IPC smoke passes; production
desktop configuration passes; scoped Biome, native syntax and whitespace
checks pass. Eight final browser cases pass, including actual menu hit testing,
task full/side/centre variants, new-task dialog, document collaboration and
content persistence. The two independently reproduced baseline document
failures below remain disclosed; this is not a clean full-browser-suite claim.
The fast-arrow test uses separate browser key calls; it does not synthesize a
pending native selectionchange immediately before Enter.

Fallow 4.1.0: final full inventory 4,430 findings / 722 default errors;
production dead-code 1,012 / 788 default errors. Both exit 1 with existing debt.
The changed audit exits 0 / `warn`: no introduced dead code or duplication,
one introduced static-estimated health advisory in `onBlur`, nine worsened
health advisories in the existing editor owner. These focus/keyboard state
branches were reviewed and exercised above; broader editor decomposition is
deferred. No policy, suppression, threshold, baseline or config changed.
Raw evidence: `/private/tmp/recipe-room-editor-fallow-{full,production,changed}.json`.

Local Mac package: Recipe Room 0.1.1, arm64, production origin
`https://teams.reciperoom.io`, identifier `co.cowen.reciperoom`, callback scheme
`reciperoom-desktop`. DMG checksum verification passes; packaged main/preload
match reviewed source and runtime package metadata matches. This is an unsigned
local build, not an Apple-notarized distribution. The shell loads the deployed
web UI. Root owns the subsequent push and exact-SHA VPS release verification.

## Editor implementation evidence

Scope: `web/src/ui/Editor.tsx`, the Escape admission selector in
`web/src/ui/kit/dialog.tsx`, and focused browser coverage in
`e2e/editor-commands.spec.ts`. No schema, dependency, persistence format,
editor extension, server route or permission changes.

The plus is the existing insert-block affordance. It opens the same commands
as `/`, including headings, bullet/numbered lists, tables, callouts, code,
links and files where supported. It remains beside an empty editable line,
with an `Add a block (/)` tooltip. It is not removed as dead code.

## Causes and corrections

- The plus rendered at z60, but the command list and sibling mention/reference
  lists rendered at z40. New-task dialogs are z50. A baseline browser check
  showed the list visible in the DOM but occluded in `elementFromPoint`.
  Lists now share the existing editor z60 layer.
- Plus activation used only mousedown. One click activation path now handles
  pointer, Enter and Space, while preventing pointer focus loss and restoring
  the editor caret before opening. Keyboard focus in the plus retains it.
- Re-observing the same slash query reset its chosen row. Selection resets
  only for a new trigger/query. Keyboard navigation supports arrows, Home,
  End, PageUp and PageDown; its selected row stays in view. Pointer movement,
  rather than layout-driven mouseenter, updates hover selection. Wheel
  overscroll remains inside the picker.
- Escape dismisses a slash trigger without reopening it on the same query.
  Ordinary slashes and slashes inside code remain literal.
- The dialog capture guard recognized block/mention DOM lists but missed
  references and zero-result/loading pickers. The shared editor now marks
  logical popup ownership, which the dialog reads before dismissal. Escape
  clears a reference query even while it is loading without changing normal
  unmatched-hashtag Enter/Tab behavior. First Escape closes the picker;
  second Escape closes the dialog.

## Evidence

- Web typecheck, scoped Biome and `git diff --check` pass.
- Eight final browser cases pass with no retries: plus pointer/Enter/Space
  and actual modal hit testing; keyboard/wheel table insertion in full,
  side and centre tasks; collaborative document bullets/table insertion;
  literal ordinary/code slashes; no-result and reference Escape ownership.
  Task and document content survives reload. The tests preserve existing
  invitation/auth/API behavior and use only local fixtures.
- Expanded existing block/code regression run: 12 passed, 2 failed. Both
  failures reproduce unchanged with the HEAD editor served by a separate
  temporary Vite source override: outline expected to disappear at 1440 but
  remains, and delayed collaborative binding puts typed text outside the
  clicked fifth paragraph. These are not cleared or hidden as passing checks.
  No existing assertions were changed. The temporary baseline server was
  stopped; the user's normal API/Vite processes were left untouched.

Logs: `/private/tmp/recipe-room-editor-baseline.log` (occluded modal menu),
`recipe-room-editor-fixed.log`, `recipe-room-editor-final.log`,
`recipe-room-editor-final8.log`, and `recipe-room-editor-existing-baseline.log`.
Parent owns combined-tree Fallow/build/review and deployment acceptance.
