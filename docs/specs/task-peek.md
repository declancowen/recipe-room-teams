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

`e2e/task-peek.spec.ts` checks the three defaults, the side peek's expand
and collapse controls, draft preservation, preferences, address navigation,
focus, Escape and phone behaviour. It
also checks that a mounted History tab leaves immediately when refreshed
permissions remove access, and that side-peek exit motion preserves the
list, cancels safely on navigation and respects reduced motion.
