import { expect, test } from '@playwright/test'
import { login, openProject } from './helpers.js'

/**
 * In the desktop app the system draws the window's buttons over the tab
 * strip, at a fixed height. The offline band goes under the strip, so they
 * stay beside the strip's own controls — `docs/specs/offline.md`.
 */
test('the offline band leaves the desktop title bar where it is', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.addInitScript(() =>
    Object.assign(window, { recipeRoomDesktop: { platform: 'darwin', onCommand: () => () => {}, setChrome() {} } }),
  )
  await login(page)
  await openProject(page, 'Website')
  const box = async (at: string) => (await page.locator(at).first().boundingBox())!
  const shell = '[data-app-shell]'
  const strip = '[data-tab-strip]'
  expect(await box(strip)).toMatchObject({ y: 0, height: 44 })
  expect(await box(shell)).toMatchObject({ y: 0, height: 800 })

  await context.setOffline(true)
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))
  const band = '[data-offline-band="offline"]'
  await expect(page.locator(band)).toBeVisible({ timeout: 15_000 })
  expect(await box(strip)).toMatchObject({ y: 0, height: 44 })
  expect(await box(band)).toMatchObject({ y: 44, height: 28 })
  expect(await box(shell)).toMatchObject({ y: 0, height: 800 })
  /* The work starts under the band, and nothing spills past the window. */
  expect((await box('main')).y).toBeGreaterThanOrEqual(72)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(800)

  await context.setOffline(false)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.locator('[data-offline-band]')).toHaveCount(0, { timeout: 20_000 })
  expect((await box('main')).y).toBeLessThan(72)
})
