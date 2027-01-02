import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DesktopSignIn, returnFrom } from '../src/signin.js'

const origin = 'https://app.example.invalid'
const ticket = `hof_${'a'.repeat(43)}`
const back = `reciperoom-desktop://signin?handoff=${ticket}`
const session = { access_token: 'access', refresh_token: 'refresh', actor_id: 'actor', workspace_id: 'workspace' }
const response = (status, body) => new Response(JSON.stringify(body), { status })

test('the private display-code function matches the published server vector', async () => {
  // Expose only in a disposable module, keeping the production API private.
  const source = readFileSync(new URL('../src/signin.js', import.meta.url), 'utf8')
  const fixture = await import(`data:text/javascript;base64,${Buffer.from(source + '\nexport { codeOf }\n').toString('base64')}`)
  assert.equal(fixture.codeOf('Pa1NQwpeSjYoIJqLyfinxhCcEJk_v3T641mLcJH12u0'), 'V2Y-8WE')
})
function fixture(request = async () => response(200, session), extra = {}) {
  const opened = [],
    requests = []
  const auth = new DesktopSignIn({
    origin,
    open: async (url) => opened.push(url),
    request: async (url, init) => {
      requests.push({ url, ...init, body: JSON.parse(init.body) })
      return request(url, init)
    },
    ...extra,
  })
  return { auth, opened, requests }
}

test('native return parsing admits only the fixed route and one well-formed ticket', () => {
  assert.deepEqual(returnFrom(back), { kind: 'signin', ticket })
  for (const u of [
    'bad',
    'javascript:alert(1)',
    back.replace('signin', 'attacker.invalid'),
    back.replace('reciperoom-desktop:', 'https:'),
    `${back}&next=https://evil.invalid`,
    `${back}&handoff=${ticket}`,
    `${back}#x`,
    back.replace('//signin', '//u:p@signin'),
    back.replace('//signin', '//signin:99'),
    back.replace('//signin', '//signin/path'),
    back.replace('hof_', 'lkd_'),
  ]) {
    assert.equal(returnFrom(u), null, u)
  }
})

test('browser start carries only the challenge; native exchange carries the verifier and safe device headers', async () => {
  const f = fixture()
  const start = await f.auth.start('google', {
    'x-device': 'device-id',
    'x-device-key': 'd'.repeat(43),
    origin: 'https://evil.invalid',
    authorization: 'Bearer forbidden',
  })
  assert.equal(start.ok, true)
  const url = new URL(f.opened[0])
  assert.equal(url.origin, origin)
  assert.equal(url.pathname, '/auth/oauth/google/start')
  assert.equal(url.searchParams.get('app_client'), 'desktop')
  assert.match(start.code, /^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$/)
  const wait = f.auth.wait(start.attempt)
  assert.equal(await f.auth.receive(back), true)
  assert.deepEqual(await wait, { ok: true, session })
  const r = f.requests[0]
  assert.equal(r.url, `${origin}/auth/oauth/exchange`)
  assert.equal(r.redirect, 'error')
  assert.equal(r.headers.origin, undefined)
  assert.equal(r.headers.authorization, undefined)
  assert.equal(r.headers['x-device-key'], 'd'.repeat(43))
  assert.equal(r.body.nowhere, true)
  assert.equal(createHash('sha256').update(r.body.verifier).digest('base64url'), url.searchParams.get('app_challenge'))
  assert.equal(url.searchParams.has('verifier'), false)
  assert.equal(await f.auth.receive(back), false, 'completed tickets are not accepted again')
})

test('a callback completed before the renderer waits is delivered once to its attempt', async () => {
  const f = fixture()
  const start = await f.auth.start('google')
  await f.auth.receive(back)
  assert.deepEqual(await f.auth.wait('another-attempt'), { ok: false, reason: 'cancelled' })
  assert.deepEqual(await f.auth.wait(start.attempt), { ok: true, session })
  assert.deepEqual(await f.auth.wait(start.attempt), { ok: false, reason: 'cancelled' })
})

test('cancel and a new start discard an unread completed reply', async () => {
  const f = fixture()
  const first = await f.auth.start('google')
  await f.auth.receive(back)
  f.auth.cancel()
  assert.deepEqual(await f.auth.wait(first.attempt), { ok: false, reason: 'cancelled' })
  const second = await f.auth.start('google')
  await f.auth.receive(back)
  await f.auth.start('apple')
  assert.deepEqual(await f.auth.wait(second.attempt), { ok: false, reason: 'cancelled' })
  f.auth.cancel()
})

test('a fast callback can finish before opening the browser is acknowledged', async () => {
  let acknowledge
  const f = fixture(undefined, { open: () => new Promise((done) => { acknowledge = done }) })
  const begun = f.auth.start('google')
  await f.auth.receive(back)
  acknowledge()
  const start = await begun
  assert.equal(start.ok, true)
  assert.deepEqual(await f.auth.wait(start.attempt), { ok: true, session })
})

test('an unread completed reply expires', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture()
  const start = await f.auth.start('google')
  await f.auth.receive(back)
  context.mock.timers.tick(60_001)
  assert.deepEqual(await f.auth.wait(start.attempt), { ok: false, reason: 'cancelled' })
})

test('MFA stays in the app and accepts retries and recovery codes through the same bound ticket', async () => {
  const f = fixture(async (_url, init) =>
    JSON.parse(init.body).totp === 'recovery-code'
      ? response(200, { ...session, workspace_id: null, nowhere: true })
      : response(401, { error: { code: 'totp_required' } }),
  )
  const start = await f.auth.start('google')
  const wait = f.auth.wait(start.attempt)
  await f.auth.receive(back)
  assert.deepEqual(await wait, { ok: false, reason: 'totp_required' })
  assert.deepEqual(await f.auth.code(start.attempt, 'wrong'), { ok: false, reason: 'totp_required' })
  const done = await f.auth.code(start.attempt, 'recovery-code')
  assert.equal(done.ok, true)
  assert.equal(done.session.workspace_id, null)
  assert.equal(new Set(f.requests.map((r) => r.body.verifier)).size, 1)
  assert.equal(new Set(f.requests.map((r) => r.body.handoff)).size, 1)
})

test('cancel, timeout, concurrent starts and unsolicited callbacks cannot install a session', async () => {
  const f = fixture()
  assert.equal(await f.auth.receive(back), false)
  assert.equal((await f.auth.start('google')).ok, true)
  assert.deepEqual(await f.auth.start('apple'), { ok: false, reason: 'busy' })
  f.auth.cancel()
  assert.equal(await f.auth.receive(back), false)
  assert.equal(f.requests.length, 0)
  const expired = fixture(undefined, { timeout: 5 })
  const start = await expired.auth.start('google')
  const wait = expired.auth.wait(start.attempt)
  await new Promise((done) => setTimeout(done, 15))
  assert.deepEqual(await wait, { ok: false, reason: 'expired' })
  assert.equal(await expired.auth.receive(back), false)
})

test('an exchange cancelled in flight never returns its session, and redirect/network/server failures end the attempt', async () => {
  let answer
  const f = fixture(
    () =>
      new Promise((done) => {
        answer = done
      }),
  )
  const start = await f.auth.start('google')
  const wait = f.auth.wait(start.attempt)
  const received = f.auth.receive(back)
  f.auth.cancel()
  answer(response(200, session))
  await received
  assert.deepEqual(await wait, { ok: false, reason: 'cancelled' })
  for (const request of [
    async () => {
      throw Error('network or redirect')
    },
    async () => response(401, { error: { code: 'unauthorized' } }),
    async () => response(429, { error: { code: 'rate_limited' } }),
    async () => response(200, { access_token: 'incomplete' }),
  ]) {
    const g = fixture(request)
    const begun = await g.auth.start('google')
    const waiting = g.auth.wait(begun.attempt)
    await g.auth.receive(back)
    assert.equal((await waiting).ok, false)
    assert.equal(g.auth.pending, null)
  }
})

test('only offered provider identifiers can build a native URL, and browser-open failures are recoverable', async () => {
  const f = fixture()
  for (const p of ['', '../evil', 'https://evil.invalid', null]) assert.equal((await f.auth.start(p)).ok, false)
  for (const p of ['google', 'apple', 'github', 'oidc']) {
    assert.equal((await f.auth.start(p)).ok, true)
    f.auth.cancel()
  }
  const g = fixture(undefined, {
    open: async () => {
      throw Error('browser unavailable')
    },
  })
  assert.equal((await g.auth.start('google')).ok, false)
  assert.equal(g.auth.pending, null)
})

test('native sign-in carries only a validated invitation into its fixed provider start', async () => {
  const f = fixture()
  const invite = `inv_${'A'.repeat(43)}`
  assert.equal((await f.auth.start('google', {}, invite)).ok, true)
  assert.equal(new URL(f.opened[0]).searchParams.get('invite'), invite)
  f.auth.cancel()
  for (const bad of ['', 'short', null, {}, 'inv_with?query', 'inv_with/slash', 'x'.repeat(201)]) {
    assert.equal((await f.auth.start('google', {}, bad)).ok, false)
    assert.equal(f.auth.pending, null)
  }
  assert.equal(f.opened.length, 1)
})
