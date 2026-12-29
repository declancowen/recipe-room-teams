import { test, expect, type Page } from '@playwright/test'

const handoff = `hof_${'a'.repeat(43)}`
async function mocked(page: Page) {
  await page.route('**/api/**', (r) => r.fulfill({ status: 503, json: { error: { code: 'unavailable' } } }))
  await page.routeWebSocket(/\/ws(\?|$)/, (ws) => ws.close())
  await page.route('**/auth/providers', (r) =>
    r.fulfill({ json: { google: true, apple: false, github: false, oidc: true, oidc_name: 'Local SSO', mail: true, sign_up: false } }),
  )
}

test('a browser already signed in asks for the desktop code and returns the ticket without exchanging or replacing its session', async ({
  page,
}) => {
  await mocked(page)
  await page.addInitScript(() =>
    localStorage.setItem(
      'session',
      JSON.stringify({
        access_token: 'existing-browser',
        refresh_token: 'browser-r',
        actor_id: 'browser-person',
        workspace_id: null,
        nowhere: true,
        expires_in: 900,
        expires_at: Date.now() + 900_000,
      }),
    ),
  )
  let exchanges = 0
  await page.route('**/auth/oauth/exchange', (r) => {
    exchanges++
    return r.fulfill({ status: 401, json: { error: { code: 'unauthorized' } } })
  })
  await page.route('**/auth/oauth/desktop-code', (r) =>
    r.fulfill(
      r.request().postDataJSON().code === 'ABC-123' ? { json: { ok: true } } : { status: 400, json: { error: { code: 'wrong_code' } } },
    ),
  )
  await page.goto(`/signin?handoff=${handoff}&app_client=desktop`)
  await expect(page.getByRole('heading', { name: 'Return to Recipe Room' })).toBeVisible()
  await expect(page).not.toHaveURL(/handoff=/)
  await page.getByLabel('Code from Recipe Room').fill('wrong')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('did not match')
  await page.getByLabel('Code from Recipe Room').fill('ABC-123')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByTestId('desktop-sign-in-return')).toHaveAttribute('href', `reciperoom-desktop://signin?handoff=${handoff}`)
  expect(exchanges).toBe(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('session')!).actor_id)).toBe('browser-person')
})

test('the native Google and optional OIDC buttons use the bridge, can cancel and retry, and complete MFA in the app', async ({ page }) => {
  await mocked(page)
  await page.addInitScript(() => {
    const state = { provider: '', cancelled: 0 }
    let answer: ((value: unknown) => void) | undefined
    let trading = false
    Object.assign(window, {
      qaNative: state,
      qaAnswer: (value: unknown) => answer?.(value),
      tuffDesktop: {
        auth: {
          start: async (provider: string) => {
            state.provider = provider
            return { ok: true, attempt: 'attempt', code: 'ABC-123' }
          },
          wait: () =>
            new Promise((resolve) => {
              answer = resolve
            }),
          cancel: () => {
            state.cancelled++
            answer?.({ ok: false, reason: 'cancelled' })
          },
          code: async (_id: string, code: string) => {
            if (trading) return { ok: false, reason: 'busy' }
            trading = true
            await new Promise((resolve) => setTimeout(resolve, 20))
            trading = false
            return code === 'recovery-code'
              ? {
                  ok: true,
                  session: {
                    access_token: 'native-access',
                    refresh_token: 'native-refresh',
                    actor_id: 'native-person',
                    workspace_id: null,
                    nowhere: true,
                    expires_in: 900,
                  },
                }
              : { ok: false, reason: 'totp_required' }
          },
        },
      },
    })
  })
  await page.goto('/signin')
  await page.getByTestId('with-oidc').click()
  await expect(page.getByTestId('desktop-sign-in-code')).toHaveText('ABC-123')
  expect(await page.evaluate(() => (window as Window & { qaNative: { provider: string } }).qaNative.provider)).toBe('oidc')
  await page.getByRole('button', { name: 'Cancel sign-in' }).click()
  await page.getByTestId('with-google').click()
  await expect(page.getByTestId('desktop-sign-in-code')).toHaveText('ABC-123')
  await page.evaluate(() => (window as Window & { qaAnswer(value: unknown): void }).qaAnswer({ ok: false, reason: 'totp_required' }))
  await page.getByTestId('sign-in-code').fill('wrong')
  await page.getByTestId('sign-in-form').getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByTestId('sign-in-code').fill('recovery-code')
  await page.getByTestId('sign-in-form').evaluate((form) => {
    ;(form as HTMLFormElement).requestSubmit()
    ;(form as HTMLFormElement).requestSubmit()
  })
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('session') ?? '{}').actor_id)).toBe('native-person')
})

test('a native Account callback offers the fixed link return even when the browser has another session', async ({ page }) => {
  await mocked(page)
  await page.addInitScript(() =>
    localStorage.setItem(
      'session',
      JSON.stringify({
        access_token: 'browser',
        refresh_token: 'br',
        actor_id: 'other',
        workspace_id: null,
        nowhere: true,
        expires_at: Date.now() + 900_000,
      }),
    ),
  )
  const linked = `lkd_${'b'.repeat(43)}`
  await page.goto(`/signin?linked=${linked}&app_client=desktop`)
  await expect(page.getByTestId('desktop-link-return')).toHaveAttribute('href', `reciperoom-desktop://linked?linked=${linked}`)
  await expect(page).not.toHaveURL(/linked=/)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('session')!).actor_id)).toBe('other')
})

test('password sign-in distinguishes a rate limit and a server outage from wrong credentials', async ({ page }) => {
  await mocked(page)
  let status = 429
  await page.route('**/auth/login', (r) =>
    r.fulfill({ status, json: { error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } } }),
  )
  await page.goto('/signin')
  await page.getByPlaceholder('Email').fill('local@example.com')
  await page.getByTestId('sign-in-form').locator('input[name="password"]').fill('incorrect-password')
  await page.getByTestId('sign-in-form').getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Try again later.')
  status = 503
  await page.getByTestId('sign-in-form').getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Could not reach Recipe Room')
})
