# The window's tabs

A wide window (1024 and up) begins with one strip: back, forward and the
sidebar's switch over the column; then the tabs and a plus for another; then,
at the far end, the arrows between tabs, search, a new task, notifications,
Settings and your face. In the desktop app the strip is the title bar and
shares its 44px row with the native window controls, including in a narrower
window. A narrower ordinary browser window has no strip.

## What a tab is

An address and the window's title when it was last read (`data/tabs.ts`,
`window-title.md`). One page is drawn at a time, so a tab comes back at its
address and not at its scroll.

- **Opened** from a right press on anything that goes somewhere ("Open in new
  tab"), or a middle one, beside the tab in front and behind it. The plus
  opens My Tasks and brings it forward.
- **Gone between** by a press on it, or by ‹ ›, which go round the ends. The
  arrows are there only while there is more than one tab. They stand at the
  right of the strip, so the empty middle gives them room and nothing moves.
- **Closed** by its × or a middle press; the one after it comes forward. The
  last tab stays.

They can be carried to another place in the row, share it down to 72 wide and
scroll after that, with the one in front brought whole into view.

## Back, and kept

The history is the window's own. Each step is stamped with the tab it was
made in, so Back returns to the tab as well as to the place.

This window's tabs across a reload (`sessionStorage`), and the last window's
for the next one (`localStorage`), by person. The address asked for wins: it
is in front, in the tab it was in or one of its own. The desktop's default
`/` launch is matched to the workspace's My Tasks address before this choice,
so launching again reuses that tab.

## How it moves

A new tab opens its width and a closed one's room shuts, 160 ms, under a
pointer. By a key, and when the window arrives, they are simply there.
