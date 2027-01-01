# The chat's line

TRA-97: "the main things Slack's composer does — not shortcuts, video or
audio."

## What it was

A single-line `<input>`: words, and a file through the clip. A team talking
about work writes code, lists and links into a message and calls each other
in, and none of that fitted on one line of plain text.

## What it is

A small TipTap document (`web/src/ui/ChatComposer.tsx`), the same schema the
task body uses, so what it sends is drawn by `Doc` like every other body.

- **Aa** shows a row of formatting over the line: bold, italic, underline,
  strike · link, numbered list, bulleted list · quote, code, code block. It
  stays shown until Aa is pressed again — somebody who formats once formats
  the next message too. On a phone the row scrolls sideways rather than
  wrapping to two.
- **Link** turns the row into a field for the address, over the selected
  words — never the browser's prompt. A bare `example.com` becomes
  `https://example.com`; only http(s) is accepted.
- **Emoji** opens every emoji Unicode has, found by a word, last used
  first — `docs/specs/emoji.md`. It was a grid of forty-eight, and somebody
  always wanted the forty-ninth. Picking one leaves the hand in the line;
  `:` and two letters of a name offers the ones that match where the caret
  is, as Slack's line does.
- **@** — typed, or the @ button — opens the room's members under the
  pointer, filtered as one types; ↑↓ choose, Enter or Tab take, Escape
  leaves. The pick is a `mention` node `{ id, label }`, and the server tells
  that person (`mentionedIds` reads the node — `docs/api.md`, Inbox).
- **@ names a task too**, by words of its title, spaces and all, or the
  start of its handle. The people come first and the tasks that match under
  them, in one list to the arrows, from the first letter after `@`; the pick
  is the `taskref` that `#` writes, with its card under the message. Only
  tasks everybody in the room can open. Digits alone are a time — "@5" — and
  offer nothing: a number is named with `#`. Spaces and dashes need not be
  typed: "@onepage" finds "One page" and "One-page", from four letters. A word
  that is nobody's name and no task here says so — *No matching tasks in
  projects you share* — and Enter still sends it as it is.
- **A link to another site brings its card**, as in a comment: the page's
  picture, name and a line about it, read by the server (`GET /api/preview`).
  It stands over the line with *Hide preview*, which leaves the link alone
  and *Show preview* in its place, and goes with the message;
  one sent before its card came is on the screen at once, and waits up to a
  second and a half for it. The first link only, not one in a quote or in
  code, and none for this app's own addresses. An edit keeps it, with a bin.
- **Previews** are put away and brought back under a message by whoever reads
  it, for themselves and on that device (`data/previews.ts`): *Hide preview*
  comes up with the pointer, *Show preview* stays. A task is its card or its
  name, never both: with the card shown, a sentence keeps the handle alone
  (*Can you finish WEB-27 today?*) and a message that is only a task is the
  card alone; hidden, the name is whole. Another site's address always stays,
  with its card under it or not. A task with no card to draw — deleted, or
  not this reader's — keeps its name.
- **A task's own link, pasted**, becomes that task's chip, asked of the same
  list: a task somebody in the room cannot open stays a link, and so does an
  address in another workspace.
- **No @ button with one other person or agent**. A direct
  conversation of two is already addressed to the other one: a person is
  told every message in it, and an agent takes every line said
  to it there as a mention, with or without its name. A button to call in the one person who is already being spoken
  to is a control that does nothing, so the line there has none — not in
  the room, its threads, or a message being edited. `@` typed by hand still
  opens the list and still names them: a person then finds it under
  Mentions as well as in the room, and an agent is told once either way —
  one note per person per message, the mention ranking above the message —
  so nothing it does is wrong, only unnecessary. In a group conversation
  of three or more the button stays: there everybody is told every
  message, but an agent hears only its name, and naming one person is how
  a question in a group is put to them.
- **The clip** is where it was, first on the bottom row, and only in a
  project's room — a file is a row in a project's Docs.

## A narrow line

The bottom row is as wide as whatever holds the line: a whole
screen, a phone, a conversation beside the work down to 320 pixels, and a
message edited there, in a column under an avatar. At 320 a conversation
with an agent at work had the choice of how it hears a message running
126 pixels past the box, the send arrow outside it; a channel lost six
pixels of the arrow with no agent at all; a phone lost forty.

When the row has no room for all of it, it gives things up in an order,
and only as far as it must:

1. **The choice beside send loses its words for a mark** — a bolt for
   Add to current work, a clock for Next run, a loop for Restart, a
   silenced bell for Not sent — with its words as the tooltip and the
   menu as it was. Every mark is the same size, so a
   change of choice still moves nothing.
2. **The tools pressed least fold behind More** (⋯), from the end: the doc,
   the task, @, then Aa — two at a time at least, since one behind More is
   More in its place. More lists them as rows with their own words; a row
   pressed does what the button did, with the hand back in the line. The
   clip, the emoji and the GIF never fold: they open pickers of their own,
   and a picker inside a menu is a menu nobody finds the way out of.
3. **What stands at the end gets a line of its own** under the tools —
   Cancel and Save in a message edited beside the work — and the tools
   unfold and fold again for the whole width.

Measured, not set at a width: the words are in thirteen languages and the
tools differ from room to room. It is worked out again from the start
whenever the row's width or what stands on it changes, in a layout effect,
so the row is never painted spilling first.

The line under the field, an agent's run, gives up the step it is on
rather than cut it to a letter: what does not fit beside *is working…*
wraps to a second line the slot's height hides, the dot with it, and the
step stays in the line's tooltip.

## Keys

- **Enter sends.** Shift+Enter is a new line — a new paragraph, or a new
  item in a list, and on an empty item out of the list — not a break inside
  one paragraph, so a list started on the second line holds only that line.
- In a **list or a code block** Enter is a new line of that, as in Slack,
  and ⌘Enter sends.
- **Escape** in an empty line gives the bare keys back to the screen
  (`keyboard.md`); with words in it, it keeps them.

## Quoting a message

**Quote** in a message's ⋯ — in a room and in a thread, and in
a phone's sheet — puts that message into the line as a quote, and the
hand after it, ready for the answer:

> **Lee Park** · View message
> the words Lee said

Who said it in bold, and *View message*, a link to the message's own
address — pressed, it
opens the room at the message, lit, its thread open when it is a reply.
A link to this product opens here rather than in a new tab.

Only the words travel. A file, a GIF, a link's card and a quote inside
the quoted message are left behind — a quote is what was said, not a
copy of the message — and a mention in it is written out as `@Lee`
rather than kept as a mention, so quoting somebody's message does not
call in everybody it named. Nothing new on the server: the quote is a
`blockquote` in the body, which every client already draws.

Quoting into a line that already has words puts the quote after them.

## What is not here

Workflow shortcuts, video clips and voice — the task said so, and each is a
product of its own.

## Failure

A message that did not reach the server comes off the screen and its
document goes back into the line whole, formatting and mentions included.
