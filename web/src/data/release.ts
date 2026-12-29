/*
 * Build metadata for the server owner's security indicator. Release and
 * backup details remain in the server API rather than a customer-facing panel.
 */

import type { ServerVersion } from '@tracker/shared-schema'

export type { ServerVersion }

/**
 * Whether the owner's face carries the red dot: a security release this
 * server does not run yet. The server sends `latest` only while it is
 * newer than what runs, so the dot goes once the server runs that version.
 * Nothing for anybody who is not an owner — they are sent no `server`.
 */
export function securityDue(server: ServerVersion | null | undefined): boolean {
  return server?.latest?.security === true
}
