import { useEffect, useRef, useState } from 'react'
import { format, parse, type Route } from '../data/route.js'
import { closeTab, follow, moveTab, newTab, openTab, pickTab, startTabs, stepTab, type Tab, useTabs } from '../data/tabs.js'
import { onTitle } from '../data/title.js'
import { PLACES } from '../data/words.js'
import { TOP_BAR as W } from '../words/topBar.js'
import { Glass } from './Glass.jsx'
import { Icon, type IconName } from './glyphs.jsx'
import { type Marked, markOf, ProjectMark } from './icons.jsx'
import { inWindow, Over, SIDE_TRAVEL, SIDE_WIDTH } from './kit.jsx'

/** What the desktop app's window hands the page — `desktop/README.md`. */
type Shell = {
  onCommand?: (cb: (name: string) => void) => () => void
  closeWindow?: () => void
}
const shell = (): Shell | undefined => (window as Window & { tuffDesktop?: Shell }).tuffDesktop

const GLYPH: Partial<Record<Route['view'], IconName>> = {
  my: 'tasks',
  reports: 'chart',
  members: 'people',
  chat: 'bubble',
  settings: 'gear',
  'projects-all': 'folder',
  search: 'search',
  notifications: 'bell',
}

/** On a row that goes somewhere: a right press offers it in a tab, and a middle one opens it there. */
export const tabTo = (to: Route, name: string) => ({ 'data-tab-to': format(to), 'data-tab-name': name })

/** The same, for something in the project that is open. */
export function placeIn(tool: string, objectId: string): Route | null {
  const at = parse(location.href)
  return at.view === 'projects' && at.projectId ? { view: 'projects', projectId: at.projectId, tool, objectId } : null
}
export const tabIn = (tool: string, objectId: string, name: string) => {
  const to = placeIn(tool, objectId)
  return to ? tabTo(to, name) : {}
}

/** The line in a menu a row already has. */
export function OpenInTab({ to, name, onDone }: { to: Route | null; name: string; onDone: () => void }) {
  if (!useTabs() || !to) return null
  return (
    <button
      type="button"
      role="menuitem"
      data-row
      data-testid="open-in-tab"
      onClick={(e) => {
        e.stopPropagation()
        onDone()
        openTab(format(to), name)
      }}
      className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
      style={{ height: 'var(--row-h)' }}
    >
      <Icon name="newTab" size={16} className="text-ink-2" />
      {W.openInNewTab}
    </button>
  )
}

/**
 * What the bar of a wide window begins with: back, forward and the sidebar,
 * over the column, then the tabs and a new one, over the work —
 * `docs/specs/window-tabs.md`. In the desktop app the bar is the title bar,
 * and stands clear of the window's own buttons.
 */
export function WindowTabs({
  route,
  actorId,
  projects,
  shut,
  column = 0,
  moving = false,
  onSidebar,
  onMake,
}: {
  route: Route
  actorId: string
  projects: (Marked & { id: string; name: string })[]
  shut: boolean
  /** The column's width open, for the tabs to begin where the work does; none, and there is no column. */
  column?: number
  /** The column travelling between open and shut, and the tabs with it. */
  moving?: boolean
  /** `key` when a keyboard said it, which is answered without travel. */
  onSidebar: (key?: boolean) => void
  onMake: () => void
}) {
  const open = useTabs()
  const [menu, setMenu] = useState<{ to: string; name: string; x: number; y: number } | null>(null)
  const carried = useRef<string | null>(null)
  const row = useRef<HTMLDivElement>(null)
  /** A tab just closed under a pointer: its room, shutting behind it. */
  const [gone, setGone] = useState<{ id: string; at: number; width: number } | null>(null)

  useEffect(() => {
    startTabs(actorId)
    const moved = () => follow()
    const off = onTitle(() => follow(true))
    window.addEventListener('popstate', moved)
    return () => {
      off()
      window.removeEventListener('popstate', moved)
    }
  }, [actorId])
  // biome-ignore lint/correctness/useExhaustiveDependencies: asked again whenever the place moves
  useEffect(() => follow(), [route])
  const on = open?.on
  /* The whole tab, its close button with it. */
  const reveal = () =>
    void row.current?.querySelector('[data-tab]:has([aria-current])')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  // biome-ignore lint/correctness/useExhaustiveDependencies: the tab in front is looked for whenever it is another one
  useEffect(() => {
    reveal()
    /* From here on a tab that comes opens its own width; the ones the window
       came with are simply there — `[data-tabs-live]` in the theme. */
    row.current?.setAttribute('data-tabs-live', '')
  }, [on])

  /* The desktop app's menu and its keys. */
  const doors = useRef({ onSidebar, onMake, open })
  doors.current = { onSidebar, onMake, open }
  useEffect(
    () =>
      shell()?.onCommand?.((name) => {
        const { open, onSidebar, onMake } = doors.current
        const nth = /^tab-([1-8])$/.exec(name)
        if (name === 'new-tab') newTab(PLACES.myTasks)
        else if (name === 'close-tab') {
          if (!open || !closeTab(open.on)) shell()?.closeWindow?.()
        } else if (name === 'next-tab') stepTab(1)
        else if (name === 'previous-tab') stepTab(-1)
        else if (name === 'tab-last') pickTab(open?.tabs.at(-1)?.id ?? '')
        else if (nth) pickTab(open?.tabs[Number(nth[1]) - 1]?.id ?? '')
        else if (name === 'back') history.back()
        else if (name === 'forward') history.forward()
        else if (name === 'toggle-sidebar') onSidebar()
        else if (name === 'new-task') onMake()
      }),
    [],
  )

  /* A right press or a middle one on a row that goes somewhere, wherever it
     is drawn; a row with a menu of its own has answered already. */
  useEffect(() => {
    const at = (e: MouseEvent) => {
      const t = e.target as Element | null
      if (e.defaultPrevented || t?.closest?.('input, textarea, [contenteditable="true"], a[href]')) return null
      return t?.closest?.<HTMLElement>('[data-tab-to]') ?? null
    }
    const right = (e: MouseEvent) => {
      const it = at(e)
      if (!it) return
      e.preventDefault()
      setMenu({ to: it.dataset.tabTo!, name: it.dataset.tabName ?? '', x: e.clientX, y: e.clientY })
    }
    const middle = (e: MouseEvent) => {
      const it = e.button === 1 ? at(e) : null
      if (!it) return
      e.preventDefault()
      openTab(it.dataset.tabTo!, it.dataset.tabName ?? '')
    }
    document.addEventListener('contextmenu', right)
    document.addEventListener('auxclick', middle)
    return () => {
      document.removeEventListener('contextmenu', right)
      document.removeEventListener('auxclick', middle)
    }
  }, [])
  useEffect(() => {
    if (!menu) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), setMenu(null))
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [menu])

  if (!open) return <div className="flex-1" />
  const shutTab = (t: Tab, e: React.MouseEvent) => {
    const at = open.tabs.indexOf(t)
    const width = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-tab]')?.offsetWidth ?? 0
    /* A keyboard's press is answered at once. */
    if (closeTab(t.id) && e.detail > 0) setGone({ id: t.id, at, width })
  }
  const steps = (window as Window & { navigation?: { canGoBack: boolean; canGoForward: boolean } }).navigation
  const press =
    'flex size-7 shrink-0 items-center justify-center rounded-[var(--r-row)] text-ink-2 mouse:hover:text-ink disabled:opacity-40'
  const tabs = open.tabs.map((t) => {
    const front = t.id === open.on
    const place = parse(t.path)
    const project = place.view === 'projects' ? projects.find((p) => p.id === place.projectId) : undefined
    return (
      <div
        key={t.id}
        data-tab
        draggable
        onDragStart={(e) => {
          carried.current = t.id
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => {
          if (!carried.current) return
          e.preventDefault()
          moveTab(carried.current, t.id)
        }}
        onDragEnd={() => {
          carried.current = null
        }}
        onAuxClick={(e) => e.button === 1 && shutTab(t, e)}
        className={`group/tab relative flex h-7 w-[200px] min-w-[72px] items-center rounded-[var(--r-row)] transition-colors ${
          front ? 'text-ink' : 'text-ink-2 mouse:hover:bg-[var(--n-3)] mouse:hover:text-ink'
        }`}
        style={front ? { background: 'var(--side-on)', boxShadow: 'var(--side-on-shadow)' } : undefined}
      >
        <button
          type="button"
          data-testid="tab"
          aria-current={front ? 'page' : undefined}
          title={t.title}
          onClick={() => pickTab(t.id)}
          className={`flex h-full min-w-0 flex-1 items-center gap-2 pl-2 text-left text-sm active:scale-100 ${front ? 'font-medium' : ''}`}
        >
          {project ? (
            <ProjectMark {...markOf(project)} size={16} />
          ) : (
            <Icon name={GLYPH[place.view] ?? 'doc'} size={14} className="mx-px text-ink-3" />
          )}
          <span className="min-w-0 flex-1 truncate">{t.title}</span>
        </button>
        {open.tabs.length > 1 && (
          <button
            type="button"
            data-testid="close-tab"
            aria-label={`${W.closeTab}: ${t.title}`}
            onClick={(e) => shutTab(t, e)}
            className={`mr-1 flex size-5 shrink-0 items-center justify-center rounded-[var(--r-tile)] text-ink-3 mouse:hover:bg-[var(--badge)] mouse:hover:text-ink ${
              front ? '' : 'opacity-0 group-hover/tab:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <Icon name="close" size={12} />
          </button>
        )}
      </div>
    )
  })
  if (gone)
    tabs.splice(
      gone.at,
      0,
      <span
        key={`gone-${gone.id}`}
        data-tab-gone
        aria-hidden
        onAnimationEnd={() => setGone(null)}
        className="h-7 shrink-0"
        style={{ width: gone.width }}
      />,
    )
  return (
    <nav aria-label={W.tabs} className="flex min-w-0 flex-1 items-center gap-1">
      <div
        className="flex shrink-0 items-center gap-1"
        style={
          {
            /* The column's own width on its way, and never less than what
               stands here: the tabs keep to the column's edge until it goes
               in under these. */
            '--side-w': `${column}px`,
            '--shut': shut ? 1 : 0,
            width: column ? `calc(${SIDE_WIDTH} - var(--strip-l))` : 'auto',
            minWidth: 'max-content',
            transition: moving ? SIDE_TRAVEL : undefined,
          } as React.CSSProperties
        }
      >
        <button
          type="button"
          data-control
          data-testid="tabs-back"
          aria-label={W.back}
          title={W.back}
          disabled={steps?.canGoBack === false}
          onClick={() => history.back()}
          className={press}
        >
          <Icon name="arrowL" size={16} />
        </button>
        <button
          type="button"
          data-control
          data-testid="tabs-forward"
          aria-label={W.forward}
          title={W.forward}
          disabled={steps?.canGoForward === false}
          onClick={() => history.forward()}
          className={press}
        >
          <Icon name="arrowL" size={16} style={{ transform: 'scaleX(-1)' }} />
        </button>
        <button
          type="button"
          data-control
          data-testid="tabs-sidebar"
          aria-label={W.sidebar}
          aria-expanded={!shut}
          title={W.sidebar}
          onClick={(e) => onSidebar(e.detail === 0)}
          className={press}
        >
          <Icon name="panel" size={16} />
        </button>
      </div>
      <div
        ref={row}
        /* Again once a tab that came is as wide as it will be. */
        onTransitionEnd={(e) => e.propertyName === 'width' && reveal()}
        className="ml-1 flex min-w-0 items-center gap-1 overflow-x-auto p-px [scrollbar-width:none]"
      >
        {tabs}
      </div>
      <button
        type="button"
        data-control
        data-testid="new-tab"
        aria-label={W.newTab}
        title={W.newTab}
        onClick={() => newTab(PLACES.myTasks)}
        className={press}
      >
        <Icon name="plusThin" size={16} />
      </button>
      {/* At the far end, by the bar's own glyphs, and only the empty middle
          gives them their room: nothing else moves when they come. */}
      {open.tabs.length > 1 && (
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {(
            [
              [-1, 'chevL', W.previousTab, 'previous-tab'],
              [1, 'chevR', W.nextTab, 'next-tab'],
            ] as const
          ).map(([by, icon, said, testId]) => (
            <button
              key={testId}
              type="button"
              data-control
              data-testid={testId}
              aria-label={said}
              title={said}
              onClick={() => stepTab(by)}
              className="flex size-8 shrink-0 items-center justify-center rounded-[var(--r-row)] text-ink-2 transition-colors hover:text-ink"
            >
              <Icon name={icon} size={16} />
            </button>
          ))}
        </div>
      )}
      {menu && <Over onClose={() => setMenu(null)} />}
      {menu && (
        <div
          data-over
          role="menu"
          ref={(el) => {
            if (!el) return
            el.style.top = `${Math.max(8, Math.min(menu.y, window.innerHeight - el.offsetHeight - 8))}px`
          }}
          className="fixed z-40"
          style={{ left: inWindow(menu.x, 200), top: menu.y, width: 200 }}
        >
          <Glass data-menu radius={10} className="overflow-hidden py-1">
            <button
              type="button"
              role="menuitem"
              data-row
              data-testid="open-in-tab"
              autoFocus
              onClick={() => {
                setMenu(null)
                openTab(menu.to, menu.name)
              }}
              className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
              style={{ height: 'var(--row-h)' }}
            >
              <Icon name="newTab" size={16} className="text-ink-2" />
              {W.openInNewTab}
            </button>
          </Glass>
        </div>
      )}
    </nav>
  )
}
