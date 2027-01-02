import { desktopBridge } from './desktopBridge.js'
import { api, stored } from './api.js'
import { onHeard } from './live.js'

type Preferences = { notifications: boolean; badge: boolean }
type Desktop = {
  platform?: unknown
  bundled?: boolean
  preferences(): Promise<Preferences>
  notifications(on: boolean): Promise<boolean>
  badgeEnabled(on: boolean): Promise<boolean>
  notify(value: Record<string, unknown>): void
  badge(count: number): void
  onOpen(callback: (path: string) => void): () => void
  onPreferences(callback: () => void): () => void
}
export function desktop(): Desktop | null {
  if (typeof window === 'undefined') return null
  const native = desktopBridge() as Desktop | undefined
  return native?.preferences ? native : null
}
const registrationKey = () => {
  const s = stored()
  return s?.workspace_id ? `recipe-room:desktop-push:${s.actor_id}:${s.workspace_id}` : null
}
let changing: Promise<unknown> = Promise.resolve()
export function desktopPush(on: boolean): Promise<'on' | 'off'> {
  const next = changing.catch(() => {}).then(() => changePush(on))
  changing = next
  return next
}
async function changePush(on: boolean): Promise<'on' | 'off'> {
  const native = desktop()
  const key = registrationKey()
  if (!native || !key) return 'off'
  if (on) {
    const devices = await api<{ devices: { id: string }[] }>('/push')
    const id = localStorage.getItem(key)
    if (id && devices.devices.some((row) => row.id === id)) {
      await native.notifications(true)
      return 'on'
    }
    const row = await api<{ id: string }>('/push', { method: 'POST', body: JSON.stringify({ desktop: true, said: 'Recipe Room desktop' }) })
    localStorage.setItem(key, row.id)
    await native.notifications(true)
  } else {
    const id = localStorage.getItem(key)
    if (id) await api(`/push/${encodeURIComponent(id)}`, { method: 'DELETE' })
    localStorage.removeItem(key)
    await native.notifications(false)
  }
  return on ? 'on' : 'off'
}

/** One signed-in shell owns one desktop subscription and uses its existing
 * /ws/me stream. The native process receives only display words and a path. */
export function startDesktop(): () => void {
  const native = desktop()
  if (!native) return () => {}
  let stopped = false
  const sync = () =>
    void native
      .preferences()
      .then((p) => {
        if (!stopped) return desktopPush(p.notifications)
      })
      .catch(() => {})
  sync()
  const stopPreferences = native.onPreferences(sync)
  const stopWords = onHeard((kind, payload) => {
    if (kind === 'push' && payload && payload.workspace_id === stored()?.workspace_id) {
      if (typeof payload.unread === 'number') native.badge(payload.unread)
      native.notify(payload)
    }
  })
  return () => {
    stopped = true
    stopPreferences()
    stopWords()
    native.badge(0)
  }
}

/** Paths arrive without reloading the renderer or discarding a composer. */
export function openDesktopLinks(): void {
  desktop()?.onOpen((path) => {
    const u = new URL(path, location.origin)
    if (u.origin !== location.origin) return
    history.pushState(null, '', u.pathname + u.search + u.hash)
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}
