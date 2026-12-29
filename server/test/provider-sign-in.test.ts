import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { SignJWT, exportJWK, exportPKCS8, generateKeyPair } from 'jose'

process.env.GOOGLE_CLIENT_ID = 'local-google-client'
process.env.GOOGLE_CLIENT_SECRET = 'local-google-secret'
process.env.APP_URL = 'https://recipe-room.example'
process.env.APPLE_CLIENT_ID = 'local-apple-client'
process.env.APPLE_TEAM_ID = 'local-team'
process.env.APPLE_KEY_ID = 'local-key'
const apple = await generateKeyPair('ES256', { extractable: true })
process.env.APPLE_PRIVATE_KEY = await exportPKCS8(apple.privateKey)
const keys = await generateKeyPair('RS256')
const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'local-provider', alg: 'RS256', use: 'sig' }
const { app } = await import('../src/http/routes.js')
const { registerUser } = await import('../src/auth/flows.js')
const { closeDb, stamp } = await import('./helpers.js')
// Load the actual independent native consumer. It has no Electron dependency.
const nativePath = '../../desktop/src/signin.js'
const { DesktopSignIn } = await import(nativePath)
const { desktopCode } = await import('../src/http/access.js')
const codes = new Map<string, { token: string; challenge: string | null; provider: string }>()
let tokenMode: 'ok' | 'html' | 'null' | 'wrong-type' | 'offline' = 'ok'
const requests: RequestInit[] = []
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } })
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url === 'https://www.googleapis.com/oauth2/v3/certs' || url === 'https://appleid.apple.com/auth/keys') return json({ keys: [jwk] })
  if (url === 'https://oauth2.googleapis.com/token' || url === 'https://appleid.apple.com/auth/token') {
    requests.push(init!)
    if (tokenMode === 'offline') throw new Error('local simulated provider outage')
    if (tokenMode === 'html') return new Response('<html>unavailable</html>')
    if (tokenMode === 'null') return json(null)
    if (tokenMode === 'wrong-type') return json({ id_token: {} })
    const form = new URLSearchParams(String(init?.body))
    const code = codes.get(form.get('code') ?? '')
    if (!code || form.get('redirect_uri') !== `${process.env.APP_URL}/auth/oauth/${code.provider}/callback`)
      return json({ error: 'invalid_grant' }, 400)
    if (code.provider === 'google') {
      assert.equal(form.get('client_id'), 'local-google-client')
      assert.equal(form.get('client_secret'), 'local-google-secret')
      assert.equal(
        createHash('sha256')
          .update(form.get('code_verifier') ?? '')
          .digest('base64url'),
        code.challenge,
      )
    } else {
      assert.equal(form.get('client_id'), 'local-apple-client')
      assert.equal(form.get('client_secret')?.split('.').length, 3)
    }
    codes.delete(form.get('code')!)
    return json({ id_token: code.token })
  }
  throw new Error(`Unexpected network request in auth fixture: ${new URL(url).origin}`)
}) as typeof fetch
after(async () => {
  globalThis.fetch = realFetch
  await closeDb()
})

const cookie = (r: Response, name: string) => new RegExp(`${name}=([^;]*)`).exec(r.headers.get('set-cookie') ?? '')?.[1] ?? ''
const issuer = (p: string) => (p === 'google' ? 'https://accounts.google.com' : 'https://appleid.apple.com')
async function begin(provider = 'google', query = '', sheet = false) {
  const response = await app.request(`https://attacker.invalid/auth/oauth/${provider}/start${query}`, {
    headers: { 'sec-fetch-site': sheet ? 'none' : 'same-origin', host: 'attacker.invalid' },
  })
  assert.equal(response.status, 302)
  const url = new URL(response.headers.get('location')!)
  assert.equal(url.searchParams.get('redirect_uri'), `${process.env.APP_URL}/auth/oauth/${provider}/callback`)
  return { provider, response, url }
}
async function finish(
  start: Awaited<ReturnType<typeof begin>>,
  claims: Record<string, unknown> = {},
  options: { cookie?: string; state?: string } = {},
) {
  const code = `local-${stamp()}`
  const token = await new SignJWT({
    sub: `subject-${stamp()}`,
    email: `provider-${stamp()}@gmail.com`,
    email_verified: true,
    nonce: start.url.searchParams.get('nonce'),
    name: 'Local Person',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setIssuer(typeof claims.iss === 'string' ? claims.iss : issuer(start.provider))
    .setAudience(typeof claims.aud === 'string' ? claims.aud : start.provider === 'google' ? 'local-google-client' : 'local-apple-client')
    .setExpirationTime(typeof claims.exp === 'number' ? claims.exp : '5m')
    .sign(keys.privateKey)
  codes.set(code, { token, challenge: start.url.searchParams.get('code_challenge'), provider: start.provider })
  const state = options.state ?? start.url.searchParams.get('state')!
  const headers = { cookie: options.cookie ?? `__Host-tuff_oauth=${cookie(start.response, '__Host-tuff_oauth')}` }
  return start.provider === 'apple'
    ? app.request('/auth/oauth/apple/callback', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, state, user: JSON.stringify({ name: { firstName: 'Apple', lastName: 'Person' } }) }),
      })
    : app.request(`/auth/oauth/google/callback?${new URLSearchParams({ code, state })}`, { headers })
}
const ticket = (r: Response) => new URL(r.headers.get('location')!, process.env.APP_URL).searchParams.get('handoff')
const exchange = (r: Response, extra: object = {}, headers: Record<string, string> = {}) =>
  app.request('/auth/oauth/exchange', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: process.env.APP_URL!,
      cookie: `__Host-tuff_handoff=${cookie(r, '__Host-tuff_handoff')}`,
      ...headers,
    },
    body: JSON.stringify({ handoff: ticket(r), nowhere: true, ...extra }),
  })

test('Google and Apple complete the actual code/callback/browser exchange, once, using this deployment origin', async () => {
  for (const p of ['google', 'apple']) {
    const r = await finish(await begin(p))
    assert.ok(ticket(r))
    const entered = await exchange(r)
    assert.equal(entered.status, 200)
    assert.ok(((await entered.json()) as { access_token: string }).access_token)
    assert.equal((await exchange(r)).status, 401)
    assert.equal(requests.at(-1)?.redirect, 'error')
    assert.ok(requests.at(-1)?.signal)
  }
})

test('Google links a proved Gmail account to its password account; a non-authoritative company address conflicts', async () => {
  const email = `google-${stamp()}@gmail.com`
  const old = await registerUser({ email, password: 'correct-horse-battery-staple', name: 'Local', workspace_name: `Local ${stamp()}` })
  const r = await finish(await begin(), { email })
  const entered = await exchange(r)
  assert.equal(((await entered.json()) as { actor_id: string }).actor_id, old.actor_id)
  const company = `google-${stamp()}@company.example`
  await registerUser({ email: company, password: 'correct-horse-battery-staple', name: 'Local', workspace_name: `Local ${stamp()}` })
  assert.equal((await finish(await begin(), { email: company })).headers.get('location'), '/signin?oauth=conflict')
})

test('missing cookies, wrong state, unverified claims and invalid ID-token claims return actionable failure routes', async () => {
  assert.equal((await finish(await begin(), {}, { cookie: '' })).headers.get('location'), '/signin?oauth=expired')
  assert.equal((await finish(await begin(), {}, { state: 'wrong' })).headers.get('location'), '/signin?oauth=failed')
  for (const claims of [
    { nonce: 'wrong' },
    { aud: 'another-client' },
    { iss: 'https://other.invalid' },
    { exp: 1 },
    { email_verified: false },
  ]) {
    const r = await finish(await begin(), claims)
    assert.equal(r.status, 302)
    assert.equal(r.headers.get('location'), '/signin?oauth=failed')
    assert.equal(ticket(r), null)
  }
})

test('provider outage, HTML, null and malformed token responses return to sign-in rather than a 500', async () => {
  try {
    for (const mode of ['offline', 'html', 'null', 'wrong-type'] as const) {
      tokenMode = mode
      const r = await finish(await begin())
      assert.equal(r.status, 302, mode)
      assert.equal(r.headers.get('location'), '/signin?oauth=failed', mode)
    }
  } finally {
    tokenMode = 'ok'
  }
})

test('the real independent native consumer exchanges a Google app ticket, while the browser cannot', async () => {
  let opened = ''
  const native = new DesktopSignIn({
    origin: process.env.APP_URL,
    open: async (url: string) => {
      opened = url
    },
    request: (url: string, init: RequestInit) => app.request(url, init),
  })
  const started = await native.start('google', { 'x-device': 'audit-native' })
  assert.equal(started.ok, true)
  const url = new URL(opened)
  assert.equal(started.code, desktopCode(url.searchParams.get('app_challenge')!))
  const r = await finish(await begin('google', url.search, true))
  assert.equal(new URL(r.headers.get('location')!, process.env.APP_URL).searchParams.get('app_client'), 'desktop')
  const checked = await app.request('/auth/oauth/desktop-code', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ handoff: ticket(r), code: started.code }),
  })
  assert.equal(checked.status, 200)
  const waiting = native.wait(started.attempt)
  await native.receive(`reciperoom-desktop://signin?handoff=${ticket(r)}`)
  const done = await waiting
  assert.equal(done.ok, true)
  assert.ok(done.session.access_token)
  // A second, actual provider ticket is burnt if a page brings it.
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const other = await finish(await begin('google', `?app_client=desktop&app_challenge=${challenge}`, true))
  assert.equal((await exchange(other, { verifier })).status, 401)
  assert.equal(
    (
      await app.request('/auth/oauth/exchange', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ handoff: ticket(other), verifier }),
      })
    ).status,
    401,
  )
})

test('the native Account flow adds Google only through the session that proved the password, and leaves the sign-in session unchanged', async () => {
  const me = await registerUser({
    email: `connect-${stamp()}@gmail.com`,
    password: 'correct-horse-battery-staple',
    name: 'Connect',
    workspace_name: `Connect ${stamp()}`,
  })
  let opened = ''
  const native = new DesktopSignIn({
    origin: process.env.APP_URL,
    open: async (url: string) => {
      opened = url
    },
    request: (url: string, init: RequestInit) => app.request(url, init),
  })
  assert.equal((await native.link('google', me.access_token, { password: 'wrong' })).ok, false)
  const started = await native.link('google', me.access_token, { password: 'correct-horse-battery-staple' })
  assert.equal(started.ok, true)
  const to = new URL(opened)
  assert.equal(to.searchParams.get('link'), 'app')
  const callback = await finish(await begin('google', to.search, true), { email: `connected-${stamp()}@gmail.com` })
  const returned = new URL(callback.headers.get('location')!, process.env.APP_URL)
  const linked = returned.searchParams.get('linked')
  assert.ok(linked)
  assert.equal(returned.searchParams.get('app_client'), 'desktop')
  const waiting = native.wait(started.attempt)
  assert.equal(await native.receive(`reciperoom-desktop://signin?handoff=hof_${'a'.repeat(43)}`), false, 'a sign-in never completes a link')
  await native.receive(`reciperoom-desktop://linked?linked=${linked}`)
  assert.deepEqual(await waiting, { ok: true, linked: true })
  const ways = await app.request('/api/me/ways-in', { headers: { authorization: `Bearer ${me.access_token}` } })
  assert.equal(ways.status, 200)
  assert.equal(((await ways.json()) as { ways: { provider: string }[] }).ways[0]?.provider, 'google')
  assert.equal(await native.receive(`reciperoom-desktop://linked?linked=${linked}`), false)
})

test('native invitations retain their signed context on a closed instance for new and existing Google accounts', async () => {
  const { edition } = await import('../src/edition.js')
  const { makeOwner, asTableOwner, asAuth } = await import('./helpers.js')
  const owner = await makeOwner()
  const knownEmail = `known-invite-${stamp()}@gmail.com`
  const known = await registerUser({
    email: knownEmail,
    password: 'correct-horse-battery-staple',
    name: 'Known',
    workspace_name: `Known ${stamp()}`,
  })
  const db = asTableOwner()
  const wasInstance = edition.instance
  const makeInvite = async () => {
    const r = await app.request('/api/invites', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${owner.token}` },
      body: JSON.stringify({ role: 'member', rights: [] }),
    })
    assert.equal(r.status, 200)
    return (await r.json()) as { id: string; token: string }
  }
  const nativeFor = () => {
    let opened = ''
    return {
      native: new DesktopSignIn({
        origin: process.env.APP_URL,
        open: async (url: string) => {
          opened = url
        },
        request: (url: string, init: RequestInit) => app.request(url, init),
      }),
      opened: () => opened,
    }
  }
  const countWorkspaces = async () => (await db<{ n: number }[]>`select count(*)::int as n from workspace`)[0]!.n
  try {
    await db`update instance_setting set community = true, sign_up_open = false, claimed_at = now()`
    await db`insert into instance_owner (actor_id) values (${owner.ctx.actorId})`
    edition.instance = true
    const providers = await app.request('/auth/providers')
    assert.equal(((await providers.json()) as { sign_up: boolean }).sign_up, false)
    const before = await countWorkspaces()
    const { decodeJwt } = await import('jose')
    const { hashToken } = await import('../src/auth/crypto.js')
    for (const existing of [false, true]) {
      const invite = await makeInvite()
      const f = nativeFor()
      const started = await f.native.start('google', {}, invite.token)
      assert.equal(started.ok, true)
      const start = await begin('google', new URL(f.opened()).search, true)
      const sealedInvite = decodeJwt(cookie(start.response, '__Host-tuff_oauth')).invite
      const email = existing ? knownEmail : `new-invite-${stamp()}@gmail.com`
      const returned = await finish(start, { email })
      assert.ok(ticket(returned), returned.headers.get('location')!)
      assert.equal(sealedInvite, invite.token)
      const waiting = f.native.wait(started.attempt)
      await f.native.receive(`reciperoom-desktop://signin?handoff=${ticket(returned)}`)
      const result = await waiting
      assert.equal(result.ok, true)
      const [member] = await db<
        { role: string }[]
      >`select role from membership where actor_id = ${result.session.actor_id} and workspace_id = ${owner.workspaceId}`
      if (existing) {
        assert.equal(result.session.actor_id, known.actor_id)
        assert.equal(member, undefined, 'known people still press Join on the invitation page')
        assert.equal(new URL(returned.headers.get('location')!, process.env.APP_URL).searchParams.get('invite'), invite.token)
        const joined = await app.request(`/api/invite/${invite.token}/join`, {
          method: 'POST',
          headers: { authorization: `Bearer ${result.session.access_token}` },
        })
        assert.equal(joined.status, 200)
        assert.equal(((await joined.json()) as { workspace_id: string }).workspace_id, owner.workspaceId)
      } else {
        assert.equal(result.session.workspace_id, owner.workspaceId)
        assert.equal(member?.role, 'member')
      }
      assert.equal(await countWorkspaces(), before, 'no unsolicited owner workspace')
    }
    for (const invalid of ['inv_missing_valid_shape', (await makeInvite()).token]) {
      await db`update invite set expires_at = now() - interval '1 second' where token_hash = ${hashToken(invalid)}`
      const f = nativeFor()
      const email = `invalid-invite-${stamp()}@gmail.com`
      await f.native.start('google', {}, invalid)
      const returned = await finish(await begin('google', new URL(f.opened()).search, true), { email })
      assert.equal(ticket(returned), null)
      const rows = await asAuth((tx) => tx`select actor_id from auth_lookup_user(${email})`)
      assert.equal(rows.length, 0)
      assert.equal(await countWorkspaces(), before)
      f.native.cancel()
    }
    const malformed = nativeFor()
    assert.equal((await malformed.native.start('google', {}, 'inv_bad&next=https://attacker.invalid')).ok, false)
    assert.equal(malformed.opened(), '')
    const noInvite = nativeFor()
    await noInvite.native.start('google')
    assert.equal(
      (await finish(await begin('google', new URL(noInvite.opened()).search, true))).headers.get('location'),
      '/signin?oauth=closed',
    )
    noInvite.native.cancel()
  } finally {
    edition.instance = wasInstance
    await db`update instance_setting set community = false`
  }
})
