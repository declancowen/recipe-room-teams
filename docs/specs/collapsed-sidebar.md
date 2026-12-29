# The sidebar, narrowed to its glyphs

Dragged past the point where a name fits, the column becomes a strip of
glyphs. Dragged back, it is what it was.

## Why there is nothing in between

The handle already moved the column between 200 and 380, and below 200 it
simply resisted. That resistance was right: at 150 a project called
"Acme rebrand" is "Acm…", which is the fault the phone work spent a day
removing from the task list. A column of three-letter names is a column
nobody can use and a product that let you make one anyway.

So the range below 200 is not a narrower sidebar, it is a different one —
and the drag crosses it rather than stopping inside it. **Under 150 the
column snaps to 52; over 100 from there it snaps back.** The two numbers
differ on purpose: one threshold would make a column that is sitting exactly
on it flicker between the two states while the hand is still.

Fifty-two is a 32px tile with ten either side. The switch in the window's
strip of tabs (`window-tabs.md`) does the same without a drag.

**The glyphs grow when the names go**, a step: a mark is eighteen beside a
name and twenty without one, in the middle of its tile.

**And a room says it is one.** A channel is its `#` and a person their face,
so neither is taken for a project. What is unread hangs on the tile's own
corner, clear of the glyph: on the glyph it covered the `#`.

## It remembers the width it had

Expanding returns the column to 248 or 320 or wherever it was, not to a
default. The width was somebody's answer to how much room they wanted;
collapsing is a different question and should not throw the first answer
away.

Kept beside the width itself, on this machine. An order is a decision about
work and lives on the server — `docs/specs/sidebar-order.md` — but how wide
a column is on a 13-inch laptop is a fact about that screen, which is the
same argument the width already made.

## What the glyphs are

Everything, in the order it was already in: My tasks, Members, the projects,
the rooms. A project keeps its own mark and a person their face, so the
column is still recognisable rather than six copies of one shape.

**Not a shorter list.** Collapsing to the four headings and hiding the
projects would make the thing people actually navigate with two presses
further away than it was, in the name of tidiness.

The name arrives on hover, in the title a row already carries. Not a
designed tooltip: the browser's is late by design — about a second — which
is right for something that confirms a guess rather than something you are
meant to read.

**A room loses its second line.** In the wide column a chat room draws the
project under its name; there is no room for it.

**The way to make a project is not in it.** A bare plus in a column of
glyphs is a button with nothing saying what it would make, and the heading
it hangs off is gone. `c` makes a project from anywhere and so does the
bar — this is the one place that was a third way in.

## The highlight is the tile

Thirty-two square, and not the width of the column, which is what the wide
sidebar's highlight does. In a column of names the lit ground is the row and
the row is the column; here the row is the tile, and a highlight running the
full 52 would be a band with a picture floating in it. It copies the row's
own box, so the shut row says its size rather than shrinking to its glyph.

## The workspace heads the column

Its mark and name stand over the places, in the line of the glyphs under
them; shut, the mark alone on a tile of its own, 22 in 32. The same menu
opens from both.

## What does not change

The order, the drag that sets it, which row is lit, where the scroll is. The
collapsed column is the same column with its labels taken off, not a second
navigation.

Below 1024 none of this applies: the sidebar is a drawer there, and a drawer
that can also be narrowed is two gestures arguing — `docs/specs/narrow.md`.

## The project row opens and closes its tools

When the open project's tools are under its row, pressing its name, mark or
row toggles that list, just as its chevron does. This works with the sidebar
expanded or narrowed to glyphs, including projects with Home enabled. The
current tool or object stays open and its address does not change. The row
announces its expanded state and supports the same press from the keyboard.

Another project still opens normally. On Home itself the tools remain put
away; a tool opens them again. Narrow-screen drawer navigation keeps its
existing page-opening behaviour.

## A line between the groups

Shut, a group's heading — its name and its plus — is a short hairline
instead. The name has gone with the column's words, and the plus left on
its own between the projects and the rooms read as a thing to press rather
than as where one list ends. Making a project or a conversation is from the
column opened, or from the bar's own make button.

## Shutting moves

It shut in one frame. The width eased only while no hand was on the
handle — so a resize does not lag the pointer — and the drag across the
threshold is always held, so the one change that is a state rather than a
size jumped from 150 to 56.

Now the travel is on for the length of a change of state and off
otherwise: 200 ms on the strong ease-out, for the column, the tabs, which
begin where the work does, and the project's
column when it folds into this one — two
columns moving at once read as one movement. An arrow key on the handle, or
Enter on it, changes the column without travel; reduced motion gets none.

**The rows travel with the edge.** They used to change shape in one frame,
names to glyphs, and wherever that frame was put it was seen: under a column
still moving, or — held back until it had stopped — with the names hanging
in a 52px column and then everything jumping to its tile. So nothing changes
shape. One number, `--shut`, goes from 0 to 1, and whatever differs between
the two states is worked out from it:

- the column's width, and where the tabs above it begin, so a hand still
  dragging when the column opens moves where it is going and does not start
  it again — it stood at 52 until the hand was still, and then jumped;
- a row is as wide as the column all the way down to its tile, and its glyph
  stays where it is and grows its step;
- a name keeps the width it was laid out at and is cut by its row, and has
  faded by four fifths of the way — before the column is too narrow to read;
- a heading closes to its line, and a project's tools slide in under its tile.

Pressed again halfway, all of it turns round from where it is. What is only
in the open column is out of reach from the press, not from the end of the
travel, and is taken away once it cannot be seen.
