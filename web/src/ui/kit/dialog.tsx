import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { MORE, BAR } from '../../data/words.js'
import { Icon } from '../glyphs.jsx'
import { usePhone } from './layout.jsx'
import { Button } from './controls.jsx'

/**
 * A phone's sheet is as tall as what it holds (`[data-sheet]` in the theme),
 * so it grows with a line typed, a list arriving, the keys taking their
 * share. Its top edge slides to where that puts it rather than jumping.
 * Given as the panel's `ref`. Only the drawing moves: the layout is right
 * from the first frame, so a field is where a press lands.
 */
export function slides(el: HTMLElement | null) {
  if (!el) return
  let was = el.offsetHeight
  const watch = new ResizeObserver(() => {
    const by = el.offsetHeight - was
    was += by
    if (!by || !el.hasAttribute('data-sheet') || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const look = getComputedStyle(el)
    /* From where it is drawn now, which is part way while the last one runs. */
    const from = by + (Number.parseFloat(look.translate.split(' ')[1] ?? '') || 0)
    el.animate({ translate: [`0 ${from}px`, '0 0'] }, { duration: 240, easing: look.getPropertyValue('--ease-out').trim() || 'ease-out' })
  })
  watch.observe(el)
  return () => watch.disconnect()
}

/* ---------------------------------------------------------------- dialog */

/**
 * What a modal window stands on: the work dimmed, and a little out of focus.
 *
 * Its own layer, under the panel rather than around it. A `backdrop-filter`
 * makes a new backdrop root, and anything glass inside one — a picker's
 * menu, opened from the window — has nothing left to sample but the layer
 * already filtered. WebKit draws that as no blur at all, and every iPhone
 * is WebKit. As a sibling the blur is behind the window and not around it,
 * so what floats over the window is still over the window.
 */
export function Scrim({ onPress }: { onPress: () => void }) {
  return (
    <div
      aria-hidden
      data-scrim
      className="absolute inset-0 bg-dialog-scrim"
      style={{
        backdropFilter: 'blur(var(--scrim-blur))',
        WebkitBackdropFilter: 'blur(var(--scrim-blur))',
      }}
      onPointerDown={onPress}
    />
  )
}

/**
 * A modal task: one thing to answer, and the rest of the screen pushed back.
 *
 * Glass, because the glass spec names modals among the places it goes,
 * and the same material as the palette because they are the same object seen
 * at two sizes — a panel that floats over the work and takes the keyboard.
 *
 * Escape is bound on the window rather than on the panel. Bound to the panel
 * it only works while something inside it has focus, which is most of the
 * time and not all of it, and a close that works most of the time is one
 * people stop trusting.
 */
/**
 * What goes in a Dialog, said apart from the window — so one window can
 * hold two of them behind tabs (the plus)
 * and each can still stand in a window of its own.
 */
export type Framed = {
  title: string
  testId: string
  body: React.ReactNode
  footer: React.ReactNode
  /** What the window's stage shows beside it — `Dialog`'s `stage`. */
  stage?: React.ReactNode
}

export function Dialog({
  title,
  onClose,
  children,
  footer,
  testId,
  size = 'small',
  head,
  sheet = false,
  stage,
  onWork = false,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
  /** Its actions at the foot; none, and the window has no foot — one that
      only shows something, shut by its ×, Escape or the scrim. */
  footer?: React.ReactNode
  testId?: string
  /**
   * Large is a window somebody writes in — a task, made in the shape it is
   * read in. Its height is fixed from the first
   * frame, the body scrolling inside it, so nothing it holds can grow it.
   * On a phone every window is a sheet as tall as what it holds.
   */
  size?: 'small' | 'large'
  /** What stands where the title does — the place the thing will live. */
  head?: React.ReactNode
  /**
   * On a phone every window slides up from the foot rather than standing
   * over the work. This is for a large one that makes something: Cancel and
   * the footer's actions go across its top, above the keys.
   */
  sheet?: boolean
  /**
   * A stage over the form: the thing being made, large and alive, in a
   * band across the window's top while the form is filled in under it.
   * The window is centred and its height fixed
   * from the first frame, so nothing the stage or a step holds can move its
   * edge; on a phone it is a sheet, as tall as the step, and the band a strip.
   */
  stage?: React.ReactNode
  /**
   * A window that shows a task rather than asks for one: on the ground an
   * open task is on inside the app — the work's sheet, `--chrome` — so a
   * card opened on a shared board reads as the same task does inside.
   */
  onWork?: boolean
}) {
  /* Shut the way it opened — `[data-leaving]` in the theme — and then gone.
     Without motion to wait for, at once. */
  const [leaving, setLeaving] = useState(false)
  const leave = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return onClose()
    setLeaving(true)
    setTimeout(onClose, 160)
  }, [onClose])
  useEffect(() => {
    /*
     * A menu open inside it is what the key is shutting — a picker's, or
     * the editor's blocks. Both heard the same press, and the window went
     * with the menu.
     *
     * Looked at on the way down, before anything has answered: by the time
     * the press reaches the window the menu has shut and React has already
     * taken it off the page. And looked at on the page rather than asked of
     * `defaultPrevented`, because the editor takes every Escape for itself —
     * ProseMirror's own keymap selects the block around the caret.
     */
    let menu = false
    const before = (e: KeyboardEvent) => {
      if (e.key === 'Escape')
        menu = Boolean(
          document.querySelector('[data-over], [data-editor-menu], [data-testid="block-list"], [data-mention-list], [data-ref-list]'),
        )
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || menu) return
      leave()
    }
    window.addEventListener('keydown', before, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', before, true)
      window.removeEventListener('keydown', key)
    }
  }, [leave])
  const large = size === 'large'
  const phone = usePhone()
  /*
   * How much room the head's tabs take: as much as we asked for
   * where it fits — a word with room either side, the pair set in from the
   * track — and less, a step at a time, for a language whose words need
   * it. Centred first: the roomiest step that fits between the close's
   * room on both sides; only when none does, the roomiest that fits left
   * of the close alone, so nothing goes under it. Measured before paint,
   * so nobody sees a step that did not fit.
   */
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = headRef.current
    const seg = el?.querySelector<HTMLElement>('[data-fluid]')
    if (!el || !seg) return
    const LEVELS = ['roomy', 'tight', 'tighter']
    const fits = (room: number) =>
      LEVELS.find((level) => {
        el.dataset.fit = level
        return seg.offsetWidth <= el.clientWidth - room
      })
    const fit = () => {
      if (!fits(88) && !fits(48)) el.dataset.fit = 'tighter'
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    watch.observe(seg)
    return () => watch.disconnect()
  })
  if (sheet && large && phone) {
    return createPortal(
      <div data-leaving={leaving || undefined} className="fixed inset-0 z-50 flex items-end justify-center">
        <Scrim onPress={leave} />
        <div ref={slides} data-dialog-panel data-sheet className="relative flex flex-col overflow-hidden">
          <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId} className="flex min-h-0 flex-1 flex-col">
            {/* Cancel and the actions at the top, where they are above the
                keys whatever the keys cover. */}
            <div data-sheet-bar className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-2">
              <Button data-testid="dialog-close" onClick={leave}>
                {MORE.cancel}
              </Button>
              {footer}
            </div>
            {head && <div className="flex shrink-0 items-center gap-2 px-4 pt-1 pb-2 text-sm">{head}</div>}
            {children}
            {/* The room the writing dock takes over the foot while the
                words are being written in — `--dock-h` — and the home
                indicator's with the keys down. */}
            <div data-sheet-foot aria-hidden className="shrink-0" />
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  const asSheet = phone ? '' : undefined
  const actions = (
    <div data-sheet-bar={asSheet} className="flex shrink-0 items-center gap-2 px-4 py-3" style={{ borderTop: '1px solid var(--line)' }}>
      {footer}
    </div>
  )
  /* Clear of the home indicator, and on the keys while they are up. */
  const safeArea = phone && <div data-sheet-foot aria-hidden className="shrink-0" />

  if (stage !== undefined) {
    /* One column, in the middle of what can be seen: the stage a band
       across its top, with the window's title and its close in that band,
       and the step under it. Its height is fixed from the first frame, so
       neither the stage nor a step can move an edge. On a phone it is a
       sheet like every other. */
    return createPortal(
      <div data-leaving={leaving || undefined} className="fixed inset-0 z-50">
        <Scrim onPress={leave} />
        <div data-staged-room className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
          {/* Solid, as every window somebody fills in is. */}
          <div
            ref={slides}
            data-dialog-panel
            data-staged
            data-sheet={asSheet}
            className="pointer-events-auto relative flex w-[440px] overflow-hidden"
            style={
              phone
                ? undefined
                : {
                    background: 'var(--staged-ground)',
                    borderRadius: 'var(--r-panel)',
                    boxShadow: 'var(--dialog-shadow), 0 0 0 1px var(--dialog-edge)',
                    height: 'var(--staged-h)',
                  }
            }
          >
            <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId} className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div data-stage-pane className="relative flex shrink-0 flex-col bg-[var(--staged-group)]">
                {/* The tabs, or the title, in the middle of the band's top,
                    on the stage's axis; the close on the right, out of it.
                    The close's room is kept on both sides while the middle
                    has room for it, and only on its own side when a long
                    language needs the rest: the side columns share what is
                    left, the close's never less than its width. */}
                <div
                  ref={headRef}
                  data-stage-head
                  className="relative grid h-12 shrink-0 grid-cols-[minmax(4px,1fr)_minmax(0,auto)_minmax(44px,1fr)] items-center text-sm"
                >
                  <div className="col-start-2 flex min-w-0 justify-center">
                    {head ?? (
                      <span className="truncate text-md font-semibold text-ink" style={{ letterSpacing: 'var(--track-body)' }}>
                        {title}
                      </span>
                    )}
                  </div>
                  <button
                    data-control
                    data-sheet-close
                    data-testid="dialog-close"
                    aria-label={BAR.close}
                    onClick={leave}
                    className="absolute top-2 right-2 flex size-8 items-center justify-center text-ink-3"
                    style={{ borderRadius: 'var(--r-row)' }}
                  >
                    <Icon name="plus" size={14} style={{ transform: 'rotate(45deg)' }} />
                  </button>
                </div>
                <div data-stage-band className="relative flex h-35 items-start overflow-hidden sm:h-51">
                  {stage}
                </div>
              </div>
              <div data-staged-body className="min-h-0 flex-1 overflow-y-auto" style={{ scrollbarGutter: 'stable' }}>
                {children}
              </div>
              {actions}
              {safeArea}
            </div>
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div
      data-leaving={leaving || undefined}
      className={`fixed inset-0 z-50 flex justify-center ${phone ? 'items-end' : `items-start ${large ? 'pt-[var(--dialog-top)]' : 'pt-[14vh]'}`}`}
    >
      <Scrim onPress={leave} />
      {/* Solid, not glass. Making a task, a project or a conversation is
          a form somebody fills in, and the page swimming through it behind
          the fields was something to read past rather than a sense of
          place — we asked for it gone. The scrim still dims what
          is behind; the panel is opaque. */}
      <div
        ref={slides}
        data-dialog-panel
        data-sheet={asSheet}
        className={`relative flex flex-col overflow-hidden ${large ? 'w-[min(800px,94vw)]' : 'w-[min(600px,94vw)]'}`}
        style={
          phone
            ? undefined
            : {
                background: 'var(--surface)',
                borderRadius: 'var(--r-panel)',
                boxShadow: 'var(--dialog-shadow), 0 0 0 1px var(--dialog-edge)',
                /* The ground the open task is on — the work's sheet — since this
             is that screen before it exists. */
                /*
                 * Never taller than what can be seen: `--app-h`, which a phone's
                 * keyboard takes its share of, and not `dvh`, which it does not.
                 * At 88dvh a task being written on a phone ran on behind the
                 * keys, its body had nothing left to scroll, and a finger trying
                 * to reach the words below moved the page instead — which is
                 * held at its top while the keyboard is up, so it shook back.
                 * With the keys up a large window also ends clear of
                 * the writing dock on them, `--keys-dock`.
                 */
                ...(large
                  ? {
                      height: 'min(720px, 88dvh, calc(var(--app-h) - var(--dialog-top) - 8px - var(--keys-dock)))',
                      background: 'var(--chrome)',
                    }
                  : /* Never taller than the screen below where it opens: what is
                 in it scrolls, and the footer's buttons stay in reach. A
                 window inviting people onto forty projects stood with its
                 Send under the fold. */
                    {
                      maxHeight: 'min(calc(100dvh - 14vh - 16px), calc(var(--app-h) - 14vh - 16px))',
                      ...(onWork ? { background: 'var(--chrome)' } : {}),
                    }),
              }
        }
      >
        <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId} className="flex min-h-0 flex-1 flex-col">
          <div className={`flex items-center gap-2 px-4 pt-4 text-sm ${large ? 'pb-2' : 'pb-1'}`}>
            {head ?? (
              <span className="text-md font-semibold text-ink" style={{ letterSpacing: 'var(--track-body)' }}>
                {title}
              </span>
            )}
            <button
              data-control
              data-sheet-close
              data-testid="dialog-close"
              aria-label={BAR.close}
              onClick={leave}
              className="ml-auto flex size-6 items-center justify-center max-sm:-mr-2 max-sm:size-9 text-ink-3"
              style={{ borderRadius: 'var(--r-row)' }}
            >
              <Icon name="plus" size={14} style={{ transform: 'rotate(45deg)' }} />
            </button>
          </div>
          {large ? children : <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>}
          {footer !== undefined && actions}
          {safeArea}
        </div>
      </div>
    </div>,
    document.body,
  )
}
