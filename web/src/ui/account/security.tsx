import { edition } from '../../edition.jsx'
import { useState, useCallback, useEffect } from 'react'
import { HEADS, MAKE, SAYS, MORE } from '../../data/words.js'
import { ACCOUNT as W } from '../../words/account.jsx'
import { api, Refused } from '../../data/api.js'
import { known, ahead } from '../../data/ahead.js'
import { Create } from '../Create.jsx'
import { SectionHead, Button, Panel, Hairline, InboxCode } from '../kit.jsx'
import { type Token, day, type Factor, field, fieldStyle } from '../Account.jsx'
import { CELL, RECORD, RecordTable } from '../RecordTable.jsx'
import { AGENTS } from '../../words/agents.js'
import { CopyButton } from './calendarLink.jsx'
import { Line } from './line.jsx'

/**
 * Tokens: how an agent gets in, under the person's own name.
 *
 * The whole point of the MCP half of this product is that an agent works with
 * the person's permissions rather than its own. That needs a token, and until
 * this screen existed the only way to get one was to run a script on the
 * server — so the product's headline difference was unreachable from the
 * product.
 */
export function Tokens({ agents = true, onSettings }: { agents?: boolean; onSettings?: () => void }) {
  /* `null` until the first answer — see `Empty` in the kit. */
  const [tokens, setTokens] = useState<Token[] | null>(() => known<{ tokens: Token[] }>('/tokens')?.tokens ?? null)
  const [fresh, setFresh] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!agents) return
    setTokens((await ahead<{ tokens: Token[] }>('/tokens')).tokens)
  }, [agents])
  useEffect(() => void load(), [load])

  /* Agents held back in this workspace (`agent.use` not given): what the
     edition says instead of a button that is refused. Tokens made before
     stay, and work again once agents are. */
  if (!agents) return edition.TokensLocked ? <edition.TokensLocked {...(onSettings ? { onSettings } : {})} /> : null

  async function make(name: string) {
    const r = await api<{ token: string }>('/tokens', {
      method: 'POST',
      body: JSON.stringify({ name }),
    })
    // Shown once. It is stored hashed, so this is the only moment it exists in
    // readable form anywhere — and saying so is part of the screen.
    setFresh(r.token)
    await load()
  }

  const live = (tokens ?? []).filter((t) => !t.revoked_at)

  return (
    <section className="mt-9 flex flex-col gap-4">
      <Panel>
        <Line label={HEADS.tokens} hint={W.tokensAbout} wrap>
          {/* As wide for the button as for the field it opens into: the words
              beside it took another line when it did, and the field shutting
              under a press on a token below moved the token from under it. */}
          <div className="flex w-64 max-lg:w-44 sm:justify-end">
            <Create label={MAKE.newToken} placeholder={MAKE.whatIsItFor} onCreate={make} />
          </div>
        </Line>
        {fresh && (
          <>
            <Hairline inset={0} />
            <div className="flex flex-col items-start gap-3 px-4 py-3">
              <div data-testid="fresh-token" className="flex w-full flex-col gap-2 rounded-[var(--r-row)] p-3 text-sm bg-sunken">
                <div className="text-ink-3">{SAYS.copyItNow}</div>
                <code className="block break-all select-all text-ink">{fresh}</code>
                <code className="break-all text-ink-3">
                  RECIPE_ROOM_TOKEN={fresh.slice(0, 8)}… RECIPE_ROOM_URL={location.origin}
                </code>
              </div>
              <CopyButton text={fresh} testId="fresh-token-copy" />
            </div>
          </>
        )}
      </Panel>

      {live.length > 0 && (
        <RecordTable heads={[AGENTS.name, AGENTS.accessHead, W.colLastUsed, W.colExpires]} cols="minmax(0,1.4fr) minmax(0,1fr) 108px 108px">
          {live.map((t) => {
            const reach = t.project_ids?.length ? W.projects(t.project_ids.length) : W.allYourProjects
            return (
              <div key={t.id} data-token className={`group relative ${RECORD}`}>
                <span className="flex min-w-px items-center gap-2">
                  <span className="min-w-px truncate text-base font-medium text-ink">{t.name}</span>
                  {/* Read only. */}
                  {t.read_only && (
                    <span data-testid="token-read-only" className="shrink-0 rounded-full px-2 text-sm leading-6 bg-sunken text-ink-2">
                      {W.readOnly}
                    </span>
                  )}
                </span>
                {/* A phone has no columns: the same facts on a line under the name. */}
                <span className="truncate text-xs tabular-nums text-ink-3 sm:hidden">
                  {[reach, `${W.colLastUsed} ${day(t.last_used_at)}`, `${W.colExpires} ${day(t.expires_at)}`].join(' · ')}
                </span>
                <span className={CELL}>{reach}</span>
                {/* Its actions stand where the dates are while the pointer is on it; under a finger, on a line of their own. */}
                {[t.last_used_at, t.expires_at].map((at, i) => (
                  <span key={i} className={`${CELL} tabular-nums mouse:group-focus-within:invisible on-group-hover:invisible`}>
                    {day(at)}
                  </span>
                ))}
                <span className="absolute inset-y-0 right-4 flex items-center justify-end gap-4 text-sm whitespace-nowrap mouse:pointer-events-none mouse:opacity-0 on-group-hover:pointer-events-auto on-group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 max-sm:static max-sm:col-span-full max-sm:justify-start touch:static touch:col-span-full touch:justify-start">
                  <button
                    data-testid="token-access"
                    onClick={async () => {
                      await api(`/tokens/${t.id}`, { method: 'PATCH', body: JSON.stringify({ read_only: !t.read_only }) })
                      await load()
                    }}
                    className="text-ink-2 mouse:hover:text-[var(--ink)]"
                  >
                    {t.read_only ? W.giveFullAccess : W.makeReadOnly}
                  </button>
                  <button
                    data-testid="revoke-token"
                    onClick={async () => {
                      await api(`/tokens/${t.id}/revoke`, { method: 'POST' })
                      await load()
                    }}
                    className="text-danger"
                  >
                    {W.revoke}
                  </button>
                </span>
              </div>
            )
          })}
        </RecordTable>
      )}

      {/* An agent on the web connects by address and needs no token made
          here. Its token is listed above once it is connected, and
          revoking it disconnects it. */}
      <Panel>
        <Line
          label={AGENTS.serverLabel}
          hint={W.connectOnTheWeb(
            <code data-testid="mcp-address" className="break-all select-all text-ink-2">
              {location.origin}/mcp
            </code>,
            edition.help ? (
              <a href="/help/connect-chatgpt" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                {W.howToConnect}
              </a>
            ) : null,
          )}
          wrap
        >
          <CopyButton text={`${location.origin}/mcp`} testId="mcp-address-copy" />
        </Line>
      </Panel>
    </section>
  )
}

/**
 * The second factor.
 *
 * Enrolling is three steps because the middle one is the point: the secret is
 * stored, then proved, and only then turned on. Nobody is left with the
 * factor on and a secret they never managed to scan.
 */
/**
 * The authenticator's address as a code a phone's camera reads.
 * Drawn from the `otpauth://` link the server
 * already gives, by `qrcode-generator`, fetched only here: nobody else
 * carries it. Dark on white whatever the theme, because that is what a
 * camera reads, with the quiet margin the format asks for. The space is held
 * while it loads, so the key under it does not move.
 */
function QrCode({ text, size = 160 }: { text: string; size?: number }) {
  const [cells, setCells] = useState<{ n: number; d: string } | null>(null)
  useEffect(() => {
    let alive = true
    void import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M')
      qr.addData(text)
      qr.make()
      const n = qr.getModuleCount()
      let d = ''
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
      if (alive) setCells({ n, d })
    })
    return () => {
      alive = false
    }
  }, [text])
  return (
    <span
      data-testid="2fa-qr"
      className="flex shrink-0 items-center justify-center rounded-[12px] p-3"
      style={{ width: size + 24, height: size + 24, background: '#fff' }}
    >
      {cells && (
        <svg width={size} height={size} viewBox={`0 0 ${cells.n} ${cells.n}`} shapeRendering="crispEdges" role="img" aria-label={W.qrCode}>
          <path d={cells.d} fill="#000" />
        </svg>
      )}
    </span>
  )
}

/** The error's code, from the answer the server gave — not its status. */
const codeOf = (e: unknown): string | undefined =>
  e instanceof Refused ? (e.said as { error?: { code?: string } } | undefined)?.error?.code : undefined

/**
 * What a refusal says, by its code: `wrong` for a proof that did not match,
 * `otherwise` for anything else the server did not take.
 */
function said(e: unknown, wrong: string, otherwise: string): string {
  switch (codeOf(e)) {
    case 'email_unverified':
      return W.confirmEmailFirst
    case 'conflict':
      return W.alreadyOn
    case 'expired':
      return W.startAgain
    case 'rate_limited':
      return W.tooManyAttempts
    case 'wrong_password':
    case 'wrong_code':
    case 'wrong_email_code':
    case 'password_required':
    case 'code_required':
    case 'totp_required':
      return wrong
    default:
      return e instanceof Refused && e.status === 429 ? W.tooManyAttempts : otherwise
  }
}

export function SecondFactor() {
  const [state, setState] = useState<Factor | null>(() => known<Factor>('/2fa'))
  const [url, setUrl] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  /* Setting up asks who it is first — the password, or a code from the
     inbox for an account with none: a session alone turned the factor on,
     and then it was the only thing a change of address asked. */
  const [proving, setProving] = useState(false)
  const [password, setPassword] = useState('')
  const [proof, setProof] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setState(await ahead<Factor>('/2fa'))
  }, [])
  useEffect(() => void load(), [load])

  const byEmail = state?.proof === 'email'
  const proven = byEmail ? proof.trim().length > 0 : password.length > 0

  async function begin() {
    if (!proven || busy) return
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ secret: string; url: string }>('/2fa/begin', {
        method: 'POST',
        body: JSON.stringify(byEmail ? { code: proof.trim() } : { password }),
      })
      setSecret(r.secret)
      setUrl(r.url)
      setProving(false)
      setPassword('')
      setProof('')
    } catch (e) {
      setError(said(e, byEmail ? W.emailCodeDidntWork : W.wrongPassword, W.couldntSetUp))
      /* On already: the screen catches up with it. */
      if (codeOf(e) === 'conflict') {
        stopProving()
        await load()
      }
    } finally {
      setBusy(false)
    }
  }

  function stopProving() {
    setProving(false)
    setPassword('')
    setProof('')
    setError(null)
  }

  /* Given the code rather than reading it: six digits typed and confirmed in
     one movement used to send whatever the previous render held. */
  async function enable(value = code) {
    try {
      const r = await api<{ recovery_codes: string[] }>('/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: value.trim() }),
      })
      setCodes(r.recovery_codes)
      setUrl(null)
      setSecret(null)
      setCode('')
      await load()
    } catch (e) {
      setError(said(e, W.codeDidntWork, W.codeDidntWork))
      if (codeOf(e) === 'expired') {
        setUrl(null)
        setSecret(null)
        setCode('')
      }
      if (codeOf(e) === 'conflict') await load()
    }
  }

  async function disable() {
    /* The password — or, for an account with none, six digits from the
       inbox sent for this — and a code from the factor itself: the
       password alone was all somebody who had learned it needed to take
       the factor off. */
    let first: Record<string, string>
    if (byEmail) {
      try {
        await api('/me/inbox-code', { method: 'POST', body: JSON.stringify({ for: 'twofa-off' }) })
      } catch (e) {
        setError(said(e, W.couldNotSendCode, W.couldNotSendCode))
        return
      }
      const mailed = prompt(W.emailCodeToTurnOff)
      if (!mailed) return
      first = { email_code: mailed.trim() }
    } else {
      const password = prompt(W.passwordToTurnOff)
      if (!password) return
      first = { password }
    }
    const code = prompt(W.codeToTurnOff)
    if (!code) return
    try {
      await api('/2fa/disable', { method: 'POST', body: JSON.stringify({ ...first, code: code.trim() }) })
      setCodes(null)
      setError(null)
      await load()
    } catch (e) {
      setError(said(e, byEmail ? W.emailCodeOrFactorDidntWork : W.wrongPasswordOrCode, W.wrongPasswordOrCode))
    }
  }

  if (!state) return null

  return (
    <section className="mt-9 flex flex-col gap-3">
      <SectionHead>{MORE.twoFactor}</SectionHead>
      <Panel>
        <Line
          label={state.enabled ? W.on : W.off}
          hint={state.enabled && !codes ? <span data-testid="2fa-on">{W.asksAndLeft(state.recovery_left)}</span> : W.asksForCode}
        >
          {state.enabled ? (
            <button
              data-testid="2fa-disable"
              onClick={() => void disable()}
              className="inline-flex h-8 items-center rounded-[var(--r-row)] px-4 text-sm font-medium text-danger"
            >
              {W.turnOff}
            </button>
          ) : (
            !url &&
            !proving && (
              <Button tone="primary" data-testid="2fa-begin" onClick={() => setProving(true)}>
                {MORE.setUp}
              </Button>
            )
          )}
        </Line>

        {proving && !url && (
          <>
            <Hairline inset={0} />
            <form
              className="flex flex-col gap-2 px-4 py-3 text-sm"
              onSubmit={(e) => {
                e.preventDefault()
                void begin()
              }}
            >
              <p className="text-ink-2">{byEmail ? W.codeToSetUp : W.passwordToSetUp}</p>
              {byEmail ? (
                <InboxCode
                  value={proof}
                  onChange={setProof}
                  testId="2fa-inbox-code"
                  purpose="twofa"
                  look={{ className: field, style: fieldStyle }}
                />
              ) : (
                <input
                  autoFocus
                  type="password"
                  autoComplete="current-password"
                  aria-label={W.yourPassword}
                  data-testid="2fa-password"
                  className={`${field} w-full max-w-[320px]`}
                  style={fieldStyle}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
              <div className="flex items-center gap-2">
                <Button tone="primary" type="submit" data-testid="2fa-continue" disabled={!proven || busy}>
                  {W.continue}
                </Button>
                <button
                  type="button"
                  onClick={stopProving}
                  className="h-8 px-3 text-sm font-medium text-ink-2 rounded-[var(--r-row)] transition-colors mouse:hover:bg-[var(--hover)] mouse:hover:text-ink"
                >
                  {W.cancel}
                </button>
              </div>
            </form>
          </>
        )}

        {url && (
          <>
            <Hairline inset={0} />
            <div className="flex flex-col gap-2 px-4 py-3 text-sm">
              <p className="text-ink-2">{SAYS.addToAuthenticator}</p>
              <QrCode text={url} />
              <code className="block break-all select-all text-ink-3">{secret}</code>
              <div className="flex items-center gap-2">
                <input
                  autoComplete="one-time-code"
                  data-testid="2fa-code"
                  className={`${field} w-[144px] tabular-nums`}
                  style={fieldStyle}
                  placeholder="123456"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void enable(e.currentTarget.value)}
                />
                <Button tone="primary" data-testid="2fa-enable" onClick={() => void enable()}>
                  {W.turnOn}
                </Button>
              </div>
            </div>
          </>
        )}

        {codes && (
          <>
            <Hairline inset={0} />
            <div data-testid="recovery-codes" className="flex flex-col gap-2 px-4 py-3 text-sm">
              <p className="text-ink-2">{W.saveCodes}</p>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 font-mono select-all text-ink">
                {codes.map((c) => (
                  <code key={c}>{c}</code>
                ))}
              </div>
              {/* A way past them, once they are kept: the codes stood under
                  the switch with nothing to say they had been seen. */}
              <div className="mt-1 flex">
                <Button tone="primary" data-testid="recovery-done" onClick={() => setCodes(null)}>
                  {W.done}
                </Button>
              </div>
            </div>
          </>
        )}

        {error && <p className="px-4 pb-3 text-sm text-danger">{error}</p>}
      </Panel>
    </section>
  )
}
