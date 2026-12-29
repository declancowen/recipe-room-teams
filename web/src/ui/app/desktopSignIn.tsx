import { useState } from 'react'
import { signInHeaders } from '../../data/api.js'
import { AuthShell, field, fieldLook, primaryLook } from '../Access.jsx'

export function DesktopWaiting({ code, onCancel }: { code: string; onCancel(): void }) {
  return (
    <AuthShell title="Continue in your browser">
      <p className="text-base text-ink-2">Finish signing in in your browser. When asked, type this code from Recipe Room:</p>
      <p data-testid="desktop-sign-in-code" className="text-center text-display font-semibold" aria-live="polite">
        {code}
      </p>
      <p className="text-base text-ink-2">Only use the code shown in this app. Then choose Open Recipe Room in your browser.</p>
      <button type="button" onClick={onCancel} className="mt-2 text-base text-accent">
        Cancel sign-in
      </button>
    </AuthShell>
  )
}

// This is a browser page, never an app-ticket exchange. The existing server
// checks the display code before the user explicitly opens the native link.
export function BackToDesktop({ handoff }: { handoff: string }) {
  const [code, setCode] = useState('')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function check() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const r = await fetch('/auth/oauth/desktop-code', {
        method: 'POST',
        headers: signInHeaders(),
        body: JSON.stringify({ handoff, code }),
      })
      if (r.ok) setReady(true)
      else
        setError(
          r.status === 400
            ? 'That code did not match. Use the code shown in the Recipe Room app.'
            : r.status === 429
              ? 'Too many attempts. Wait a few minutes and start again in the app.'
              : 'This sign-in has expired. Start again in the Recipe Room app.',
        )
    } catch {
      setError('Could not reach the server. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthShell title="Return to Recipe Room">
      {ready ? (
        <a
          data-testid="desktop-sign-in-return"
          href={`reciperoom-desktop://signin?handoff=${encodeURIComponent(handoff)}`}
          className="flex h-11 items-center justify-center rounded-[var(--r-row)] text-md font-medium"
          style={primaryLook}
        >
          Open Recipe Room
        </a>
      ) : (
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault()
            void check()
          }}
        >
          <p className="text-base text-ink-2">
            Enter the code shown in your Recipe Room app. Do not use a code from a message or another person.
          </p>
          <input
            aria-label="Code from Recipe Room"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className={field}
            style={fieldLook}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={32}
          />
          <button type="submit" disabled={busy} className="h-11 rounded-[var(--r-row)] text-md font-medium" style={primaryLook}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-base text-danger">
          {error}
        </p>
      )}
      <a href="/signin" className="text-base text-accent">
        Sign in in this browser instead
      </a>
    </AuthShell>
  )
}

export function LinkedBackToDesktop({ linked }: { linked: string }) {
  return (
    <AuthShell title="Return to Recipe Room">
      <p className="text-base text-ink-2">Return to the app to finish connecting this sign-in method to your account.</p>
      <a
        data-testid="desktop-link-return"
        href={`reciperoom-desktop://linked?linked=${encodeURIComponent(linked)}`}
        className="flex h-11 items-center justify-center rounded-[var(--r-row)] text-md font-medium"
        style={primaryLook}
      >
        Open Recipe Room
      </a>
    </AuthShell>
  )
}
