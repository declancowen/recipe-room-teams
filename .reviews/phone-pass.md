# Phone pass: floating bar, sheets, one action

For a reviewer who has only this repository. Branch `t3/floating-phone-nav`.
Rules: `docs/specs/narrow.md`, "On a phone". The product change is web only, with
no server change, database migration or new dependency. Screens at 640 px
or wider retain their previous layout.

## Independent release review

Reviewed the complete phone branch from `7d9ab9cc`, including its tests,
the narrow layout spec, the dialog and toolbar owners, task coverage and
the publication guard. The public image audit is in
[the web pipeline packet](council/web-pipeline.md).

- **High.** Changing the portal destination remounted the form and lost
  an unfinished draft on rotation. The shell owns the action slot. Its
  portal target moves with the trigger and keeps the same form mounted
  across the phone breakpoint. Tablet Tasks still hides the trigger.
- **Medium.** A channel action could escape a covered room's inert parent.
  The shell now keeps that action in the covered room until the task closes.
- **Medium.** A sheet could miss Safari's panned viewport. Its bounds now
  include the visual viewport offset. The close and footer controls also
  have a 44 px press area on phones.
- **Low.** Constrained translated tab labels to their buttons and scoped
  the two new empty-state alignments to phone widths.
- Updated the two stage 9 checks for centre alignment and inline time and
  history. The previously reproduced 2,000 px gutter discrepancy and
  worker-dependent handoff are outside this change.

The second pass found no open release defect. Web types, Biome across
web and E2E, 272 unit tests and the production web build passed. All 25
selected Chromium tests passed without retries, including rotation,
a simulated panned keyboard viewport, covered chat, desktop geometry
and both corrected stage 9 tests. A physical iPhone was not tested.

Workflow checks passed with actionlint, ShellCheck, 25 shell blocks,
eight package visibility fixtures, 14 deployment tests, an independent
inventory test and 12 installer tests. No migration or Compose changes.

Both Fallow 4.1 changed-file audits warned about the shared dialog's
branching and eight scoped selectors. The selectors depend on the active
tab, the action slot or the sheet, and the branches preserve three window
layouts. No new dead code or duplication was attributed to this change.
The unconfigured repository-wide dead-code scans exited 1, with 863
findings overall and 1,013 in production mode. Duplication reported 430
groups in each mode. Health flagged 1,861 and 1,797 functions respectively.
The full inventories are advisory and remain separate from release checks.

## What was asked for

1. A floating, rounded bar along the bottom of a phone.
2. The open tab shown by a filled icon, with nothing drawn round it.
3. Every window on a phone slides up from the bottom. Wider screens keep theirs in the middle.
4. Phone screens better used overall, in the theme as it is.

## What changed

| Part | Where |
|---|---|
| Bar, filled icons, fade behind it | `web/src/ui/PhoneTabs.tsx`, `web/src/theme.css` (`--foot`, `[data-phone-foot]`, `[data-phone-tabs]`) |
| A screen's one action as a disc beside the bar | `setMakeSpot` and `Made` in `web/src/ui/kit/lists.tsx`; `[data-phone-make]` in the theme |
| Windows as sheets | `web/src/ui/kit/dialog.tsx`, `[data-staged-room]` in the theme |
| Chat in a project: controls on the tab menu's row, name and faces under it | `web/src/ui/Chat.tsx` |
| A task's name on two lines; empty facts as outlines | `web/src/ui/tasks/rowRenderer.tsx`, `web/src/ui/taskDetail/aside.tsx`, `web/src/ui/TaskDetail.tsx` |
| New task on a phone's Tasks; notifications full width; shorter project cards | `web/src/ui/Tasks.tsx`, `web/src/ui/app/notes.tsx`, `web/src/ui/Projects.tsx` |

## Worth a hard look

- **The disc is the head's own button, moved by a portal.** Its focus order is after the tabs, its name for a screen reader is unchanged, and where there are no tabs it stays in the head.
- **`--foot` grew from 61 to 76 px.** Every list's end, the composer and the undo toast stand on it.
- **The keyboard.** The bar and the disc go while it is up. A sheet keeps its head still and gives up room from its foot.
- **Reduced transparency and more contrast** make the bar solid.

## Initial checks before independent review

Phone tests in Chromium at 390 × 844, against a local server. Four of them
fail the same way, with the same numbers, on the build before this work, and
are left for a change of their own:

- `stage9.spec.ts`, "a room keeps its gear in its head": measures the tops of two buttons of different heights.
- `stage9.spec.ts`, "the hours and the history open as sheets": the hours are on the task's page now.
- `ui-alignment.spec.ts:190`, "start on their pane gutter": at 2,000 px wide, not a phone.
- `run-window.spec.ts:312`: the local server has no worker to hand the run over.

Two tests changed with the work: the bar's place and the two-line title. One
was brought up to date with the due-date menu it presses, which changed earlier.

Not checked: a real iPhone. The blur, the home indicator's gap and the
keyboard are worth a look on one before or right after release.
