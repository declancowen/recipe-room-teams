/**
 * The icons: Lucide's (ISC, lucide.dev), at a stroke of 1.8 on its 24 box.
 * Lucide and Feather license notices are shipped in /lucide-LICENSE.txt.
 *
 * The shapes are kept here and not a package's: `currentColor` everywhere,
 * so an icon follows the theme, and the callsite decides by setting `color`.
 * What Lucide has no drawing of stays as it was: the statuses, the
 * product's own mark, and GitHub's and Slack's.
 *
 * The attributes inside these strings are SVG's, not React's:
 * `stroke-width`, not `strokeWidth`. Nothing here is JSX — the body goes in
 * through `innerHTML`, so the browser's parser reads it, and that parser
 * lowercases what it does not know. `strokeWidth="1.4"` lands as an
 * attribute called `strokewidth`, which means nothing, and the glyph draws
 * at the default weight of 1. It renders, it is the right shape, and it is
 * thinner than it was drawn — which is why this went unnoticed across
 * thirteen of them, including every chevron and both status marks.
 */
import type { CSSProperties } from 'react'

type Props = {
  /** The box it is drawn in. Non-square glyphs keep their proportion inside it. */
  size?: number
  /**
   * Which of the three things an icon is here.
   *
   * Named rather than coloured at the callsite: the sidebar's own glyphs are
   * the accent, the ones beside content are quiet, and inside a tinted tile
   * they are white. Three answers, and no component picking a grey.
   */
  tone?: 'accent' | 'quiet' | 'inherit'
  style?: CSSProperties
  className?: string
}

const TONE = {
  accent: 'var(--accent)',
  quiet: 'var(--ink-3)',
  inherit: undefined,
} as const

/*
 * No `Record<string, …>` on purpose.
 *
 * Annotated that way, `keyof typeof SHAPES` is `string`, every icon name
 * type-checks, and a typo is a blank square found by looking rather than by
 * compiling. Left to infer, the keys are a union and the compiler knows all
 * twenty-six of them.
 */
const SHAPES = {
  tasks: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></g>`,
  },
  bell: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></g>`,
  },
  /* One person, for the place that asks who: a head over shoulders, on
     the same 18-grid and the same weight as `people`. */
  person: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></g>`,
  },
  people: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></g>`,
  },
  gear: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></g>`,
  },
  /* Chat itself, and a conversation: Lucide's messages-circle. `bubble` is
     one thing said — a comment. */
  chat: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.95 10.05a7 7 0 0 1 1.412 7.872 1 1 0 0 0-.058.787l.675 2.089a1 1 0 0 1-1.236 1.168l-2.155-.631a1 1 0 0 0-.745.06 7 7 0 0 1-7.793-1.445"/><path d="M2.696 12.708a1 1 0 0 0-.058-.785 7 7 0 1 1 3.518 3.473 1 1 0 0 0-.744-.061l-2.155.63a1 1 0 0 1-1.236-1.167z"/></g>`,
  },
  bubble: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></g>`,
  },
  megaphone: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></g>`,
  },
  doc: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></g>`,
  },
  list: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/></g>`,
  },
  /* The tasks' List segment: lines 2.4 thick beside the Board's columns and
     the Timeline's bars, so the three read as one family. The editor's
     bulleted list keeps the thin `list`, among its own thin tools. */
  listView: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/></g>`,
  },
  /*
   * A clock running backwards: what happened, not what is due.
   *
   * It was the list glyph, which is the one thing it could not be — the
   * tab now sits next to Tasks, and two list icons side by side say the two
   * screens hold the same kind of thing. The calendar is taken by a date
   * something is due, so this is a clock with the arrow going the other way.
   */
  history: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></g>`,
  },
  /*
   * The product's own mark, and a placeholder until there is a real one.
   *
   * Abstract on purpose: three bars of different lengths inside a rounded
   * square — work of different sizes in a container — which says "a tracker"
   * without pretending to be a name. It is the one glyph here that is not a
   * noun, so it is the one to replace first when somebody draws a logo.
   */
  mark: {
    vb: '0 0 20 20',
    body: `<rect x="1" y="1" width="18" height="18" rx="5.5" fill="currentColor"/><rect x="5" y="6" width="10" height="2" rx="1" fill="var(--canvas)"/><rect x="5" y="9.5" width="7" height="2" rx="1" fill="var(--canvas)"/><rect x="5" y="13" width="4" height="2" rx="1" fill="var(--canvas)"/>`,
  },
  board: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/></g>`,
  },
  /* The timeline's segment: three bars along a scale of days, each
     starting where the one above it ends. */
  timeline: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6h8"/><path d="M12 16h6"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 11h7"/></g>`,
  },
  /* The Calendar tab, and My Tasks' Calendar: a page of a calendar — two
     rings at its head, a band, and the days as holes — filled, on the
     16-grid of the Files page and the Announcements megaphone. It was a
     head over a grid of six squares, which read as a grid of apps. */
  calendar: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></g>`,
  },
  cal: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></g>`,
  },
  plus: {
    vb: '3 3 18 18',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></g>`,
  },
  ellipsis: {
    vb: '3 10 18 4',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></g>`,
  },
  search: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></g>`,
  },
  chevron: {
    vb: '5 3 14 18',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></g>`,
  },
  flag: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></g>`,
  },
  globe: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></g>`,
  },
  spark: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></g>`,
  },
  statusDoing: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-linejoin="round"/> <path d="M9 4.86C10.098 4.86 11.151 5.29618 11.9274 6.07258C12.7038 6.84898 13.14 7.902 13.14 9C13.14 10.098 12.7038 11.151 11.9274 11.9274C11.151 12.7038 10.098 13.14 9 13.14V4.86Z" fill="currentColor"/>`,
  },
  /*
   * How far round the ring the work has gone: a quarter, a half, three
   * quarters, and then the check. One shape filling up rather than four
   * unrelated pictures — a list's mark says how far along it is, not what
   * it is about. The arcs are all struck from the same circle as the half
   * that was here first, so they line up at any size.
   */
  statusStarted: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-linejoin="round"/> <path d="M9 9V4.86A4.14 4.14 0 0 1 13.14 9Z" fill="currentColor"/>`,
  },
  statusReview: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-linejoin="round"/> <path d="M9 9V4.86A4.14 4.14 0 1 1 4.86 9Z" fill="currentColor"/>`,
  },
  /* Not a stage but an ending, so it is a mark rather than more of the arc. */
  statusStopped: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-linejoin="round"/> <path d="M6.9 6.9L11.1 11.1M11.1 6.9L6.9 11.1" stroke="currentColor" stroke-width="1.44" stroke-linecap="round"/>`,
  },
  /*
   * A paperclip, on a 24 grid rather than the 18 the rest use, because the
   * curve of it is described that way everywhere — redrawn at 18 the two
   * bends land between pixels and it reads as a hook. The stroke is scaled to
   * match so it carries the same weight as its neighbours.
   */
  /* Two sheets, the back one offset: the one drawing everybody reads as
     "another of these". Lucide's shape, at the stroke the rest of the set
     uses. */
  copy: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></g>`,
  },
  /* A bin, and the lid said separately so the two lines do not join into a
     shape that reads as a jar. */
  trash: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></g>`,
  },
  clip: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></g>`,
  },
  statusOpen: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  /*
   * Not started and not picked up either: the same ring, drawn broken.
   *
   * Backlog and Todo are both before the work begins, so they cannot share
   * the empty ring — two lists with one mark is the fault the marks were
   * introduced to fix. The dash is struck on the same circle as every other
   * status, at 2 on 2.4, which is nine repeats round a circumference of
   * 39.6 and so meets itself rather than leaving a long gap at the top.
   */
  statusBacklog: {
    vb: '0 0 18 18',
    body: `<path d="M9 15.3C12.4794 15.3 15.3 12.4794 15.3 9C15.3 5.52061 12.4794 2.7 9 2.7C5.52061 2.7 2.7 5.52061 2.7 9C2.7 12.4794 5.52061 15.3 9 15.3Z" stroke="currentColor" stroke-width="1.44" stroke-linecap="round" stroke-dasharray="2 2.4"/>`,
  },
  updown: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></g>`,
  },
  chevR: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></g>`,
  },
  plusThin: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></g>`,
  },
  /* The thin plus without its upright: zooming out, beside it. */
  minus: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></g>`,
  },
  /* Four corners round nothing: the whole thing, fitted to its room. */
  fit: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></g>`,
  },
  /*
   * The plus turned forty-five degrees, and drawn to the same numbers.
   *
   * A cross and a plus are one shape in two orientations, so they share the
   * stroke and the reach: 1.44 and 8.8 across, which is what `plusThin`
   * uses. Drawn freehand it would be a second weight on screens that often
   * show both — the plus on a band and this on the panel over it.
   *
   * The ends are the diagonal of that same square: 3.6 and 12.4 are the
   * plus's own bounds, so the cross fills exactly the box the plus does
   * rather than the larger one a rotation would sweep.
   */
  close: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></g>`,
  },
  arrowL: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></g>`,
  },
  /* A window with tabs along its top. */
  newTab: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/></g>`,
  },
  chevL: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></g>`,
  },
  /*
   * Narrow and open, as two arrows meeting or parting on a diagonal.
   *
   * A chevron says "there is more this way" — right for a band that folds
   * downward and wrong for a column that gives up its width: what happens
   * is the two sides coming together, and the way back is them parting.
   * The same pair every editor uses for full screen, which is the same
   * gesture.
   */
  shrink: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/></g>`,
  },
  grow: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></g>`,
  },
  /* A window with a column down its left: the mark every desktop app puts
     on the control that folds a side column away and brings it back. */
  panel: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></g>`,
  },
  /* A task beside the work, and in the middle over it. */
  peekSide: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M14 3v18"/></g>`,
  },
  peekCentre: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><rect width="8" height="8" x="8" y="8" rx="1"/></g>`,
  },
  /* Two chevrons: a column pulled out of the list it is folded into. */
  pullOut: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/></g>`,
  },
  /* Lucide's plane on a round ground of the button's own colour. */
  send: {
    vb: '0 0 28 28',
    body: `<circle cx="14" cy="14" r="11.9" fill="currentColor"/><g transform="translate(7 7.6) scale(.54)" stroke="var(--on-accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></g>`,
  },
  reply: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></g>`,
  },
  folder: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></g>`,
  },
  /*
   * Three drawn by hand, because the design file has no theme switch in it.
   * Kept to the same stroke weight and 16-unit box as the ones it exports, so
   * they do not read as borrowed from somewhere else.
   */
  sun: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></g>`,
  },
  /* A label: the tag it is named after, with its hole. Line, at the
     weight of the sun and the moon. */
  tag: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></g>`,
  },
  /* A sprint: a stretch of time with part of it gone — a ring with its
     first wedge filled, as Linear draws a cycle. It was two arrows round,
     which beside Repeat's loop on the task's screen read as the same
     thing twice. Not the clock — that is the feed's. */
  cycle: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/></g>`,
  },
  /* A task that repeats: a loop with an arrow at each end, the mark every
     calendar and to-do app draws for it — not the sprint's ring, which is a
     stretch of dates. */
  repeat: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></g>`,
  },
  /* No connection: the cloud the data is in, struck through. Drawn in
     line at the weight of the sun and the moon, its neighbours in the bar. */
  offline: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/></g>`,
  },
  moon: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></g>`,
  },
  /*
   * A page with a pencil on it: make something, anywhere in the product.
   * Drawn here too — the design file has no global create, because until now
   * there was nothing global to draw.
   */
  compose: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></g>`,
  },
  /*
   * Two faders with a knob on each: how this is being looked at.
   *
   * It was the list glyph, which is the picture of the thing being looked
   * at rather than of the looking — and it sat beside a switch that draws
   * the same list as a board, where it was simply wrong. Faders say
   * "settings for what is in front of you" and say nothing about the shape
   * it is drawn in.
   */
  /* Two arrows, one each way: what order something is in. */
  sort: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/></g>`,
  },
  /* Rows in a frame: what something is grouped by. */
  group: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/></g>`,
  },
  /* Lines that narrow: which of them are shown. */
  filter: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></g>`,
  },
  sliders: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></g>`,
  },
  /* Half filled: the machine decides, and it may decide either way. */
  /* A stopwatch, for time logged against a task — beside the history's
     clock-with-an-arrow, and not to be confused with it. */
  clock: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></g>`,
  },
  /* An hourglass: a task waiting on another.
     Filled, by decision, so the mark reads at card size. */
  wait: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></g>`,
  },
  /* The chat composer's own: the type toggle, a face for emoji, an at. */
  type: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/></g>`,
  },
  smile: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/></g>`,
  },
  /* A task's votes, the 👍 drawn as the facts' marks are. */
  thumb: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></g>`,
  },
  at: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/></g>`,
  },
  /* Lines going into a pointer: a task handed to an agent. */
  prompt: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></g>`,
  },
  /* The editor's own marks — drawn on the 16 box at the close glyph's
     weight, so they sit beside it without looking borrowed. */
  /* GitHub's own mark, as GitHub draws it for the places that name it.
     Not one of ours, and not altered. */
  github: {
    vb: '0 0 16 16',
    body: `<path fill-rule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" fill="currentColor"/>`,
  },
  /* A pull request as GitHub marks one — open, merged, closed without
     merging, draft. Octicons, GitHub's own drawings, not altered, so the
     shape says the state to anybody who reads GitHub; filled even-odd so
     the rings stay rings. */
  pullOpen: {
    vb: '0 0 16 16',
    body: `<path fill-rule="evenodd" d="M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z" fill="currentColor"/>`,
  },
  pullMerged: {
    vb: '0 0 16 16',
    body: `<path fill-rule="evenodd" d="M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM4.25 4a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z" fill="currentColor"/>`,
  },
  pullClosed: {
    vb: '0 0 16 16',
    body: `<path fill-rule="evenodd" d="M3.25 1A2.25 2.25 0 0 1 4 5.372v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.251 2.251 0 0 1 3.25 1Zm9.5 5.5a.75.75 0 0 1 .75.75v3.378a2.251 2.251 0 1 1-1.5 0V7.25a.75.75 0 0 1 .75-.75Zm-2.03-5.273a.75.75 0 0 1 1.06 0l.97.97.97-.97a.748.748 0 0 1 1.265.332.75.75 0 0 1-.205.729l-.97.97.97.97a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-.97-.97-.97.97a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l.97-.97-.97-.97a.75.75 0 0 1 0-1.06ZM2.5 3.25a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0ZM3.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm9.5 0a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z" fill="currentColor"/>`,
  },
  pullDraft: {
    vb: '0 0 16 16',
    body: `<path fill-rule="evenodd" d="M3.25 1A2.25 2.25 0 0 1 4 5.372v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.251 2.251 0 0 1 3.25 1Zm9.5 14a2.25 2.25 0 1 1 0-4.5 2.25 2.25 0 0 1 0 4.5ZM2.5 3.25a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0ZM3.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm9.5 0a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM14 7.5a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Zm0-4.25a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Z" fill="currentColor"/>`,
  },
  /* Slack's own mark, in its four colours, as Slack draws it for the
     places that name it. Not one of ours, and not
     altered; the colours are its, not the theme's. */
  slack: {
    vb: '0 0 54 54',
    body: `<path d="M19.712.133a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386h5.376V5.52A5.381 5.381 0 0 0 19.712.133m0 14.365H5.376A5.381 5.381 0 0 0 0 19.884a5.381 5.381 0 0 0 5.376 5.387h14.336a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386" fill="#36C5F0"/><path d="M53.76 19.884a5.381 5.381 0 0 0-5.376-5.386 5.381 5.381 0 0 0-5.376 5.386v5.387h5.376a5.381 5.381 0 0 0 5.376-5.387m-14.336 0V5.52A5.381 5.381 0 0 0 34.048.133a5.381 5.381 0 0 0-5.376 5.387v14.364a5.381 5.381 0 0 0 5.376 5.387 5.381 5.381 0 0 0 5.376-5.387" fill="#2EB67D"/><path d="M34.048 54a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386h-5.376v5.386A5.381 5.381 0 0 0 34.048 54m0-14.365h14.336a5.381 5.381 0 0 0 5.376-5.386 5.381 5.381 0 0 0-5.376-5.387H34.048a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386" fill="#ECB22E"/><path d="M0 34.249a5.381 5.381 0 0 0 5.376 5.386 5.381 5.381 0 0 0 5.376-5.386v-5.387H5.376A5.381 5.381 0 0 0 0 34.25m14.336-.001v14.364A5.381 5.381 0 0 0 19.712 54a5.381 5.381 0 0 0 5.376-5.387V34.25a5.381 5.381 0 0 0-5.376-5.387 5.381 5.381 0 0 0-5.376 5.387" fill="#E01E5A"/>`,
  },
  link: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></g>`,
  },
  /* Leaving for another address: an arrow up and out of the corner — a
     door the host keeps shut, opened at teams.reciperoom.io (`custom-domain.md`). */
  away: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></g>`,
  },
  /* A table: a frame, its header line and one column rule. */
  table: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/></g>`,
  },
  /* A picture: its frame, the sun and a hill — the Images kind in Files,
     drawn to the table's numbers, the frame it stands beside. */
  image: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></g>`,
  },
  rule: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></g>`,
  },
  quote: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 6H3"/><path d="M21 12H8"/><path d="M21 18H8"/><path d="M3 12v6"/></g>`,
  },
  /* A toggle: the turned arrow, its line, and the body under it — drawn
     to the quote's numbers, which it sits beside in the block list. */
  toggle: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 2.5-2.5L3 5"/><path d="m3 19 2.5-2.5L3 14"/><path d="M10 6h11"/><path d="M10 12h11"/><path d="M10 18h11"/></g>`,
  },
  code: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></g>`,
  },
  upload: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></g>`,
  },
  download: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></g>`,
  },
  contrast: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/></g>`,
  },
  /* A pushpin: kept at the head of a list — `docs/specs/docs.md`. */
  pin: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></g>`,
  },
  /* A tick, for the one chosen in a short list. */
  check: {
    vb: '2 2 20 20',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></g>`,
  },
  /* The bell with a line through it: a room told to say nothing. */
  bellOff: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/></g>`,
  },
  /* Seen, and put away: a room shown in the list or hidden under More chats
     — `docs/specs/sidebar-hide.md`. */
  eye: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></g>`,
  },
  eyeOff: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></g>`,
  },
  /* Kept to some people — a document of chosen people or a draft,
     Filled, as the person is. */
  lock: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></g>`,
  },
  /* A channel, as Slack draws one. */
  hash: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/></g>`,
  },
  /*
   * What a project can be about. Drawn by
   * hand in the 16-unit box, filled, as the folder and the board are: the
   * marks a project wore were the product's own glyphs — a document, a
   * list, a paper clip — and none of them said what a project was for.
   */
  rocket: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></g>`,
  },
  briefcase: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></g>`,
  },

  palette: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></g>`,
  },
  camera: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></g>`,
  },
  book: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></g>`,
  },
  chart: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></g>`,
  },
  target: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></g>`,
  },
  bolt: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></g>`,
  },
  star: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></g>`,
  },
  heart: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></g>`,
  },
  home: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></g>`,
  },
  bag: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></g>`,
  },
  leaf: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></g>`,
  },
  music: {
    vb: '0 0 24 24',
    body: `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></g>`,
  },
} satisfies Record<string, { vb: string; body: string }>

export type IconName = keyof typeof SHAPES

/**
 * One box, whatever the glyph's own proportion.
 *
 * The chevron is 6×9 and the ellipsis 11×2 in the file they came from. Given
 * `width={size} height={size}` they would stretch; given their own numbers
 * they would not line up with the 16 and 18 boxes everything else sits in.
 * The viewBox keeps the drawing and the box keeps the alignment.
 */
/** A glyph as markup, for what draws outside React — an editor's node. */
export function glyphMarkup(name: IconName, size: number): string {
  const shape = SHAPES[name]!
  const [, , w, h] = shape.vb.split(' ').map(Number) as [number, number, number, number]
  const scale = size / Math.max(w, h)
  return `<svg width="${w * scale}" height="${h * scale}" viewBox="${shape.vb}" fill="none" aria-hidden="true">${shape.body}</svg>`
}

export function Icon({ name, size = 18, tone = 'inherit', style, className }: Props & { name: IconName }) {
  const shape = SHAPES[name]!
  const [, , w, h] = shape.vb.split(' ').map(Number) as [number, number, number, number]
  const scale = size / Math.max(w, h)
  return (
    <svg
      width={w * scale}
      height={h * scale}
      viewBox={shape.vb}
      fill="none"
      aria-hidden
      className={className}
      style={{ flexShrink: 0, display: 'block', color: TONE[tone], ...style }}
      dangerouslySetInnerHTML={{ __html: shape.body }}
    />
  )
}
