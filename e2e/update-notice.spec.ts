import { test, expect, type Page } from '@playwright/test'
import { login } from './helpers.js'

/*
 * "A new version is out" on a server of one's own,
 *
 * The check's server is the service's edition, which has no instance
 * owners and sends no `server`; a community server at `0.0.0` would show
 * no notice either, by rule. So the screen is given what a released
 * server of one's own tells its owner: `/api/me`'s real answer with
 * `instance` among `can` and a `server`, and `/api/instance` whole. What
 * is under test is the retained security indicator and operational health;
 * the inherited release panel is not part of the Recipe Room UI —
 * and the server's half is `server/test/updates.test.ts` and
 * `server/test/instance.test.ts`.
 */

type Latest = { version: string; url: string; published_at: string; security: boolean } | null

async function asOwner(page: Page, server: { current: string; commit: string; check: boolean; latest: Latest }) {
  await page.route(
    (u) => u.pathname === '/api/me',
    async (r) => {
      if (r.request().method() !== 'GET') return r.continue()
      const res = await r.fetch()
      const body = (await res.json()) as { can: string[]; actor: { id: string; name: string } }
      await r.fulfill({ response: res, json: { ...body, can: [...body.can, 'instance'], server } })
    },
  )
  await page.route(
    (u) => u.pathname === '/api/instance',
    (r) =>
      r.fulfill({
        json: {
          sign_up_open: false,
          owners: [
            {
              actor_id: '00000000-0000-0000-0000-000000000001',
              name: 'Owner',
              email: 'owner@example.com',
              added_at: '2026-11-01T00:00:00Z',
            },
          ],
          mail: true,
          version: server,
        },
      }),
  )
}

const NOTES = 'https://github.com/usetuff/tuff/releases/tag/v1.3.0'

test('a security release keeps the owner indicator without an inherited release panel', async ({ page }) => {
  await asOwner(page, {
    current: '1.2.0',
    commit: 'abc1234',
    check: true,
    latest: { version: '1.3.0', url: NOTES, published_at: '2026-11-10T12:00:00Z', security: true },
  })
  await login(page)
  const face = page.getByTestId('my-presence')
  await expect(face).toBeVisible({ timeout: 20_000 })
  await expect(face.getByTestId('security-dot')).toBeVisible()
  await expect(face.getByRole('img', { name: 'A security update is available' })).toBeVisible()

  await face.click()
  const door = page.getByTestId('nav-instance')
  await expect(door).toBeVisible()
  await expect(door.getByTestId('security-dot')).toBeVisible()
  await door.click()

  const instance = page.getByTestId('instance')
  await expect(instance).toBeVisible({ timeout: 15_000 })
  await expect(instance.getByTestId('instance-version')).toHaveCount(0)
  await expect(instance.getByRole('link', { name: 'Release notes' })).toHaveCount(0)
  expect(page.url()).toMatch(/\/instance$/)
})

test('an ordinary release has no security dot or inherited version panel', async ({ page }) => {
  await asOwner(page, {
    current: '1.2.0',
    commit: 'abc1234',
    check: false,
    latest: {
      version: '1.2.1',
      url: 'https://github.com/usetuff/tuff/releases/tag/v1.2.1',
      published_at: '2026-11-10T12:00:00Z',
      security: false,
    },
  })
  await login(page)
  const face = page.getByTestId('my-presence')
  await expect(face).toBeVisible({ timeout: 20_000 })
  await expect(face.getByTestId('security-dot')).toHaveCount(0)
  await face.click()
  await expect(page.getByTestId('nav-instance').getByTestId('security-dot')).toHaveCount(0)
  await page.getByTestId('nav-instance').click()

  await expect(page.getByTestId('instance')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('instance-version')).toHaveCount(0)
  await expect(page.getByText('Checking for new versions is off.')).toHaveCount(0)
})

test('a current server has no inherited version panel or security dot', async ({ page }) => {
  await asOwner(page, { current: '1.3.0', commit: 'abc1234', check: true, latest: null })
  await login(page)
  const face = page.getByTestId('my-presence')
  await expect(face).toBeVisible({ timeout: 20_000 })
  await expect(face.getByTestId('security-dot')).toHaveCount(0)
  await face.click()
  await page.getByTestId('nav-instance').click()
  await expect(page.getByTestId('instance')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('instance-version')).toHaveCount(0)
})

/*
 * Whether the server is working. The server's half is given (its own tests are
 * `server/test/instance.test.ts`); the socket row is real, opened through
 * the preview to the server as the page's own sockets are.
 */
type Health = {
  worker: { seen_at: string | null; cleared_at: string | null; alive: boolean; clearing: boolean }
  storage: { kind: 'disk' | 'bucket'; failed: 'write' | 'read' | 'remove' | null }
  app_url: 'same' | 'other' | 'unset'
  database: { current: boolean }
}
const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString()
const HEALTHY: Health = {
  worker: { seen_at: ago(40), cleared_at: ago(1200), alive: true, clearing: true },
  storage: { kind: 'disk', failed: null },
  app_url: 'same',
  database: { current: true },
}

async function healthSays(page: Page, initial: Health) {
  const asked: string[] = []
  let answer = initial
  await page.route(
    (u) => u.pathname === '/api/instance/health',
    (r) => {
      asked.push(r.request().url())
      return r.fulfill({ json: answer })
    },
  )
  return {
    asked,
    answerWith: (next: Health) => {
      answer = next
    },
  }
}

async function openServerSettings(page: Page) {
  await login(page)
  const face = page.getByTestId('my-presence')
  await expect(face).toBeVisible({ timeout: 20_000 })
  await face.click()
  await page.getByTestId('nav-instance').click()
  await expect(page.getByTestId('instance-health')).toBeVisible({ timeout: 15_000 })
}

test('health: five rows, green where it works, and a red one says what to do', async ({ page }) => {
  await asOwner(page, { current: '1.3.0', commit: 'abc1234', check: true, latest: null })
  const { asked } = await healthSays(page, { ...HEALTHY, app_url: 'other' })
  await openServerSettings(page)
  const health = page.getByTestId('instance-health')
  await expect(health.locator('[data-testid^="instance-health-"][data-state]')).toHaveCount(5)

  const row = (id: string) => page.getByTestId(`instance-health-${id}`)
  await expect(row('worker')).toHaveAttribute('data-state', 'ok')
  await expect(row('worker')).toContainText('Running. Last seen')
  await expect(row('storage')).toHaveAttribute('data-state', 'ok')
  await expect(row('storage')).toContainText('Files can be saved, read and deleted.')
  await expect(row('database')).toHaveAttribute('data-state', 'ok')
  /* The socket, for real: through the preview to the server and closed at once. */
  await expect(row('socket')).toHaveAttribute('data-state', 'ok', { timeout: 10_000 })
  await expect(row('socket')).toContainText('Connected.')
  /* The address: red, and the hint names this page's own address. */
  const origin = new URL(page.url()).origin
  await expect(row('address')).toHaveAttribute('data-state', 'bad')
  await expect(row('address')).toContainText(`APP_URL isn’t this address`)
  await expect(row('address')).toContainText(origin)
  await expect(row('address').getByRole('img', { name: 'Needs attention' })).toBeVisible()
  /* The page sent its origin, and nothing else. */
  expect(asked.length).toBeGreaterThanOrEqual(1)
  expect(new URL(asked[0]!).searchParams.get('origin')).toBe(origin)
})

test('health: a stopped worker, storage that will not save and a database behind are red; Check again asks again', async ({ page }) => {
  await asOwner(page, { current: '1.3.0', commit: 'abc1234', check: true, latest: null })
  const { asked, answerWith } = await healthSays(page, {
    worker: { seen_at: ago(3 * 3600), cleared_at: ago(4 * 3600), alive: false, clearing: false },
    storage: { kind: 'bucket', failed: 'write' },
    app_url: 'same',
    database: { current: false },
  })
  await openServerSettings(page)
  const row = (id: string) => page.getByTestId(`instance-health-${id}`)
  await expect(row('worker')).toHaveAttribute('data-state', 'bad')
  await expect(row('worker')).toContainText('Not running.')
  await expect(row('worker')).toContainText('Start the worker.')
  await expect(row('worker')).toContainText('Last seen 3 hours ago.')
  await expect(row('storage')).toHaveAttribute('data-state', 'bad')
  await expect(row('storage')).toContainText('Couldn’t save a test file.')
  await expect(row('database')).toHaveAttribute('data-state', 'bad')
  await expect(row('database')).toContainText('Restart the app')
  await expect(row('address')).toHaveAttribute('data-state', 'ok')

  const again = page.getByTestId('instance-health-again')
  await expect(again).toBeEnabled({ timeout: 10_000 })
  const before = asked.length
  /* Initial reads can repeat under React StrictMode; recovery happens only
     when the operator asks again, not on an arbitrary second request. */
  answerWith(HEALTHY)
  await again.click()
  await expect(row('worker')).toHaveAttribute('data-state', 'ok')
  await expect(row('storage')).toHaveAttribute('data-state', 'ok')
  await expect(row('database')).toHaveAttribute('data-state', 'ok')
  expect(asked.length).toBe(before + 1)
})
