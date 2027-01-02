import { useState, useEffect, useRef } from 'react'
import { edition } from '../../edition.jsx'
import { HEADS } from '../../data/words.js'
import { APP as W } from '../../words/app.js'
import { whyRemoved, signInHeaders, setSession, type Session, signIn, Refused } from '../../data/api.js'
import {
  providerTrouble,
  AuthShell,
  CheckEmail,
  ProviderButtons,
  field,
  fieldLook,
  PasswordField,
  primaryLook,
  useNoMail,
} from '../Access.jsx'
import { ACCESS } from '../../words/access.jsx'
import { BackToDesktop, DesktopWaiting, LinkedBackToDesktop } from './desktopSignIn.jsx'
import { desktopAuth, type DesktopProvider } from '../../data/desktopAuth.js'
import { applyTheme, readTheme, watchSystem } from '../../data/theme.js'

export function SignIn({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    applyTheme(readTheme())
    return watchSystem()
  }, [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  /* What a provider's callback said, if it sent somebody back here without
     a session. */
  const [error, setError] = useState<string | null>(() => providerTrouble(new URLSearchParams(location.search).get('oauth')))
  /* Asked for once the password is right and the account has a second
     factor — never before, so a wrong password says nothing about it. */
  const [asking, setAsking] = useState(false)
  const [code, setCode] = useState('')
  /* The ticket a provider's callback left in the address, traded for a
     session here — and kept while a second factor is asked for. */
  const [handoff] = useState(() => new URLSearchParams(location.search).get('handoff'))
  const [linked] = useState(() => new URLSearchParams(location.search).get('linked'))
  /* An invitation followed through a provider by somebody who already has
     an account comes back beside the ticket: opened once signed in, to be
     pressed there. */
  const [invited] = useState(() => new URLSearchParams(location.search).get('invite'))
  /* A sign-in the Mac app began, back in the person's own browser: the
     ticket is the app's, good only with its secret, and a page that brings
     it burns it. So this page never trades it and offers the way back. */
  const [forTheApp] = useState(() => new URLSearchParams(location.search).get('app_client') === 'desktop')
  const [trading, setTrading] = useState(Boolean(handoff) && !forTheApp)
  /* Inside the Mac app, a provider's sign-in happens in the person's own
     browser: the app holds it, and this screen waits, then asks for the
     second factor here when there is one. `asked` counts the presses, so
     an answer for one given up is not taken. */
  const app = edition.desktop?.here() ? edition.desktop : null
  const native = desktopAuth()
  const nativeAttempt = useRef<string | null>(null)
  const [nativeCode, setNativeCode] = useState('')
  useEffect(
    () => () => {
      native?.cancel()
    },
    [native],
  )
  const [waiting, setWaiting] = useState(false)
  const [viaApp, setViaApp] = useState(false)
  const asked = useRef(0)
  const appBusy = useRef<number | null>(null)
  const ticketed = Boolean(handoff) || viaApp
  /* The password was right and the address is not confirmed yet: a link
     went to it, and this screen waits for it. */
  const [unconfirmed, setUnconfirmed] = useState(false)
  /* Your own server with no mail: no link can go to confirm it. */
  const noMail = useNoMail()
  /* Sent here because they were removed from a workspace: said until
     they sign in again — `docs/specs/removing-someone.md`. */
  const [removed] = useState(whyRemoved)

  /* Signed in, by this page's own exchange or by the app's: the same
     answer, kept the same way. */
  function landed(session: Session) {
    setSession(session)
    /* Joining is a press on the invitation's page, never the sign-in. */
    if (invited && /^[\w.~-]{10,200}$/.test(invited)) {
      location.assign(`/invite/${encodeURIComponent(invited)}`)
      return
    }
    history.replaceState(null, '', '/')
    onDone()
  }

  async function trade(totp?: string) {
    if (!handoff || forTheApp) return
    const r = await fetch('/auth/oauth/exchange', {
      method: 'POST',
      headers: signInHeaders(),
      body: JSON.stringify({ handoff, nowhere: true, ...(totp ? { totp } : {}) }),
    }).catch(() => null)
    if (r?.ok) {
      landed((await r.json()) as Session)
      return
    }
    const said = (await r?.json().catch(() => ({}))) as { error?: { code?: string; message?: string } } | undefined
    setTrading(false)
    if (said?.error?.code === 'totp_required') {
      if (asking) setError(W.codeDidNotWork)
      setAsking(true)
      return
    }
    history.replaceState(null, '', '/signin')
    /* A full workspace or a spent invitation says so; anything else is the
       ticket having run out. */
    setError(said?.error?.message ?? W.signInExpired)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, with the ticket the page arrived with
  useEffect(() => {
    /* A ticket is out of the address as soon as it is read: an address is
       kept in a history, synced, and copied to show somebody: */
    const q = new URLSearchParams(location.search)
    if (['handoff', 'linked', 'ways'].some((k) => q.has(k))) {
      for (const k of ['handoff', 'linked', 'ways']) q.delete(k)
      const rest = q.toString()
      history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}`)
    }
    if (handoff) void trade()
    // Once, with the ticket the page arrived with.
  }, [])

  /* The app's answer, to a provider's press or to a code. */
  async function fromApp(ask: () => Promise<{ ok: true; session: unknown } | { ok: false; reason: string }>) {
    if (appBusy.current !== null) return
    const mine = ++asked.current
    appBusy.current = mine
    const r = await ask().catch(() => ({ ok: false as const, reason: 'failed' }))
    if (appBusy.current === mine) appBusy.current = null
    if (mine !== asked.current) return
    setWaiting(false)
    if (r.ok) {
      landed(r.session as Session)
      return
    }
    if (r.reason === 'totp_required') {
      if (viaApp) setError(W.codeDidNotWork)
      setViaApp(true)
      setAsking(true)
      return
    }
    setViaApp(false)
    setAsking(false)
    setCode('')
    if (r.reason === 'busy') setError(app?.say.busy ?? 'A sign-in is already open. Finish it or cancel it first.')
    else if (r.reason === 'rate_limited') setError('Too many attempts. Wait a few minutes and start again.')
    else if (r.reason === 'expired') setError(W.signInExpired)
    else if (r.reason !== 'cancelled') setError(providerTrouble('failed'))
  }
  function viaBrowser(p: DesktopProvider) {
    if (!app && !native) return
    setError(null)
    setWaiting(true)
    void fromApp(async () => {
      if (!native) return p === 'oidc' ? { ok: false, reason: 'failed' } : app!.signIn(p)
      const start = await native.start(p, signInHeaders(), invited ?? undefined)
      if (!start.ok) return start
      nativeAttempt.current = start.attempt
      setNativeCode(start.code)
      return native.wait(start.attempt)
    })
  }
  function giveUp() {
    asked.current += 1
    appBusy.current = null
    app?.cancelSignIn()
    native?.cancel()
    nativeAttempt.current = null
    setNativeCode('')
    setWaiting(false)
    setViaApp(false)
    setAsking(false)
    setCode('')
  }

  async function submit(pass = password, given = code) {
    setError(null)
    if (viaApp && native && nativeAttempt.current) return fromApp(() => native.code(nativeAttempt.current!, given.trim()))
    if (viaApp && app) return fromApp(() => app.signInCode(given.trim()))
    if (handoff) return trade(given.trim())
    try {
      await signIn(email, pass, asking ? given.trim() : undefined)
      onDone()
    } catch (e) {
      if ((e as Error).message === 'totp_required') {
        if (asking) setError(W.codeDidNotWork)
        setAsking(true)
        return
      }
      if ((e as Error).message === 'email_unverified') {
        setUnconfirmed(true)
        return
      }
      if (e instanceof Refused && e.status === 429) {
        setError(e.message)
        return
      }
      if (!(e instanceof Refused) || e.status >= 500) {
        setError('Could not reach Recipe Room. Check your connection and try again.')
        return
      }
      // Not "no such account" or "wrong password": which one it was is
      // information about who has an account here.
      setError(W.wrongPassword)
    }
  }

  /* Back from Google or Apple, the ticket is traded in a moment, and the
     product is what comes next: a screen that says "Signing you in" between
     the provider and the work was one more page on the way in. The canvas,
     and then the app. */
  if (trading) return <div data-signing-in className="min-h-dvh bg-canvas" />
  if (linked && forTheApp) return <LinkedBackToDesktop linked={linked} />
  /* Never traded here: the way back to the app. */
  if (handoff && forTheApp) return edition.desktop ? <edition.desktop.BackToApp handoff={handoff} /> : <BackToDesktop handoff={handoff} />
  if (waiting && native) return <DesktopWaiting code={nativeCode} onCancel={giveUp} />
  if (waiting && app) return <app.Waiting onCancel={giveUp} />
  if (unconfirmed && noMail)
    return (
      <AuthShell title={ACCESS.unconfirmedTitle}>
        <div data-testid="unconfirmed-no-mail" className="flex flex-col items-center gap-4 text-center">
          <p className="text-md leading-[1.5] text-ink-2">{ACCESS.unconfirmedNoMail}</p>
          <button type="button" onClick={() => setUnconfirmed(false)} className="text-base text-accent">
            {W.backToSignIn}
          </button>
        </div>
      </AuthShell>
    )
  if (unconfirmed)
    return (
      <AuthShell title={W.checkEmail}>
        <CheckEmail
          email={email.trim()}
          resend={() =>
            signIn(email, password).then(
              () => {
                // Confirmed meanwhile, in another tab: in.
                onDone()
                return true
              },
              (e: Error) => e.message === 'email_unverified',
            )
          }
          back={{ label: W.backToSignIn, go: () => setUnconfirmed(false) }}
        />
      </AuthShell>
    )

  return (
    <AuthShell title={ticketed ? W.oneMoreStep : W.signInToRecipeRoom}>
      {removed !== null && (
        <p
          role="status"
          data-testid="removed-notice"
          className="mb-2 rounded-[12px] px-4 py-3 text-base leading-[1.4] bg-surface text-ink"
          style={{ boxShadow: 'inset 0 0 0 1px var(--line)' }}
        >
          {removed ? W.removedFrom(removed) : W.removedFromIt}
        </p>
      )}
      {!ticketed && <ProviderButtons {...(app || native ? { onProvider: viaBrowser } : {})} />}
      {/* A real form, so a password manager knows this is the sign-in and
          offers to keep what was typed — and only here and on the other
          ways in. The button and the key press are the form's one submit,
          and both read the fields themselves: state here can be one render
          behind the last character typed. */}
      <form
        data-testid="sign-in-form"
        method="post"
        noValidate
        className="contents"
        onSubmit={(e) => {
          e.preventDefault()
          const typed = new FormData(e.currentTarget)
          const said = (k: string, or: string) => {
            const v = typed.get(k)
            return typeof v === 'string' ? v : or
          }
          void submit(said('password', password), said('code', code))
        }}
      >
        {!ticketed && (
          <>
            <input
              className={field}
              style={fieldLook}
              placeholder={W.email}
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <PasswordField rule={false} value={password} onChange={setPassword} />
          </>
        )}
        {asking && (
          <input
            autoFocus
            data-testid="sign-in-code"
            className={field}
            style={fieldLook}
            placeholder={W.codeOrRecovery}
            name="code"
            autoComplete="one-time-code"
            autoCapitalize="off"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        )}
        {error && (
          <p role="alert" className="text-base leading-[1.4] text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="mt-2 h-11 rounded-[var(--r-row)] text-md font-medium transition-transform active:scale-[0.98]"
          style={primaryLook}
        >
          {HEADS.signIn}
        </button>
      </form>
      {viaApp && (app || native) && (
        <button type="button" data-testid="mac-sign-in-cancel" onClick={giveUp} className="mt-2 self-center text-base text-accent">
          {app?.say.cancel ?? 'Cancel sign-in'}
        </button>
      )}
      {!ticketed && (
        <p className="mt-2 flex justify-between text-base text-ink-3">
          <a href="/forgot" data-testid="to-forgot" className="text-accent">
            {W.forgot}
          </a>
          {edition.showWorkspaceCreation && (
            <a href="/signup" className="text-accent">
              {W.createWorkspace}
            </a>
          )}
        </p>
      )}
    </AuthShell>
  )
}
