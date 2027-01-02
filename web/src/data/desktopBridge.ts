import type { DesktopAuth } from './desktopAuth.js'

type DesktopBridge = {
  platform?: unknown
  auth?: DesktopAuth
  onCommand?: (cb: (name: string) => void) => () => void
  closeWindow?: () => void
  version?: unknown
  /** What an update of the app is doing — `data/updates.ts`. */
  updates?: unknown
  setChrome?: (colors: { color: string; ink: string; themeSource?: 'system' | 'light' | 'dark' }) => void
}

/** The installed pre-rename app exposes tuffDesktop; remove this alias only after those builds retire. */
export function desktopBridge(): DesktopBridge | undefined {
  if (typeof window === 'undefined') return undefined
  const native = window as Window & { recipeRoomDesktop?: DesktopBridge; tuffDesktop?: DesktopBridge }
  return native.recipeRoomDesktop ?? native.tuffDesktop
}
