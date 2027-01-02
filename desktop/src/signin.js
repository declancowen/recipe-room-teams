import { createHash, randomBytes } from 'node:crypto'

export const SIGN_IN_PROTOCOL = 'reciperoom-desktop'
const PROVIDERS = new Set(['google', 'apple', 'github', 'oidc'])
const failed = (reason = 'failed') => ({ ok: false, reason })
const isSession = (body) =>
  typeof body?.access_token === 'string' &&
  typeof body.refresh_token === 'string' &&
  typeof body.actor_id === 'string' &&
  (body.workspace_id === null || typeof body.workspace_id === 'string')

export function returnFrom(value) {
  try {
    const u = new URL(value)
    if (
      u.protocol !== `${SIGN_IN_PROTOCOL}:` ||
      !['signin', 'linked'].includes(u.hostname) ||
      !['', '/'].includes(u.pathname) ||
      u.username ||
      u.password ||
      u.port ||
      u.hash
    )
      return null
    const param = u.hostname === 'signin' ? 'handoff' : 'linked'
    if ([...u.searchParams.keys()].join() !== param) return null
    const ticket = u.searchParams.get(param)
    const pattern = u.hostname === 'signin' ? /^hof_[A-Za-z0-9_-]{20,200}$/ : /^lkd_[A-Za-z0-9_-]{20,200}$/
    return pattern.test(ticket ?? '') ? { kind: u.hostname, ticket } : null
  } catch {
    return null
  }
}

function codeOf(challenge) {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  const n = createHash('sha256').update(`recipe-room-desktop-code:${challenge}`).digest().readUInt32BE(0) >>> 2
  let code = ''
  for (let i = 5; i >= 0; i--) code += alphabet[(n >>> (i * 5)) & 31]
  return `${code.slice(0, 3)}-${code.slice(3)}`
}

// Owns one native attempt. The verifier stays in the main process; the page
// gets only its display code and a handle. Sign-in carries no browser
// cookies or bearer; linking uses only the session that asked for it.
export class DesktopSignIn {
  constructor({ origin, open, request = fetch, timeout = 10 * 60_000 }) {
    this.origin = origin
    this.open = open
    this.request = request
    this.timeout = timeout
    this.pending = null
    this.reply = null
  }

  link(provider, access, proof, headers) {
    if (typeof access !== 'string' || !/^[A-Za-z0-9_.-]{20,16384}$/.test(access) || !proof || typeof proof !== 'object')
      return Promise.resolve(failed())
    const fields = {}
    for (const key of ['password', 'code']) {
      if (typeof proof[key] === 'string' && proof[key].length <= (key === 'password' ? 1024 : 64)) fields[key] = proof[key]
    }
    return this.start(provider, headers, undefined, { access, proof: fields })
  }

  async start(provider, headers = {}, invite, link = null) {
    if (!PROVIDERS.has(provider)) return failed()
    if (invite !== undefined && (typeof invite !== 'string' || !/^[\w.~-]{10,200}$/.test(invite))) return failed()
    if (this.pending) return failed('busy')
    this.discardReply()
    const verifier = randomBytes(32).toString('base64url')
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    const id = randomBytes(16).toString('hex')
    let resolve
    const answer = new Promise((done) => {
      resolve = done
    })
    const safeHeaders = { 'content-type': 'application/json' }
    if (!headers || typeof headers !== 'object') headers = {}
    for (const key of ['x-device', 'x-device-key', 'x-tongue']) {
      if (typeof headers[key] === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(headers[key])) safeHeaders[key] = headers[key]
    }
    const attempt = { id, provider, verifier, headers: safeHeaders, link, answer, resolve, handoff: null, trading: false }
    attempt.timer = setTimeout(() => this.cancel('expired'), this.timeout)
    attempt.timer.unref?.()
    this.pending = attempt
    this.reply = { id, answer }
    const url = new URL(`/auth/oauth/${provider}/start`, this.origin)
    url.search = new URLSearchParams({ app_client: 'desktop', app_challenge: challenge }).toString()
    if (invite) url.searchParams.set('invite', invite)
    try {
      if (link) {
        const r = await this.request(new URL(`/api/me/ways-in/${provider}`, this.origin).href, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(15_000),
          headers: { ...safeHeaders, authorization: `Bearer ${link.access}` },
          body: JSON.stringify({ ...link.proof, app_challenge: challenge }),
        })
        if (this.pending !== attempt) return failed('cancelled')
        if (!r.ok) {
          this.cancel()
          return { ...failed(), status: r.status }
        }
        url.searchParams.set('link', 'app')
      }
      await this.open(url.href)
      return this.pending === attempt || this.reply?.id === id
        ? { ok: true, attempt: id, code: codeOf(challenge) }
        : failed('cancelled')
    } catch {
      if (this.pending === attempt || this.reply?.id === id) this.cancel()
      return failed()
    }
  }

  wait(id) {
    // The callback and renderer IPC use different queues. A fast return may
    // finish before the renderer subscribes; keep one reply until it is read.
    const answer = this.pending?.id === id ? this.pending.answer : this.reply?.id === id ? this.reply.answer : null
    if (this.reply?.id === id) this.discardReply()
    return answer ?? Promise.resolve(failed('cancelled'))
  }

  async receive(value) {
    const returned = returnFrom(value)
    const a = this.pending
    if (!returned || !a || a.handoff || returned.kind !== (a.link ? 'linked' : 'signin')) return false
    a.handoff = returned.ticket
    const result = await this.exchange(a)
    a.resolve(result)
    return true
  }

  code(id, code) {
    const a = this.pending
    if (!a || a.link || a.id !== id || !a.handoff || typeof code !== 'string' || code.length > 128) return Promise.resolve(failed())
    return this.exchange(a, code)
  }

  async exchange(a, totp) {
    if (a.trading) return failed('busy')
    a.trading = true
    try {
      const response = await this.request(
        new URL(a.link ? `/api/me/ways-in/${a.provider}/finish` : '/auth/oauth/exchange', this.origin).href,
        {
          method: 'POST',
          redirect: 'error',
          headers: { ...a.headers, ...(a.link ? { authorization: `Bearer ${a.link.access}` } : {}) },
          body: JSON.stringify(
            a.link
              ? { linked: a.handoff, verifier: a.verifier }
              : { handoff: a.handoff, verifier: a.verifier, nowhere: true, ...(totp ? { totp } : {}) },
          ),
          signal: AbortSignal.timeout(15_000),
        },
      )
      const body = await response.json()
      if (this.pending !== a) return failed('cancelled')
      if (!a.link && response.status === 401 && body?.error?.code === 'totp_required') return failed('totp_required')
      this.clear(a)
      if (!response.ok) return { ...failed(body?.error?.code === 'rate_limited' ? 'rate_limited' : 'expired'), status: response.status }
      if (a.link) return body?.provider === a.provider ? { ok: true, linked: true } : failed()
      return isSession(body) ? { ok: true, session: body } : failed()
    } catch {
      if (this.pending === a) this.clear(a)
      return failed()
    } finally {
      a.trading = false
    }
  }

  clear(a) {
    clearTimeout(a.timer)
    if (this.pending === a) {
      this.pending = null
      if (this.reply?.id === a.id) {
        // An unread session is bounded to one reply and at most one minute.
        this.reply.timer = setTimeout(() => {
          if (this.reply?.id === a.id) this.discardReply()
        }, 60_000)
        this.reply.timer.unref?.()
      }
    }
  }

  discardReply() {
    clearTimeout(this.reply?.timer)
    this.reply = null
  }

  cancel(reason = 'cancelled') {
    const a = this.pending
    this.discardReply()
    if (!a) return
    this.clear(a)
    a.resolve(failed(reason))
  }
}
