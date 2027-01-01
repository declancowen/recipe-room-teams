import { desktopBridge } from './desktopBridge.js'
import type { Session } from './api.js'

export type DesktopProvider = 'google' | 'apple' | 'github' | 'oidc'
type Result = { ok: true; session: Session } | { ok: false; reason: string }
type Started = { ok: true; attempt: string; code: string } | { ok: false; reason: string; status?: number }
export type DesktopAuth = {
  start(provider: DesktopProvider, headers: Record<string, string>, invite?: string): Promise<Started>
  link(
    provider: DesktopProvider,
    access: string,
    proof: { password?: string; code?: string },
    headers: Record<string, string>,
  ): Promise<Started>
  waitLink(attempt: string): Promise<{ ok: true; linked: true } | { ok: false; reason: string; status?: number }>
  wait(attempt: string): Promise<Result>
  code(attempt: string, code: string): Promise<Result>
  cancel(): void
}
export const desktopAuth = (): DesktopAuth | null => (typeof window === 'undefined' ? null : (desktopBridge()?.auth ?? null))
