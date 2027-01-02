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

  for (const [tool, button, field] of [
    ['messages', 'create-new-channel', 'draft-new-channel'],
    ['tasks', 'create-new-task', 'new-title'],
  ] as const) {
    test(`the ${tool} draft survives turning the phone sideways`, async ({ page }) => {
      await login(page)
      const ws = new URL(page.url()).pathname.split('/')[1]
      await page.goto(`/${ws}/website/${tool}`)
      await page.locator('[data-phone-make]').getByTestId(button).tap()
      const name = page.getByTestId(field)
      await name.fill('pantry')
      await page.setViewportSize({ width: 844, height: 390 })
      await expect(page.locator(panel)).toBeVisible()
      await expect(page.locator(`${panel}[data-sheet]`)).toHaveCount(0)
      await expect(name).toHaveValue('pantry')
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(page.locator(`${panel}[data-sheet]`)).toBeVisible()
      await expect(name).toHaveValue('pantry')
    })
  }

  test('a project is made in a sheet on the foot, and Search comes before More', async ({ page }) => {
    await login(page)
    await expect(page.locator('[data-phone-tabs] button').nth(3)).toHaveAttribute('data-testid', 'tab-search')
    await expect(page.locator('[data-phone-tabs] button').nth(4)).toHaveAttribute('data-testid', 'tab-more')
    await page.getByTestId('tab-projects-all').tap()
    await page.locator('[data-phone-make]').getByRole('button', { name: 'New project' }).tap()
    await expect
      .poll(async () => {
        const b = (await page.locator(panel).boundingBox())!
        return { x: b.x, width: b.width, foot: b.y + b.height, part: b.height < 500 }
      })
      .toEqual({ x: 0, width: 390, foot: 844, part: true })
    const name = `Pantry ${Date.now()}`
    await page.getByTestId('new-title').fill(name)
    /* Safari may pan the visual viewport down as well as shorten it. */
    await page.evaluate(() => {
      const root = document.documentElement
      root.style.setProperty('--app-h', '480px')
      root.style.setProperty('--vv-top', '64px')
    })
    await expect
      .poll(async () => {
        const b = (await page.locator(panel).boundingBox())!
        return Math.round(b.y + b.height)
      })
      .toBe(544)
    await page.getByTestId('make').tap()
    await expect(page.locator(panel)).toHaveCount(0)
    await expect(page.locator('main').getByText(name).first()).toBeVisible()
  })
})
