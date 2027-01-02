import { useState, useRef, useEffect, useLayoutEffect, useCallback, Fragment, createContext, useContext } from 'react'
import { createPortal } from 'react-dom'
import { KIT as W } from '../../words/kit.js'
import { type IconName, Icon } from '../glyphs.jsx'
import { isKey } from '../../data/keys.js'
import { Fluid } from './rows.jsx'
import { Badge } from './controls.jsx'
import { findField } from './fields.jsx'
import { useWide } from './layout.jsx'

export function useListKeys<T>(items: T[], onOpen: (item: T) => void): { at: number; setAt: (n: number) => void } {
  /*
   * Nobody, until somebody says so.
   *
   * It started on the first row, so every list opened with one line lit for
   * no reason a person could point at: nothing had been pressed, nothing
   * hovered, and the highlight read as "this one is special" on whatever
   * happened to be first. A cursor is where somebody put it, and before they
   * put it anywhere there is no cursor.
   *
   * The arithmetic below already lands on the first row from here: `min(-1 +
   * 1, …)` and `max(-1 - 1, 0)` are both 0, so the first Down or Up picks up
   * the top. Enter finds nothing at -1 and does nothing, which is right —
   * there is nothing to open.
   *
   * The pointer still moves it, so Down after hovering a row carries on from
   * that row rather than from the top — and the screens put it back to -1
   * when the pointer leaves the list, so the highlight goes out with the
   * hand rather than staying behind it.
   */
  const [at, setAt] = useState(-1)
  const ref = useRef({ items, onOpen })
  ref.current = { items, onOpen }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      /* Not while a window is open over the list: its keys are the
         window's. Return on a window's focused button opened the row the
         pointer had last been on, and its preventDefault took the press
         from the button — View as prompt's Copy did nothing. */
      if (document.querySelector('[data-scrim]')) return
      const { items: list, onOpen: open } = ref.current
      if (list.length === 0) return

      if (e.key === 'ArrowDown' || isKey(e, 'j')) {
        e.preventDefault()
        setAt((i) => Math.min(i + 1, list.length - 1))
      }
      if (e.key === 'ArrowUp' || isKey(e, 'k')) {
        e.preventDefault()
        setAt((i) => Math.max(i - 1, 0))
      }
      /* Enter on a focused control that is not a row of the list is that
         control's own press: Show steps on a run in the task beside the
         list did nothing, the row under the cursor taking the key from
         it. A row's own title, focused by the press that opened it, still
         hands Enter to the row the keys have walked to. */
      const control =
        el instanceof Element ? el.closest('button, a[href], select, summary, [role="button"], [role="menuitem"], [role="option"]') : null
      if (e.key === 'Enter' && !(control && !control.matches('[data-open-task], [data-open-mine]'))) {
        const item = list[Math.min(at, list.length - 1)]
        if (item !== undefined) {
          e.preventDefault()
          open(item)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [at])

  // A list that changed under the cursor must not leave it past the end.
  useEffect(() => {
    setAt((i) => Math.min(i, Math.max(items.length - 1, 0)))
  }, [items.length])

  return { at, setAt: useCallback((n: number) => setAt(n), []) }
}

/**
 * A row of pills on a track: the tabs, and the list/board switch.
 *
 * One component for both because they are one thing — a set where exactly one
 * is chosen — and drawing them separately is how a product ends up with two
 * shapes for the same idea. The selected one is lifted off the track by a
 * hair of shadow, the way a physical switch sits proud of its slot.
 */
/**
 * A row that scrolls sideways, and says so.
 *
 * Six project tabs do not fit a phone — glyphs alone are 268px before the
 * open one has said its name, and an iPhone SE is 320. The row has always
 * scrolled; nothing said it did, so three of the six were simply not there
 * as far as anybody could tell.
 *
 * A mask on the scroller itself, not an element inside it. Four attempts
 * went the other way and each failed differently: a gradient outside the
 * bar is the page's colour over the bar's, one inside it scrolls away with
 * the content, `sticky` inside a flex row stands where the order puts it
 * rather than at the edge, and the bar's own `--track` is five percent
 * black — a veil the tabs show straight through.
 *
 * A mask has none of those problems because it is not a thing in the
 * layout. It fades what is already there, in whatever colour that is, over
 * whatever is behind it, and it cannot be in the wrong place because it is
 * the element's own paint.
 */
export function useSideFade(): (el: HTMLDivElement | null) => void {
  const [row, setRow] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    const b = row
    if (!b) return
    let frame = 0
    const measure = () => {
      /* A pixel of slack, as the bars and the column fade use: a row that
         overflows by less than one is a rounding error. */
      const left = b.scrollLeft > 1
      const right = b.scrollWidth - b.clientWidth - b.scrollLeft > 1
      /* Transparent at an edge there is more past, opaque at one there is
         not — so a row that fits is not masked at all. */
      const stops = [left ? 'transparent' : 'black', 'black 32px', `black calc(100% - 32px)`, right ? 'transparent' : 'black'].join(', ')
      b.style.maskImage = left || right ? `linear-gradient(to right, ${stops})` : ''
      b.style.webkitMaskImage = b.style.maskImage
    }
    const soon = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    measure()
    b.addEventListener('scroll', soon, { passive: true })
    /* The row's width and what is in it both change the answer — a tab
       gaining its word when it opens is the second, which a resize observer
       alone never hears. */
    const size = new ResizeObserver(soon)
    size.observe(b)
    const inside = new MutationObserver(soon)
    inside.observe(b, { childList: true, subtree: true, characterData: true })
    return () => {
      cancelAnimationFrame(frame)
      b.removeEventListener('scroll', soon)
      size.disconnect()
      inside.disconnect()
    }
  }, [row])

  /*
   * A callback ref rather than one handed in.
   *
   * The row is only drawn below 1024 — above it the tabs are a column — so
   * a `useRef` passed to this hook is null when the effect first runs and
   * the effect never runs again, because a ref changing is not a render.
   * The measurement then never happens on the one screen it is for.
   *
   * A callback ref is called with the node when it arrives and with null
   * when it goes, which is exactly when this wants to know.
   */
  return setRow
}

export function Segments<T extends string>({
  items,
  value,
  onPick,
  fill = false,
  className = '',
  /** Drop the words below 640 and keep the open one. */
  glyphsWhenNarrow = false,
  iconSize = 14,
  line = false,
}: {
  items: {
    key: T
    label: string
    icon?: IconName
    testId?: string | undefined
    /** Anything else the row should carry, for the things that address it. */
    attrs?: Record<string, string> | undefined
    /** A line before this one, for an item that answers a different question. */
    apart?: boolean
    /** What is waiting behind this one, when the choices are places to go. */
    count?: number | undefined
  }[]
  value: T
  onPick: (key: T) => void
  /** Take the width given, sharing it evenly — for a column that resizes. */
  fill?: boolean
  /** Where it stands in the row it is in, which is the caller's to say. */
  className?: string
  /** Or below 1280, `xl`: a bar with four drawings and a title beside them. */
  glyphsWhenNarrow?: boolean | 'xl'
  /** How big the glyphs before the words are drawn. */
  iconSize?: number
  /** A page's own sections: words over a line, the open one underlined. Without it, a switch. */
  line?: boolean
}) {
  const even = fill && !items.some((it) => it.apart)
  const chosen = items.findIndex((it) => it.key === value)
  return (
    <div
      data-fluid
      className={`relative flex items-start gap-0.5 ${line ? '' : 'p-0.5'} ${fill ? 'w-full' : 'w-max shrink-0'} ${className}`}
      style={line ? { boxShadow: 'inset 0 -1px 0 var(--line)' } : { background: 'var(--track)', borderRadius: 'var(--r-pill)' }}
    >
      {/*
        The chip slides to the answer rather than being redrawn on it.
        
        It was a background on whichever button was on, so choosing was the
        old one going out and the new one coming in — two things where the
        eye expects one to move. Pinned to the answer and not to the pointer,
        because that is what a segmented control says: this one, of these.
      */}
      {/*
        Shared evenly, the chip is drawn by the stylesheet alone: a share of
        the track wide and moved by its place, so it sits two from the
        track on every side whatever the track does after the press. It was
        measured, and a window's body that grew a scrollbar after the press
        narrowed the track under a chip that had been measured wider — New
        conversation and Notifications lost the inset at one end. Sized by
        what they say, the halves do not follow the track, and the measured
        chip stays (and measures again when the track changes size).
      */}
      {line ? null : even ? (
        <span
          data-glow
          aria-hidden
          className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5"
          style={{
            width: `calc((100% - ${4 + 2 * (items.length - 1)}px) / ${items.length})`,
            transform: `translateX(calc(${Math.max(0, chosen)} * (100% + 2px)))`,
            opacity: chosen < 0 ? 0 : 1,
            background: 'var(--surface)',
            boxShadow: 'var(--segment-shadow)',
            borderRadius: 'calc(var(--r-pill) - 1px)',
            transition: 'transform 140ms var(--ease-out)',
          }}
        />
      ) : (
        <Fluid pinned="[data-on]" tone="chip" />
      )}
      {items.map((it) => {
        const on = it.key === value
        return (
          <Fragment key={it.key}>
            {/* One row of choices, and a line where the question changes.
              Without it the last item reads as one more of the things before
              it, which is exactly what it is not. */}
            {it.apart && <span aria-hidden className="mx-1 my-1 w-px self-stretch bg-line" />}
            <button
              /* A choice, never a send: inside a form a bare button submits it,
                 and picking Read only connected an agent before Connect. */
              type="button"
              data-testid={it.testId}
              data-pick={it.key}
              data-on={on || undefined}
              title={glyphsWhenNarrow ? it.label : undefined}
              {...it.attrs}
              onClick={() => onPick(it.key)}
              /* The words come up to full ink under the pointer, and nothing
                 else: a second ground in the track reads as a second answer.
                 A thumb gets four more. */
              className={`relative flex items-center gap-1.5 font-medium whitespace-nowrap transition-colors ${
                line ? 'h-9 px-2.5 text-sm' : 'h-6 px-[9px] text-xs max-sm:h-7 max-sm:text-sm'
              } ${fill ? 'min-w-0 flex-1 justify-center' : 'shrink-0'} ${on ? 'text-ink' : 'text-ink-2 mouse:hover:text-ink'}`}
              style={{ borderRadius: 'calc(var(--r-pill) - 1px)' }}
            >
              {it.icon && <Icon name={it.icon} size={iconSize} />}
              {/*
               * The word, unless the caller says there is no room for it.
               *
               * Six project tabs with their names are 700px and the phone is
               * 390: they scrolled sideways and nothing said so, which is
               * three of the six simply not being there. Glyphs alone fit, and
               * the open one keeps its word so the row still says where you
               * are.
               *
               * Asked for rather than applied to every `Segments`: two
               * segments with short names fit on any phone, and taking their
               * words away makes a switch nobody can read.
               */}
              {glyphsWhenNarrow && it.icon ? (
                <>
                  <span className={`in-data-[tight=all]:sr-only ${glyphsWhenNarrow === 'xl' ? 'hidden xl:inline' : 'hidden sm:inline'}`}>
                    {it.label}
                  </span>
                  {/*
                   * The open one keeps its word, whatever that costs the
                   * row: the row scrolls, and the word is how somebody knows
                   * where they are without reading six glyphs.
                   */}
                  {value === it.key && <span className={glyphsWhenNarrow === 'xl' ? 'xl:hidden' : 'sm:hidden'}>{it.label}</span>}
                </>
              ) : (
                it.label
              )}
              {/* What is waiting behind this choice, when the choices are
                rooms rather than ways of looking at one thing. The same
                badge the sidebar and the tabs draw: a tab that says there
                is something in Chat and a room strip that will not say
                which room reads as a number that is stuck. */}
              {it.count ? <Badge count={it.count} /> : null}
              {line && on && <span aria-hidden data-tab-line className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-ink" />}
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}

/**
 * Where a screen puts the controls that belong on the project's own bar.
 *
 * The list/board switch and the create button belong to the tasks screen and
 * are drawn on the row above it, which the project owns. Passing them up
 * through props would mean the project knowing what every tool needs; a slot
 * lets the tool put them there itself and nobody hold the other's controls.
 */
const Slot = createContext<HTMLElement | null>(null)
export const ToolbarSlot = Slot.Provider

export function Toolbar({ children }: { children: React.ReactNode }) {
  const node = useContext(Slot)
  return node ? createPortal(children, node) : null
}

/*
 * The disc beside a phone's tabs: the one thing a screen makes, under the
 * thumb and not on a row of its own over the work. `PhoneTabs` says where it
 * is; where there are no tabs the button stays in the head.
 */
export const MakeSlot = createContext<HTMLElement | null>(null)

/*
 * Where the window's bar keeps the rest of a page's head, on a window under
 * 1024: the bar already says the page's name beside its buttons, so the line
 * under the name stands under it there, and the one thing made here is the
 * first of the buttons. Null where the bar holds tabs, and the head keeps
 * both itself.
 */
export const BarSlots = createContext<{ under: HTMLElement | null; make: HTMLElement | null }>({ under: null, make: null })

export function Made({ children }: { children: React.ReactNode }) {
  const spot = useContext(MakeSlot)
  /* Moving a portal to a different target remounts its children, losing
     an open window and its draft on rotation. Move the target instead. */
  const home = useRef<HTMLSpanElement>(null)
  const [target] = useState(() => {
    const node = document.createElement('span')
    node.className = 'contents'
    return node
  })
  useLayoutEffect(() => {
    const parent = spot ?? home.current
    parent?.appendChild(target)
    return () => target.remove()
  }, [spot, target])
  return (
    <>
      <span ref={home} className="contents" />
      {createPortal(children, target)}
    </>
  )
}

/**
 * The head of a page: its name over a line about it, the one thing made here
 * at the top right, and a row of what is asked of the work under both.
 *
 * `flush` where the work runs to the pane's edges — a list, a board, a
 * calendar: the head pays the gutter itself and a line across the pane ends
 * it. Without it the page's container supplies its own padding.
 */
export function PageHead({
  title,
  under,
  action,
  flush = false,
  children,
}: {
  title: React.ReactNode
  /** A line under the name, or none. */
  under?: React.ReactNode
  /** The accent button, or whatever this page keeps at its top right. */
  action?: React.ReactNode
  flush?: boolean
  /** The row under the name. Left out, there is no row. */
  children?: React.ReactNode
}) {
  const bar = useContext(BarSlots)
  const disc = useContext(MakeSlot)
  return (
    <div
      data-page-head
      data-steady={flush || undefined}
      className={`flex w-full min-w-px shrink-0 flex-col ${flush ? 'overflow-hidden' : ''}`}
    >
      <div
        className={`flex items-start gap-3 ${bar.under ? 'pt-2' : 'pt-5 pb-3 max-sm:pt-2 max-sm:pb-0'} ${flush ? 'px-[var(--gutter)]' : ''}`}
      >
        <div className="min-w-px flex-1">
          <h1
            className="truncate max-lg:hidden text-title font-semibold text-ink"
            style={{ letterSpacing: 'var(--track-display)', lineHeight: 1.25 }}
          >
            {title}
          </h1>
          {under &&
            (bar.under ? (
              createPortal(under, bar.under)
            ) : (
              <div className="mt-1 flex min-w-px items-center gap-1.5 truncate text-sm text-ink-2">{under}</div>
            ))}
        </div>
        {action && (
          <div className="flex shrink-0 items-center gap-2">
            <MakeSlot value={disc ?? bar.make}>
              <Made>{action}</Made>
            </MakeSlot>
          </div>
        )}
      </div>
      {children && (
        /* Eight less on the left: a control's words, not its ground, stand on the name's edge. */
        <div
          data-tool-row
          className={`flex min-h-11 items-center gap-1 ${flush ? 'pr-[var(--gutter)] pl-[calc(var(--gutter)-8px)]' : ''}`}
          style={flush ? { borderBottom: '1px solid var(--line)' } : undefined}
        >
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * An open tool's row, under the project's name and its tabs: what is asked
 * of the work on the left, how it is drawn and the one thing made here on
 * the right. The tab says which tool it is, so the name is only read out.
 *
 * Narrower than the side column the tabs are a menu on this same row, and
 * the button comes first. A tool with nothing to ask draws no row.
 *
 * Where the words do not fit, in a narrow window or a long language, what is
 * asked is its glyphs alone (`ROW_WORD`), and then the switch between the
 * drawings is too. Measured, not guessed.
 */
export function ToolHead({ title, action, children }: { title: string; action?: React.ReactNode; children?: React.ReactNode }) {
  const wide = useWide()
  const row = useRef<HTMLDivElement | null>(null)
  const fit = useCallback(() => {
    const el = row.current
    const last = el?.lastElementChild
    if (!el || !last) return
    delete el.dataset.tight
    const room = el.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(el).paddingRight)
    for (const tight of ['asks', 'all']) {
      if (last.getBoundingClientRect().right <= room + 1) return
      el.dataset.tight = tight
    }
  }, [])
  /* What the row holds changes with every answer, so after every draw. */
  useLayoutEffect(fit)
  /* And with the window. The bar's slot can come after this does, so the row
     says itself when it is there. */
  const held = useCallback(
    (el: HTMLDivElement) => {
      row.current = el
      const watch = new ResizeObserver(fit)
      watch.observe(el)
      return () => {
        watch.disconnect()
        row.current = null
      }
    },
    [fit],
  )
  return (
    <Toolbar>
      {wide ? (
        <>
          <h2 className="sr-only">{title}</h2>
          {(children || action) && (
            <div
              ref={held}
              data-tool-row
              className="flex min-h-12 w-full min-w-px items-center gap-1 pr-[var(--gutter)] pl-[calc(var(--gutter)-8px)]"
              style={{ borderBottom: '1px solid var(--line)' }}
            >
              {children ?? <span aria-hidden className="flex-1" />}
              {action && <span className="ml-2 flex shrink-0 items-center gap-2">{action}</span>}
            </div>
          )}
        </>
      ) : (
        <>
          <span className="mr-auto flex min-w-px items-center gap-3">{action && <Made>{action}</Made>}</span>
          {children}
        </>
      )}
    </Toolbar>
  )
}

/** A control on the row under a tool's name: words, and a ground under the pointer. */
export const ROW_CONTROL =
  'relative flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--r-row)] px-2 text-sm whitespace-nowrap text-ink-2 transition-colors mouse:hover:bg-[var(--hover)] mouse:hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent'

/** Its words, gone to a reader's ears alone where the row is short of room. */
export const ROW_WORD = 'in-data-tight:sr-only'

/**
 * Narrowing the screen it is on: a magnifier that opens into a field.
 *
 * Not a second search — the palette looks across the workspace, this only
 * narrows the room, the Docs or the feed in front of you, so it holds no
 * results of its own. While it holds words it stays open, so a narrowed
 * screen always shows why. Escape empties it and closes it.
 * `docs/specs/find.md`.
 */
export function Find({
  value,
  onChange,
  label,
  testId,
  quiet = false,
  still = false,
}: {
  value: string
  onChange: (v: string) => void
  /** What it narrows, said in the empty field: "Find in this room". */
  label: string
  testId: string
  /** Bare, beside other bare marks — a room's head — rather than a round
      button on a tool's bar. */
  quiet?: boolean
  /** Always the open field, where a page's row has the room for one. */
  still?: boolean
}) {
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const shown = still || open || value !== ''
  useEffect(() => {
    if (open) field.current?.focus()
  }, [open])
  /* Emptied from outside — a found message opened — while the hand is
     elsewhere: back to the magnifier. */
  useEffect(() => {
    if (value === '' && document.activeElement !== field.current) setOpen(false)
  }, [value])
  const shut = () => {
    onChange('')
    setOpen(false)
  }
  /*
   * One element, open or shut, so opening is the magnifier growing into the
   * field rather than a button swapped for a field a size larger — which
   * jumped: the bare one was 32 tall and the field 36, and the marks beside
   * it moved. The same height either way; the width is what changes, over
   * one fifth of a second (`[data-find]` in the theme).
   */
  const side = quiet || still ? 28 : 36
  return (
    <label
      data-find
      data-open={shown || undefined}
      {...(still ? { 'data-testid': testId } : {})}
      onClick={() => !shown && setOpen(true)}
      className={`flex shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-[var(--r-row)] ${
        shown ? 'min-w-px shrink cursor-text pr-1 max-sm:!w-auto max-sm:flex-1' : 'justify-center'
      } ${quiet && !shown ? 'mouse:hover:bg-[var(--hover)]' : ''} text-ink-2`}
      style={{
        width: still ? 220 : shown ? 240 : side,
        height: side,
        paddingLeft: still ? 8 : shown ? 12 : 0,
        background: still ? undefined : shown || !quiet ? 'var(--track)' : undefined,
        boxShadow: still ? 'inset 0 0 0 1px var(--line-strong)' : undefined,
      }}
    >
      {shown ? (
        <Icon name="search" size={15} style={{ flexShrink: 0 }} />
      ) : (
        <button
          type="button"
          data-control
          data-testid={testId}
          aria-label={label}
          title={label}
          className={`flex size-full shrink-0 items-center justify-center ${quiet ? 'text-ink-3 mouse:hover:text-ink' : ''}`}
        >
          {/* Its box is tighter than the marks' beside it: 13 draws as their 16. */}
          <Icon name="search" size={quiet ? 13 : 15} />
        </button>
      )}
      {shown && (
        <>
          <input
            {...findField}
            ref={field}
            data-testid={`${testId}-field`}
            aria-label={label}
            placeholder={label}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                shut()
              }
            }}
            /* Left with nothing in it, it closes: an empty open field is a
               control that narrows nothing. */
            onBlur={() => value === '' && setOpen(false)}
            className={`min-w-px flex-1 bg-transparent outline-none placeholder:text-[var(--ink-3)] ${still ? 'text-sm' : 'text-base'}`}
            style={{ color: 'var(--ink)' }}
          />
          {(!still || value !== '') && (
            <button
              type="button"
              aria-label={W.clear}
              data-testid={`${testId}-clear`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault()
                shut()
              }}
              className={`flex shrink-0 items-center justify-center rounded-full mouse:hover:bg-[var(--hover)] ${quiet || still ? 'size-6' : 'size-7'}`}
            >
              <Icon name="close" size={12} />
            </button>
          )}
        </>
      )}
    </label>
  )
}
