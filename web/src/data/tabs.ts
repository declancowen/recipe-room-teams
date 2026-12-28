import { useSyncExternalStore } from 'react'
import { format, openHere, parse } from './route.js'
import { titleNow } from './title.js'

/**
 * The tabs across the top of the window — `docs/specs/window-tabs.md`.
 *
 * A tab is an address and the name it had when it was last read; the page
 * draws one of them at a time. The history is the window's own: every step
 * in it is stamped with the tab it was made in, so Back returns to the tab
 * as well as to the place.
 */
// ponytail: one page behind every tab, so a tab comes back at its address and
// not at its scroll. Keep a screen alive per tab if that is ever missed.
export type Tab = { id: string; path: string; title: string }
type Open = { tabs: Tab[]; on: string }

const heard = new Set<() => void>()
let open: Open | null = null
let key = ''

const here = (): string => {
  const u = new URL(location.href)
  u.searchParams.delete('beside')
  /* The desktop's default launch opens `/` before the shell settles it on
     the workspace's address. Match that same place in the saved tabs now,
     so each fresh native window does not add another My Tasks tab. */
  return u.pathname === '/' ? format(parse(u.href)) : u.pathname + u.search
}
const made = (path: string, title: string): Tab => ({ id: Math.random().toString(36).slice(2, 10), path, title })
const stampOf = (): string | undefined => (history.state as { tab?: string } | null)?.tab

function read(from: Storage): Open | null {
  try {
    const was = JSON.parse(from.getItem(key) ?? 'null') as Open | null
    return was?.tabs?.length && was.tabs.every((t) => t.id && t.path?.startsWith('/')) ? was : null
  } catch {
    return null
  }
}

function set(next: Open): void {
  open = next
  try {
    const said = JSON.stringify(next)
    /* This window's across a reload, and the last window's for the next one. */
    sessionStorage.setItem(key, said)
    localStorage.setItem(key, said)
  } catch {
    /* No storage: the tabs last as long as the page. */
  }
  for (const say of heard) say()
}

/** The tabs of the person signed in: this window's, else the last window's, with the address asked for in front. */
export function startTabs(actorId: string): void {
  if (key === `tabs:${actorId}` && open) return
  key = `tabs:${actorId}`
  const was = read(sessionStorage) ?? read(localStorage)
  const at = here()
  const stamped = was?.tabs.find((t) => t.id === stampOf())
  const same = was?.tabs.find((t) => t.path === at)
  const front = stamped ?? same ?? made(at, titleNow())
  set({ tabs: was ? (was.tabs.includes(front) ? was.tabs : [...was.tabs, front]) : [front], on: front.id })
  follow(true)
}

/**
 * The address moved, or the window was `named`: the tab in front keeps up
 * with it, or the tab a step back was made in comes to the front. The name
 * is read only when it is said, which is after the move it is about.
 */
export function follow(named = false): void {
  if (!open) return
  const stamped = stampOf()
  const on = open.tabs.some((t) => t.id === stamped) ? stamped! : open.on
  if (stamped !== on) history.replaceState({ ...(history.state as object | null), tab: on }, '')
  const path = here()
  const now = open.tabs.find((t) => t.id === on)!
  const title = named ? titleNow() : now.title
  if (on === open.on && now.path === path && now.title === title) return
  set({ on, tabs: open.tabs.map((t) => (t.id === on ? { ...t, path, title } : t)) })
}

export function pickTab(id: string): void {
  const to = open?.tabs.find((t) => t.id === id)
  if (!open || !to || id === open.on) return
  set({ ...open, on: id })
  /* Another workspace's is a new session, which is a page load. */
  if (!openHere(to.path)) return location.assign(to.path)
  /* The step into a tab is not one a screen's own close may step back over. */
  history.replaceState({ tab: id }, '')
}

/** A tab behind the one in front, as a browser opens one; `show` brings it forward. */
export function openTab(path: string, title: string, show = false): void {
  if (!open) return
  const next = made(path, title)
  const at = open.tabs.findIndex((t) => t.id === open!.on) + 1
  set({ ...open, tabs: show ? [...open.tabs, next] : open.tabs.toSpliced(at, 0, next) })
  if (show) pickTab(next.id)
}

export const newTab = (title: string): void => openTab(format({ view: 'my' }), title, true)

/** Closed, with the one after it brought forward. False for the last one, which stays. */
export function closeTab(id: string): boolean {
  if (!open || open.tabs.length < 2) return false
  const at = open.tabs.findIndex((t) => t.id === id)
  if (at < 0) return false
  const tabs = open.tabs.toSpliced(at, 1)
  if (id === open.on) pickTab((tabs[at] ?? tabs[at - 1])!.id)
  set({ ...open, tabs })
  return true
}

/** Carried to another's place in the row. */
export function moveTab(id: string, over: string): void {
  if (!open || id === over) return
  const from = open.tabs.findIndex((t) => t.id === id)
  const to = open.tabs.findIndex((t) => t.id === over)
  if (from < 0 || to < 0) return
  set({ ...open, tabs: open.tabs.toSpliced(from, 1).toSpliced(to, 0, open.tabs[from]!) })
}

/** The tab `by` places along, round the ends. */
export function stepTab(by: number): void {
  if (!open) return
  const at = open.tabs.findIndex((t) => t.id === open!.on)
  pickTab(open.tabs[(at + by + open.tabs.length) % open.tabs.length]!.id)
}

const hear = (say: () => void) => {
  heard.add(say)
  return () => void heard.delete(say)
}
export const useTabs = (): Open | null =>
  useSyncExternalStore(
    hear,
    () => open,
    () => null,
  )
