# Known design differences from the web

The app has Recipe Room's own looks (the web's generated colours, radii, icons
and art, Geist in its real weights, the English word registry) in a phone's own
structure: Apple's bars, sheets, menus and swipes. App-only copy
is in `NativeWords`. The differences below are deliberate or not yet checked.

- Gallery uses macOS controls and labelled design stand-ins for navigation,
  status bars, tabs and sidebar. The app uses SwiftUI's native navigation,
  adaptable tabs, menus, sheets, materials and Quick Look. Safe areas, native
  tab/sidebar geometry, keyboard avoidance and touch cannot be established by
  these PNGs.
- Recorded reading renders replace the primary presentation data, while Gallery
  still supplies prototype action chrome. Their composer can look enabled;
  they do not prove the app's read-only/capability gates or native interactions.
- All 68 native screen destinations have a typed design entry. Later-phase
  screens are structural prototypes, often using shared row/form components;
  they do not reproduce every web panel, command or field. The app keeps those
  destinations on the web until their implementation phase.
- Some prototype destinations still share an adjacent screen's scaffold: GIFs
  use emoji choices rather than animated results; in-room Find uses the room
  reader scaffold; quiet hours and device preferences use generic notification
  choices; Gallery diagnostics uses the About scaffold. The app's diagnostics
  action has a separate real request/decode list. Bulk selection and advanced
  creation/settings forms are structural placeholders, not finished web parity.
- Content, tabs, menus and swipe actions draw the web's own icons, generated
  with the empty-state art by `scripts/drawings.mjs`. Native bars receive those
  drawings as template images and supply their own selection and tint. The
  selected tab keeps the same outline rather than switching icon libraries.
- A screen makes one thing, and its plus stands in the navigation bar. The phone
  web app has a round plus beside its floating bar. iOS 27's prominent tab only
  restyles one of the existing tabs, an iPhone bar holds five and all five are
  places, so the plus is where iOS puts one.
- Every window on a phone is a sheet from the foot of the screen, as tall as what
  it holds and as wide as the screen. iOS 27 keeps any sheet that is not full
  height 8 points in from the edges and offers nothing to change it, so ours is a
  full-height one that draws only at its foot (`EdgeSheet`, `roomClearSheet`). A
  picker opened from a form is a cover, since the system shrinks a sheet under
  another. A wide window centres the same form. The web keeps cards in the middle
  on a desktop.
- A page's name stands in the row of its actions, with one short line under it,
  and never takes a row of its own. A phone's tabs use the system's name; every
  other page draws it (`PageTitle`): the system would show a long one whole and
  fold the actions behind three dots, and on an iPad it puts the name in the
  middle, or in a second row under the tabs. Ours ends in an ellipsis and the
  actions stay. An iPad's projects and rooms are in its sidebar and not also
  among the tabs, which have only the middle of that row.
- Reading columns use the web measure. The task inspector is 460 points; compact
  mode starts below 640 points and a side task appears at 1000 points. These are
  width decisions. Native tablet centre/full preferences are deferred; portrait
  and narrow windows currently push the task. The gallery sidebar is a simple
  reference shell and does not model every live selection or folder state.
- What is drawn stays modest, at 34 points for a control; what a finger can
  press is at least 44. View, Group and Sort share one menu on a phone, Filter
  stands to its right, and a wider window separates them. Saved view
  preferences, drag ordering and column visibility are deferred.
- A group's name scrolls away with its tasks, as on the web. It is not held
  under the bar, where it cut across them; each task keeps its own status mark.
- A task's row shows only the facts it has: handle, due day, priority, sub-tasks
  and labels, with faces at its end. A label is never cut: one that does not fit
  takes a line of its own. On a phone its name takes two lines at most, as on the
  web, or as many as it needs at the accessibility text sizes. Blank names and duplicate IDs are omitted. Ink and
  wash follow the web's tints, 16% on light and 20% on dark.
- On a task, known facts stand first as chips. Facts that are not set are words
  without a box, and only where pressing them does something, so the reading
  build leaves them out. Finish and comment stand at the foot of a phone. Linked
  task miniatures and every history treatment have not been reproduced;
  blockers, subscription, reminder, reactions, time and comments are read, and
  their controls open the web.
- Rich text is a native reader with supported headings, paragraphs, bullets,
  quotes, code, links and references. Unsupported nodes are labelled, retained
  unchanged and offered on the web. Tables, embedded media and editor-specific
  layout remain web-only. There is no native rich-text save path.
- Chat is a reader: no send, edit, reactions, uploads, typing or scheduling. The
  composer says so and the whole of it opens the web. Days are separated, one
  person's messages within five minutes are joined, and "New" marks the first
  unread one. People, search, shared files and notifications stand behind the
  room's name; until the app reads a room's members, that opens the web. A
  tablet's thread beside its room still needs native work.
- A project in the list shows no progress, and a room no last message: neither
  answer carries them. `DESIGN-HANDOFF.md` lists what each would need.
- Chat keeps at most 600 loaded messages or 8 MB in one reading window and asks
  for the web at that limit. A fresh, disjoint latest page resets the window
  rather than concealing a gap. Deleted-message reads retain a tombstone;
  leaf-message removal parity needs the simulator/server reading walk.
- Inbox reads notifications and marks an opened notification read. Its grouped
  reasons, open-question presentation, mark-unread control and web badges need
  further parity work. Search reads tasks, files, announcements and messages;
  the web's advanced search filters are deferred.
- Project home, calendar/month/week, timeline, reports, agents, person cards,
  advanced settings, bulk actions and creation windows are sample designs.
  Calendar/gallery events and report numbers are explicitly sample data.
  Creation sheets are designed with Cancel/Create, but the shipping reading
  pass opens creation on the web.
- Web handoffs use the browser's own session. The native bearer session is not
  bridged into browser cookies, so a handoff can require a separate web sign-in.
- About shows the app/build when bundled, server commit/API version, source,
  diagnostics and cache clearing. A release compatibility date is not yet
  available because the release/tag lane is deferred.
- State variants are shown at phone width in both themes; ready designs are at
  all five widths. Long-content full images prove wrapping/scroll content for
  readers and lists. Some later-phase pickers/forms have fixed sample choices,
  so their long state does not stress every eventual field; some generic long
  states append shared stress-test rows unrelated to that eventual screen.
- Contact sheets for all screen IDs were inspected during the design iterations;
  selected individual readers, long images and the corrected calendar received
  original-size checks. Not every final PNG or full-height image was individually
  inspected at original size. The next design review must complete that parity
  work; the image count alone is not a visual acceptance result.
- Largest Dynamic Type, VoiceOver, accessibility audit, native keyboard, actual
  Keychain persistence, resizing, background return and Quick Look remain
  unverified until the T3 device service sees the installed iOS simulators.
