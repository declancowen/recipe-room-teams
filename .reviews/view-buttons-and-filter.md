# Review: smaller bar buttons, a Filter button, labels on a row, chat icon, the editor's plus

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
