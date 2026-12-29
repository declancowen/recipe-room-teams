import { test, expect, type Page } from '@playwright/test'
import { login } from './helpers.js'

/* Legacy browser state must not bring repository promotion back into Recipe Room. */

const DAY = 24 * 60 * 60 * 1000

/** This browser first opened the app `days` ago — before every page of the test. */
async function firstSeen(page: Page, days: number) {
  await page.addInitScript((at) => {
    try {
      localStorage.setItem('star-seen', at)
    } catch {
      // A frame with no storage draws no sidebar.
    }
  }, new Date(Date.now() - days * DAY).toISOString())
}

/** Removing the promotion must also leave GitHub free of automatic requests. */
function noGithub(page: Page) {
  const asked: string[] = []
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname
    if (host === 'github.com' || host.endsWith('.github.com') || host.endsWith('githubusercontent.com')) asked.push(r.url())
  })
  return asked
}

test('Recipe Room never asks for a GitHub star, including browsers with the old reminder due', async ({ page }) => {
  const asked = noGithub(page)
  await firstSeen(page, 30)
  await login(page)
  await expect(page.getByTestId('nav-my')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('star-card')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('nav-my')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('star-card')).toHaveCount(0)
  expect(asked).toEqual([])
})

test('server settings keep health without the GitHub promotion or inherited version panel', async ({ page }) => {
  const asked = noGithub(page)
  /* What a server of one's own answers its owner — as `update-notice.spec.ts`
     gives it; on the service nobody is an owner and the screen is not there. */
  await page.route(
    (u) => u.pathname === '/api/me',
    async (r) => {
      if (r.request().method() !== 'GET') return r.continue()
      const res = await r.fetch()
      const body = (await res.json()) as { can: string[] }
      await r.fulfill({
        response: res,
        json: { ...body, can: [...body.can, 'instance'], server: { current: '1.2.0', commit: 'abc1234', check: true, latest: null } },
      })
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
          version: { current: '1.2.0', commit: 'abc1234', check: true, latest: null },
        },
      }),
  )
  await login(page)
  /* Server settings is behind the owner's own face in the bar. */
  await page.getByTestId('my-presence').click()
  await page.getByTestId('nav-instance').click()
  await expect(page.getByTestId('instance-health')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('instance-star')).toHaveCount(0)
  await expect(page.getByTestId('instance-star-link')).toHaveCount(0)
  await expect(page.getByTestId('instance-version')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Star on GitHub' })).toHaveCount(0)
  expect(asked).toEqual([])
})
