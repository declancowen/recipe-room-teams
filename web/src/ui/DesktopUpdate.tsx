import { useEffect, useRef } from 'react'
import { desktopBridge } from '../data/desktopBridge.js'
import { checkUpdates, closeUpdates, openUpdates, restartToUpdate, useUpdate, type Update } from '../data/updates.js'
import { UPDATES as W } from '../words/desktop.js'
import { Icon } from './glyphs.jsx'
import { Button, Dialog } from './kit.jsx'

/*
 * An update of the desktop app, said in the app's own hand. A check made in
 * the background says nothing until there is something to download: then a
 * bar at the sidebar's foot, and when it is ready a button there that stays
 * until the app is restarted. The window is for somebody who asked — the
 * app's menu, or a press on the bar — and shutting it loses nothing.
 */

/** What is happening and what to know about it, as the window says it. */
function saying({ state, version, failedAt, stayed }: Update): [string, string] {
  const v = version ?? ''
  switch (state) {
    case 'current': {
      const mine = desktopBridge()?.version
      return [W.current, typeof mine === 'string' ? W.currentSays(mine) : '']
    }
    case 'available':
      return [W.available(v), W.availableSays]
    case 'downloading':
      return [W.downloading(v), W.downloadingSays]
    case 'ready':
      return stayed ? [W.stayed, W.stayedSays] : [W.ready(v), W.readySays]
    case 'verifying':
      return [W.verifying(v), W.verifyingSays]
    case 'restarting':
      return [W.restarting, W.restartingSays]
    case 'unsigned':
      return [W.unsigned, W.unsignedSays]
    case 'failed':
      return [W.failed[failedAt ?? 'check'], W.failedSays[failedAt ?? 'check']]
    default:
      return [W.checking, W.checkingSays]
  }
}

/** How far it is, or, before there is a number, a strip that travels. */
function Progress({ said, percent }: { said: string; percent: number | null }) {
  return (
    <span
      role="progressbar"
      aria-label={said}
      aria-valuemin={0}
      aria-valuemax={100}
      {...(percent === null ? {} : { 'aria-valuenow': percent })}
      className="relative block h-1 w-full overflow-hidden rounded-full bg-track"
    >
      {percent === null ? (
        <span className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-accent opacity-60 motion-safe:animate-[import-wait_1.2s_ease-in-out_infinite]" />
      ) : (
        <span
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-accent transition-transform duration-[250ms] ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      )}
    </span>
  )
}

const inBar = (state: Update['state']) => ['available', 'downloading', 'ready', 'verifying', 'restarting'].includes(state)

/** The bar itself: how far the download is, then the button that stays. */
function UpdateBar({ update }: { update: Update }) {
  const [said] = saying(update)
  const { state, percent } = update
  return (
    <section
      data-testid="update-bar"
      data-state={state}
      aria-label={said}
      className="flex flex-col gap-2 rounded-xl bg-surface p-3"
      style={{ boxShadow: 'inset 0 0 0 1px var(--line)' }}
    >
      <button
        type="button"
        data-testid="update-open"
        onClick={openUpdates}
        className="flex min-w-0 items-baseline gap-2 text-left text-sm font-medium text-ink"
      >
        <span className="min-w-0 flex-1 truncate">{said}</span>
        {percent !== null && <span className="shrink-0 font-normal tabular-nums text-ink-3">{percent}%</span>}
      </button>
      {state === 'ready' ? (
        <div className="flex">
          <Button tone="primary" data-testid="update-restart" onClick={restartToUpdate}>
            {W.restart}
          </Button>
        </div>
      ) : (
        <Progress said={said} percent={percent} />
      )}
    </section>
  )
}

/** At the sidebar's foot; shut to its glyphs, a glyph that opens the window. */
export function UpdateDock({ shut }: { shut: boolean }) {
  const update = useUpdate()
  if (!inBar(update.state)) return null
  const [said] = saying(update)
  const ready = update.state === 'ready'
  if (shut)
    return (
      <div data-update-dock className="flex shrink-0 justify-center pb-2">
        <button
          type="button"
          data-testid="update-open"
          aria-label={said}
          title={update.percent === null ? said : `${said}, ${update.percent}%`}
          onClick={openUpdates}
          className={`flex size-9 items-center justify-center rounded-[var(--r-row)] transition-transform active:scale-[0.97] ${ready ? 'bg-accent' : 'bg-surface text-ink-2'}`}
          style={ready ? { color: 'var(--on-accent)' } : { boxShadow: 'inset 0 0 0 1px var(--line)' }}
        >
          <Icon name="download" size={18} />
        </button>
      </div>
    )
  return (
    <div data-update-dock className="side-foot shrink-0 px-2 pb-2">
      <UpdateBar update={update} />
    </div>
  )
}

function UpdateWindow({ update }: { update: Update }) {
  const [title, says] = saying(update)
  const { state, percent } = update
  /* The keyboard comes in with the window, to the button that only shuts it,
     goes round its own buttons, and goes back to where it was: the words
     being written. */
  const away = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const was = document.activeElement
    away.current?.focus()
    const round = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      e.preventDefault()
      const all = [...(away.current?.closest('[role="dialog"]')?.querySelectorAll('button') ?? [])].filter((b) => !b.disabled)
      const at = all.indexOf(document.activeElement as HTMLButtonElement)
      all[e.shiftKey ? (at > 0 ? at : all.length) - 1 : (at + 1) % all.length]?.focus()
    }
    window.addEventListener('keydown', round, true)
    return () => {
      window.removeEventListener('keydown', round, true)
      if (was instanceof HTMLElement) was.focus()
    }
  }, [])
  /* A button that was pressed goes with its state, and the keyboard stays. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: looked at once for each state.
  useEffect(() => {
    if (document.activeElement === document.body) away.current?.focus()
  }, [state])
  const busy = state === 'verifying' || state === 'restarting'
  return (
    <Dialog
      title={title}
      testId="update-window"
      onClose={closeUpdates}
      footer={
        <div className="flex flex-1 items-center justify-end gap-2">
          <button
            ref={away}
            type="button"
            data-testid="update-away"
            onClick={closeUpdates}
            className="h-8 rounded-[var(--r-row)] px-3 text-sm font-medium text-ink-2 transition-colors mouse:hover:bg-[var(--hover)] mouse:hover:text-ink"
          >
            {state === 'ready' ? W.later : state === 'available' || state === 'downloading' ? W.background : W.close}
          </button>
          {state === 'failed' && (
            <Button tone="primary" data-testid="update-again" onClick={checkUpdates}>
              {W.again}
            </Button>
          )}
          {state === 'ready' && (
            <Button tone="primary" data-testid="update-restart-now" onClick={restartToUpdate}>
              {W.restart}
            </Button>
          )}
        </div>
      }
    >
      {/* One height for every state, so nothing under the pointer moves. */}
      <div data-state={state} className="flex min-h-[84px] flex-col gap-3 px-4 pt-2 pb-4">
        <p role="status" className="text-base leading-5 text-ink-2">
          <span className="sr-only">{title}. </span>
          {says}
        </p>
        {(state === 'checking' || state === 'available' || state === 'downloading' || busy) && (
          <div className="flex items-center gap-3">
            <Progress said={title} percent={percent} />
            {percent !== null && <span className="w-9 shrink-0 text-right text-sm tabular-nums text-ink-3">{percent}%</span>}
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** Once, over every page of the desktop app — `main.tsx`. */
export function DesktopUpdate() {
  const update = useUpdate()
  return (
    <>
      {inBar(update.state) && (
        <div data-update-float className="fixed bottom-[calc(var(--foot)+8px)] left-2 z-40 w-60">
          <UpdateBar update={update} />
        </div>
      )}
      {update.open && <UpdateWindow update={update} />}
    </>
  )
}
