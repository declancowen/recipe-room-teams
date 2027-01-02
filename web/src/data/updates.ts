import { useSyncExternalStore } from 'react'
import { desktopBridge } from './desktopBridge.js'

/**
 * Where an update of the desktop app is, as its native side says it —
 * `desktop/src/updates.js`. Nothing in a browser or the phone app, and
 * nothing in an older desktop app, whose bridge says nothing of updates.
 */
const STATES = [
  'idle',
  'unsigned',
  'checking',
  'current',
  'available',
  'downloading',
  'ready',
  'verifying',
  'restarting',
  'failed',
] as const
const PARTS = ['check', 'download', 'install'] as const
export type Update = {
  state: (typeof STATES)[number]
  version: string | null
  /** Whole, 0 to 100, while it downloads. */
  percent: number | null
  /** What went wrong, when something did. */
  failedAt: (typeof PARTS)[number] | null
  /** A restart was asked for and the app stayed open: it is ready still. */
  stayed: boolean
  /** Whether its window is open. */
  open: boolean
}
type Native = {
  state(): Promise<unknown>
  check(): Promise<unknown>
  install(): Promise<unknown>
  onChange(callback: (status: unknown) => void): () => void
  onShow(callback: () => void): () => void
}

const native = (): Native | null => {
  const u = desktopBridge()?.updates as Partial<Native> | undefined
  return u && [u.state, u.check, u.install, u.onChange, u.onShow].every((f) => typeof f === 'function') ? (u as Native) : null
}
export const hasUpdates = (): boolean => native() !== null

let now: Update = { state: 'idle', version: null, percent: null, failedAt: null, stayed: false, open: false }
const heard = new Set<() => void>()
function put(next: Update): void {
  if ((Object.keys(next) as (keyof Update)[]).every((k) => next[k] === now[k])) return
  now = next
  for (const f of heard) f()
}

function take(value: unknown): void {
  const v = value as Record<string, unknown> | null
  const state = STATES.find((s) => s === v?.state)
  /* A word a later app may say and this page does not know. */
  if (!v || !state) return
  /* A restart that was asked for and did not happen says so. */
  const refused = ['failed', 'ready'].includes(state) && ['verifying', 'restarting'].includes(now.state)
  put({
    state,
    version: typeof v.version === 'string' && /^\d+\.\d+\.\d+$/.test(v.version) ? v.version : null,
    percent: typeof v.percent === 'number' && v.percent >= 0 && v.percent <= 100 ? Math.floor(v.percent) : null,
    failedAt: PARTS.find((p) => p === v.failedAt) ?? null,
    stayed: state === 'ready' && (refused || now.stayed),
    open: now.open || refused,
  })
}

/* Heard once, for as long as the page is there. */
let listening = false
export function subscribe(f: () => void): () => void {
  const from = native()
  if (from && !listening) {
    listening = true
    from.onChange(take)
    from.onShow(openUpdates)
    void from
      .state()
      .then(take)
      .catch(() => {})
  }
  heard.add(f)
  return () => heard.delete(f)
}
export const current = (): Update => now
export const useUpdate = (): Update => useSyncExternalStore(subscribe, current)

export const openUpdates = (): void => put({ ...now, open: true })
/** Read and shut: what is left is an update that is ready. */
export const closeUpdates = (): void => put({ ...now, stayed: false, open: false })
export const checkUpdates = (): void =>
  void native()
    ?.check()
    .catch(() => {})
/** The person asked to restart: the only thing that installs. */
export const restartToUpdate = (): void =>
  void native()
    ?.install()
    .catch(() => {})
