import { test } from 'node:test'
import assert from 'node:assert/strict'
import { securityDue, type ServerVersion } from '../src/data/release.js'

/*
 * The server owner's security update indicator.
 * The server decides
 * what is newer; these are the screen's own decisions about what it was
 * sent.
 */

const v = (over: Partial<ServerVersion> = {}): ServerVersion => ({
  current: '1.2.0',
  commit: 'abc1234',
  check: true,
  latest: null,
  updated: null,
  ...over,
})
const latest = (security: boolean) => ({
  version: '1.3.0',
  url: 'https://github.com/declancowen/tuff/releases/tag/v1.3.0',
  published_at: '2026-11-10T12:00:00Z',
  security,
})

test('the dot is for a security release the server does not run yet, and for nobody without one', () => {
  assert.equal(securityDue(v({ latest: latest(true) })), true)
  assert.equal(securityDue(v({ latest: latest(false) })), false, 'an ordinary release has no security dot')
  assert.equal(securityDue(v()), false, 'nothing newer: the server sends no latest once it runs it')
  assert.equal(securityDue(undefined), false, 'not an owner, or the service: no server at all')
  assert.equal(securityDue(null), false)
})
