/**
 * What the window's tab says — `docs/specs/window-title.md`.
 *
 * Where you are, the way Linear says it: `Acme rebrand › Tasks`, the room's
 * name, the person. A task open on top says its own handle and title. Two
 * writers, so one store: the shell says the place, the task says itself
 * while it is open, and whichever is more specific wins — set by effects
 * that run child first, the shell's would otherwise overwrite the task's.
 */
let place = ''
let detail: string | null = null
/* What a window with no place to name is called: the product, or a
   branded workspace while it is open. */
let own = 'Recipe Room'

const heard = new Set<() => void>()

function write() {
  document.title = titleNow()
  for (const say of heard) say()
}

/** What the window is called now, for its own tabs — `data/tabs.ts`. */
export const titleNow = (): string => detail ?? (place || own)
export function onTitle(say: () => void): () => void {
  heard.add(say)
  return () => void heard.delete(say)
}

export function setPlace(p: string): void {
  place = p
  write()
}

/** The name in place of a place: a branded workspace's, or null for Recipe Room's — `data/brand.ts`. */
export function setOwnName(name: string | null): void {
  own = name || 'Recipe Room'
  write()
}

export function setDetail(d: string | null): void {
  detail = d
  write()
}
