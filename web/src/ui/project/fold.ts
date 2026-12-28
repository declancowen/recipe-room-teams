import { useSyncExternalStore } from 'react'
import { COLUMN_MS } from '../kit.jsx'

/**
 * Whether the project's column is folded into the sidebar, and where it
 * folds to.
 *
 * Two components that never meet need both answers: the project screen,
 * which draws the column or does not, and the sidebar, which holds the place
 * under the open project's row where the tools go instead. So they are kept
 * here rather than in either, the way `data/memory.ts` keeps what both sides
 * of a navigation read.
 */

const KEY = 'tools-width-shut'

type State = {
  /** Folded until somebody opens the column; their choice is kept on this
      machine like the columns' widths. */
  folded: boolean
  /** Travelling between the two, so the widths ease rather than jump. */
  moving: boolean
  /** The place under the open project's row, while the sidebar draws one. */
  slot: HTMLElement | null
  /**
   * The project's home is the open tab, and its tools are put away for it
   * — in the column and under the row alike. The person's choice above is
   * left as it is, so a tool opened from the home brings back whichever
   * they had.
   */
  resting: boolean
  /** The open project's tools shut up under its own row, until it is pressed
      again or another is opened. */
  tucked: boolean
  /** The sidebar is shut to its glyphs, so a row's name is its tooltip. */
  rail: boolean
}

let state: State = {
  folded: (() => {
    try {
      return localStorage.getItem(KEY) !== '0'
    } catch {
      return true
    }
  })(),
  moving: false,
  slot: null,
  resting: false,
  tucked: false,
  rail: false,
}

const heard = new Set<() => void>()
const tell = (next: Partial<State>) => {
  state = { ...state, ...next }
  for (const f of heard) f()
}
let settle: ReturnType<typeof setTimeout> | null = null

function go(next: Partial<State>, key: boolean) {
  if (settle) clearTimeout(settle)
  tell({ ...next, moving: !key })
  if (!key) settle = setTimeout(() => tell({ moving: false }), COLUMN_MS + 40)
}

export const isFolded = () => state.folded

/** The open project's row pressed again: its tools shut, or open, under it. */
export function tuck() {
  if (state.folded && !state.resting) go({ tucked: !state.tucked }, lastKey)
}

/**
 * Fold or unfold. `key` when a keyboard said it — a key's answer is not
 * animated.
 */
export function fold(yes: boolean, key = false) {
  go({ folded: yes, tucked: false }, key)
  try {
    localStorage.setItem(KEY, yes ? '1' : '0')
  } catch {
    // A private window: folded again tomorrow, whatever was chosen.
  }
}

/**
 * The sidebar's ref on the place under the open project. Given back only by
 * the element that holds it, so a cleanup that arrives after the next
 * project's place has been taken cannot undo it.
 */
export function foldSlot(el: HTMLElement | null) {
  if (!el) return
  if (state.slot !== el) tell({ slot: el, tucked: false })
  /* A project opened from here opens under its row; the first one is the
     page arriving, which moves nothing. */
  if (seen && travels()) requestAnimationFrame(() => unroll(el, true))
  seen = true
  return () => {
    leave(el)
    if (state.slot === el) tell({ slot: null })
  }
}

let seen = false
const travels = () => !lastKey && !matchMedia('(prefers-reduced-motion: reduce)').matches
const TRAVEL = { duration: COLUMN_MS, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }

/* The tools of a project being left are drawn by its screen and go with it,
   so what folds shut under its row is a picture of them. */
function leave(el: HTMLElement) {
  if (!el.offsetHeight || !travels()) return
  const picture = el.cloneNode(true) as HTMLElement
  picture.inert = true
  for (const it of [picture, ...picture.querySelectorAll('*')])
    for (const { name } of [...it.attributes]) if (name.startsWith('data-') && name !== 'data-lift-list') it.removeAttribute(name)
  picture.setAttribute('data-fold-tools', '')
  el.after(picture)
  unroll(picture, false)?.finished.then(() => picture.remove())
}

/** Its height from nothing, or back to it, whatever is in it cut to that. */
function unroll(el: HTMLElement, open: boolean) {
  const height = el.offsetHeight
  if (!height) return
  const frames = [
    { height: 0, opacity: 0 },
    { height: `${height}px`, opacity: 1 },
  ]
  el.style.overflow = 'clip'
  const it = el.animate(open ? frames : frames.reverse(), TRAVEL)
  if (open) it.onfinish = () => el.style.removeProperty('overflow')
  return it
}

/** Whether a press came from a key: a click a key made has no pointer. */
export const byKey = (e: React.MouseEvent) => e.detail === 0

/** Said by the sidebar as it shuts to its glyphs and opens. */
export function rail(yes: boolean) {
  if (state.rail !== yes) tell({ rail: yes })
}

/** Said by the project screen while its home is the open tab. */
export function rest(yes: boolean) {
  if (state.resting !== yes) tell({ resting: yes })
}

/*
 * Whether the last thing the person did was a key rather than a pointer.
 *
 * The home and a tool are changed between by a card, a row, the column's
 * name or a digit, and the screen that answers does not know which. A key's
 * answer is not animated, so the column the
 * home puts away travels only after a pointer — read here, at the moment
 * the tab changes, from the last press the window heard.
 */
let lastKey = false
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => (lastKey = true), true)
  window.addEventListener('pointerdown', () => (lastKey = false), true)
}
export const lastByKey = () => lastKey

export function useFold(): State {
  return useSyncExternalStore(
    (f) => {
      heard.add(f)
      return () => heard.delete(f)
    },
    () => state,
  )
}
