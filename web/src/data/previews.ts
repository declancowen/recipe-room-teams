import { useSyncExternalStore } from 'react'

/** Shared between a room and its thread, private to the reader on this device. */
const PREFIX = 'previews-hidden:'
const AT_MOST = 300
const byReader = new Map<string, Set<string>>()
const heard = new Set<() => void>()

function hidden(key: string): Set<string> {
  const cached = byReader.get(key)
  if (cached) return cached
  let ids = new Set<string>()
  try {
    ids = new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as string[])
  } catch {
    /* Storage can be unavailable. */
  }
  byReader.set(key, ids)
  return ids
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', ({ key }) => {
    if (key === null) byReader.clear()
    else if (!byReader.delete(key)) return
    for (const said of heard) said()
  })
}

export function hidePreview(reader: string | undefined, id: string, on: boolean): void {
  const key = PREFIX + reader
  const ids = hidden(key)
  ids.delete(id)
  if (on) ids.add(id)
  while (ids.size > AT_MOST) ids.delete(ids.values().next().value!)
  try {
    localStorage.setItem(key, JSON.stringify([...ids]))
  } catch {
    /* Blocked storage: put away until the page is read again. */
  }
  for (const said of heard) said()
}

const hear = (said: () => void) => {
  heard.add(said)
  return () => void heard.delete(said)
}
export const usePreviewHidden = (reader: string | undefined, id: string): boolean =>
  useSyncExternalStore(hear, () => hidden(PREFIX + reader).has(id))
