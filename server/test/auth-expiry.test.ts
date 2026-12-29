import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/http/routes.js'
import { generateToken, hashToken } from '../src/auth/crypto.js'
import { registerUser } from '../src/auth/flows.js'
import { asAuth, asTableOwner, closeDb, makeOwner, stamp } from './helpers.js'

after(closeDb)
const password = 'correct-horse-battery-staple'
const next = 'a-different-password-entirely'
const post = (path: string, body: unknown, access?: string) =>
  app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(access ? { authorization: `Bearer ${access}` } : {}) },
    body: JSON.stringify(body),
  })

test('expired and unknown reset/verification tickets change nothing; validation does not consume a valid reset, which works only once', async () => {
  const email = `expiry-${stamp()}@example.com`
  const me = await registerUser({ email, password, name: 'Expiry', workspace_name: `Expiry ${stamp()}` })
  for (const kind of ['reset', 'verify']) {
    const token = generateToken(kind === 'reset' ? 'rst' : 'ver')
    await asAuth((tx) => tx`select auth_ticket_make(${hashToken(token)}, ${kind}, ${me.actor_id}, ${null}, interval '1 hour')`)
    await asTableOwner()`update auth_ticket set expires_at = now() - interval '1 second' where token_hash = ${hashToken(token)}`
    const path = kind === 'reset' ? '/auth/password/reset' : '/auth/verify'
    assert.equal((await post(path, { token, password: next })).status, 410)
    assert.equal((await post(path, { token: `missing_${stamp()}`, password: next })).status, 410)
    assert.equal((await post('/auth/login', { email, password })).status, 200)
  }
  const token = generateToken('rst')
  await asAuth((tx) => tx`select auth_ticket_make(${hashToken(token)}, 'reset', ${me.actor_id}, ${null}, interval '1 hour')`)
  assert.equal((await post('/auth/password/reset', { token, password: 'short' })).status, 400)
  assert.equal((await post('/auth/password/reset', { token, password: next })).status, 200)
  assert.equal((await post('/auth/password/reset', { token, password: next })).status, 410)
  assert.equal((await post('/auth/login', { email, password })).status, 401)
  assert.equal((await post('/auth/login', { email, password: next })).status, 200)
  assert.equal((await post('/auth/refresh', { refresh_token: me.refresh_token })).status, 401)
})

test('an expired invitation cannot join, can be reissued, and only its replacement joins once', async () => {
  const owner = await makeOwner()
  const made = await post('/api/invites', { role: 'member', rights: [] }, owner.token)
  assert.equal(made.status, 200)
  const invite = (await made.json()) as { id: string; token: string }
  await asTableOwner()`update invite set expires_at = now() - interval '1 second' where id = ${invite.id}`
  const preview = await app.request(`/auth/invite/${invite.token}`)
  assert.equal(((await preview.json()) as { state: string }).state, 'expired')
  const person = { name: 'Late', email: `late-${stamp()}@example.com`, password }
  assert.equal((await post(`/auth/invite/${invite.token}/accept`, person)).status, 404)
  assert.equal((await post(`/auth/invite/inv_missing_${stamp()}/accept`, person)).status, 404)
  const resent = await post(`/api/invites/${invite.id}/resend`, {}, owner.token)
  assert.equal(resent.status, 200)
  const replacement = (await resent.json()) as { token: string }
  assert.equal((await post(`/auth/invite/${invite.token}/accept`, person)).status, 404)
  assert.equal((await post(`/auth/invite/${replacement.token}/accept`, person)).status, 200)
  assert.equal((await post(`/auth/invite/${replacement.token}/accept`, person)).status, 404)
})
