# Opening a task

A task opens beside the work, in the centre over it, or as the full page.
Preferences → Appearance → Open tasks in keeps the choice on this device.
Without a saved choice, a wide screen opens tasks in side peek. A phone
always uses the full page.

Settings is the only place to choose among these three defaults. A full
page has no presentation controls. A centre peek opened by default has no
presentation controls either.

A side peek has one expand control, which opens that same task in the
centre. Only a centre peek expanded from the side has a collapse control,
which returns it to its side peek. Expanding and collapsing keep the same
task mounted, including a comment being written, and keep its address.
Closing or navigating to another task ends that expansion; the next task
opens using the preference.

Side peek stays against the right edge and leaves the list available.
Centre peek uses a dialog and a scrim; pressing the scrim closes it. Both
offer the same status, fields, comments, history and time controls as the
full page, subject to the same permissions.

The close control closes the task and returns to the work; it does not
collapse an expanded side peek. Escape first belongs to an open
menu or an editable field, then closes the task when focus is outside the
field. Previous and next navigate the surrounding task list. On return,
focus goes back to the task's row.

A side peek slides out before it is removed, keeping its draft, address
and the list steady throughout the exit. Reduced motion closes it at once.
Opening another task or leaving the screen cancels any unfinished exit,
so the old close cannot navigate away from the new task.

## Over a conversation

A task opened from a channel or a direct conversation — its card, its name
in the words, a message's made task — opens over that conversation, in the
same three ways and by the same preference; a phone gets the page. From
anywhere else it opens in its project, as above.

- **Side** stands beside the conversation, which narrows to make room: its
  line, its send button and its head stay clear and usable, down to 320
  wide, past which the panel lies over it.
- **Centre** and **full** cover it, and what is under them is out of reach
  of the pointer and the keyboard. Full is the width of the sheet. Nobody is
  reading a conversation under one: what arrives there stays unread, with its
  count in the sidebar and its sound, until the task is beside it or gone.
- The head offers the other two views, whichever one it is in: the task's
  own place is not behind it, so there is no list to go back to for a
  different one. A change of view keeps what is being written, and is for
  that task alone; Settings keeps the default. A phone has neither.

The conversation stays mounted, with its place and its draft. The address
keeps the conversation's path and gains `?task=<id>`: opening is a step in
the history, so Back walks the tasks gone through and Close, Escape and the
scrim are the conversation in one press however many there were. It survives
a reload, does not travel to another screen, and *Copy link* still copies
the task's own address. A sub-task, a copy, and a task it is blocked by or
blocks open over the same conversation. The task has the keyboard, on a
reload too, and gives it back to the card that was pressed.

A change made there is on the cards at once, and a delete is offered back in
the shell's toast. A task of a project the reader no longer has opens
nothing. `e2e/chat-task-open.spec.ts`.

## Checks

`e2e/task-peek.spec.ts` checks the three defaults, the side peek's expand
and collapse controls, draft preservation, preferences, address navigation,
focus, Escape and phone behaviour. It
also checks that a mounted History tab leaves immediately when refreshed
permissions remove access, and that side-peek exit motion preserves the
list, cancels safely on navigation and respects reduced motion.
