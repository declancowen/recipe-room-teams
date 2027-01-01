# Review: smaller bar buttons, a Filter button, labels on a row, chat icon, the editor's plus

## Independent release review, 2027-01-01

Reviewed the combined diff from `033db528` through `de2c661f`, then
reviewed the corrections. No unresolved release regression found.
See `task-open-performance.md` for the task read and write checks.

**Medium, fixed.** The View dot missed timeline display changes and both
the dot and Reset missed calendar repeats. The controls, the dot and Reset
now use the same visible choices and the view's own defaults. Hidden
preferences survive a reset. Filter leaves drawing preferences alone.
The timeline and repeat regression failed before the fix and passed after.

**Low, fixed.** A menu helper left Filter over the next control. A context
menu test depended on a prior test creating a task. The width check measured
View against the sheet's outer edge. It now compares New task against the
content edge of the first row. The original failures reproduced on the base.

Typecheck, Biome (2,745 files), web tests (272) and the production build
passed. Chromium ran with at most two workers, one per account. Of 121
selected cases, 116 passed, four also failed on the base, and the optional
dark screenshot was skipped. The calendar's last three cases passed in
isolation after a 429. All 13 task opening cases and 12 chat opening cases
passed. The browser selection included 13 relevant stage9 cases.

| Remaining failure | Reproduced on the prior production build |
|---|---|
| subtasks-fold:40 | A subpixel difference during folding |
| ui-alignment:190 | A reading surface starts outside the asserted gutter |
| stage9, task screen width | The list and board now pass. Settings still measures 1,694 instead of 848 on both builds |
| task-reactions:27, additional check | The reaction face occupies its own row. A separate check of adding, persisting and removing reactions and votes passed |

Fallow 4.1.0 reported advisory findings in the full and production scans.
The changed-file audit exited zero with complexity warnings. It found no
new dead code or duplication. Those warnings remain in the existing UI
components and the functions that describe the visible display options.
No thresholds or suppressions changed. Safari and screen reader behavior
remain unverified.

## Project context

| Field | Value |
|-------|-------|
| **Base** | `033db528` |
| **Areas** | `web/src/ui/{Create,Palette,PhoneTabs,WindowTabs,Agents,Channels,PersonCard,glyphs}.tsx`, `web/src/ui/tasks/{view,rowRenderer}.tsx`, `web/src/ui/kit/labels.tsx`, `web/src/ui/project/{filesList,projectHead}.tsx`, `web/src/ui/app/{membersScreen,person}.tsx`, `web/src/ui/Editor.tsx` |
| **Standards** | `docs/architecture.md`, `docs/specs/tool-bar.md` |

## What was asked

1. The buttons on the right of Tasks, Chat, Calendar and the rest are too big: the same size as the view switcher on the left.
2. Labels on a task's row were cut off, or drawn as an empty pill.
3. A Filter button of its own.
4. One chat icon across the app, Lucide's `messages-circle`.
5. The plus beside an empty line hung over a side peek's border, and stood among the words of a centre peek.

## Decisions, and what was turned down

| Decision | Turned down | Why |
|---|---|---|
| One size, `CREATE_LOOK`, for every create button: 28 pixels, 32 on a phone | A size per screen | It is what the switcher and the controls beside it already are |
| Two menus from one body: Filter is which tasks, View is how they are drawn | A second component for filters | Neither menu can offer a control the other has lost |
| Filter stands after Sort. Short of room, the row's controls drop to their glyphs, then List, Board and Timeline do; measured after every draw and resize | A fixed breakpoint | The room depends on the tools column, the view and the language. At 1024 with the column open the row has 478 pixels, and the old one already ran off the edge there |
| A narrow bar keeps one button for both | Two icons on a phone | No room, and nothing is lost |
| Filter says how many questions are narrowing the list, and has its own Clear | Counting every label picked | The count answers "how much is hidden from me, and by what" |
| View is hidden on a calendar showing events alone | An empty menu | It has nothing to ask there |
| A row names one or two labels by an estimate of their width, the rest in the count and all of them in the tooltip | Measuring each row | A list has hundreds of rows, and the chips shorten to fit whatever the estimate says |
| The plus keeps inside the nearest frame: a dialog or a task's peek, then the page | A fixed offset per peek | It was held inside the page *behind* the peek, whose edge has nothing to do with the line |
| The speech bubble stays for comments | One icon for both | A comment on a task is not the chat |

## Invariants and their proof

| Invariant | Proof |
|---|---|
| A row never draws an empty or cut label | `web/test/row-labels.test.ts` |
| Filter and View are drawn whole, and their last control keeps its inset | `e2e/project-tools.spec.ts`, `e2e/view-order.spec.ts` |
| The bar's buttons share a height and a centre line | `e2e/ui-alignment.spec.ts` |
| The bar never pushes its button off the edge | `e2e/view-order.spec.ts`, "the bar's controls drop their words" |
| Clear puts back only the filters, Reset only how the list is drawn | `e2e/stage9.spec.ts` |
| The plus is between its peek's edge and the words, in side and centre peek, and after growing from one to the other | `e2e/editor-commands.spec.ts`, "the plus stands between a peek's edge and its words" |

## Checks

Web typecheck, Biome on the whole repository, 271 web unit tests, production web build. Chromium: the specs named above, plus the board by members, calendar, timeline, events, public board and create dialogs.

Failing the same way on the build before this change, and left alone: `ui-alignment:190`, `subtasks-fold:40`, `calendar:500` and `timeline:113`. Three `stage9` tests pressed a button behind an open menu, or a switch in a menu never opened; those are corrected.

Not exercised: a real Safari, and a screen reader.
