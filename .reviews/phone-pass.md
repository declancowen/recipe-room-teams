# Phone pass: floating bar, sheets, one action

For a reviewer who has only this repository. Branch `t3/floating-phone-nav`.
Rules: `docs/specs/narrow.md`, "On a phone". Web only: no server change, no
database migration, no new dependency. Nothing at 640 px or wider changes.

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

## Checks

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
