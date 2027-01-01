import { expect, test } from '@playwright/test'
import { login, openProject } from './helpers.js'

/**
 * On a phone what makes something slides up from the foot; on a wider screen
 * it is a window in the middle — `docs/specs/narrow.md`.
 */
const panel = '[data-dialog-panel]'

test('on a wide screen a task is made in a window in the middle', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('create-new-task').click()
  await expect(page.getByTestId('new-title')).toBeFocused()
  await expect(page.locator(`${panel}[data-sheet]`)).toHaveCount(0)
  await expect.poll(async () => (await page.locator(panel).boundingBox())!.x).toBe((1440 - 800) / 2)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a project is made in a sheet on the foot, and Search comes before More', async ({ page }) => {
    await login(page)
    await expect(page.locator('[data-phone-tabs] button').nth(3)).toHaveAttribute('data-testid', 'tab-search')
    await expect(page.locator('[data-phone-tabs] button').nth(4)).toHaveAttribute('data-testid', 'tab-more')
    await page.getByTestId('tab-projects-all').tap()
    await page.locator('button:visible').filter({ hasText: 'New project' }).first().tap()
    await expect
      .poll(async () => {
        const b = (await page.locator(panel).boundingBox())!
        return { x: b.x, width: b.width, foot: b.y + b.height, part: b.height < 500 }
      })
      .toEqual({ x: 0, width: 390, foot: 844, part: true })
    const name = `Pantry ${Date.now()}`
    await page.getByTestId('new-title').fill(name)
    await page.getByTestId('make').tap()
    await expect(page.locator(panel)).toHaveCount(0)
    await expect(page.locator('main').getByText(name).first()).toBeVisible()
  })
})
