# Known design differences from the web

This is a first native design pass, followed by Phase 1 and Phase 2 reading.
The rendering source uses the web's generated colour, type, spacing and radius
values, the shipped Geist font and English word registry. App-only explanatory
copy is centralised in `NativeWords`. These differences remain deliberate or
unverified and must stay visible during the later redesign.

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
- The web's exact Lucide paths are represented by SF Symbols. Chat uses two
  bubbles; single-comment concepts keep one. The arrival brandmark is the
  repository's own mark, not an SF substitute.
- Reading columns use the web measure. The task inspector is 460 points; compact
  mode starts below 640 points and a side task appears at 1000 points. These are
  width decisions. Native tablet centre/full preferences are deferred; portrait
  and narrow windows currently push the task. The gallery sidebar is a simple
  reference shell and does not model every live selection or folder state.
- Native bars and controls have at least 44-point touch targets. The web's
  visible 28/32-pixel toolbar height is not copied to the native touch target.
  View/Create share that native height. Compact task controls share one menu;
  wider layouts separate View, Group, Sort and Filter. Saved view preferences,
  drag ordering and column visibility are deferred.
- Task rows show up to two whole label names, then a remaining count; if no
  name fits, only the count is shown. Blank names and duplicate IDs are omitted.
  Label ink follows the selected web tint or its ID hash. The pill wash is a
  native opacity treatment, rather than the web's CSS colour-mix operation.
- Task metadata uses readable chips and rows. The detailed web fact grid,
  assignee faces, linked-task miniatures and every history treatment have not
  yet been reproduced. Blockers, subscription, reminder, reactions, time and
  inline comments are read; their editing controls open the web.
  The recorded design exposes an unset label fact as an icon-only chip, and a
  numeric date can wrap in its chip. These need presentation refinement in the
  planned UI review; task-row labels use the separate whole-name/count rule.
- Rich text is a native reader with supported headings, paragraphs, bullets,
  quotes, code, links and references. Unsupported nodes are labelled, retained
  unchanged and offered on the web. Tables, embedded media and editor-specific
  layout remain web-only. There is no native rich-text save path.
- Chat is a reader: no send, edit, reactions write, uploads, typing or scheduling.
  The disabled composer says so and its paper plane opens the web. Avatar photos
  are initials in this pass. Date separators are simplified. Threads are pushed;
  the tablet thread inspector design still needs native behaviour work.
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
