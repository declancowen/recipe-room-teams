import { expect, test, type Locator } from '@playwright/test'
import { login } from './helpers'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

const bounds = (panel: Locator) =>
  panel.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const vv = window.visualViewport!
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      height: r.height,
      visibleTop: vv.offsetTop,
      visibleBottom: vv.offsetTop + vv.height,
    }
  })

test('a task sheet grows with its content and keeps its actions visible as the keyboard opens and closes', async ({ page }) => {
  await login(page)
  await page.keyboard.press('c')
  const dialog = page.getByTestId('new-task')
  const panel = dialog.locator('..')
  await expect(dialog).toBeVisible()
  await expect(panel).toHaveAttribute('data-sheet')
  /* Edge to edge: a phone's sheet keeps no margin at either side. */
  expect(await bounds(panel)).toMatchObject({ left: 0, right: 390 })
  const short = (await bounds(panel)).height
  expect(short).toBeLessThan(760)

  await page.getByTestId('new-task-body').click()
  await page.keyboard.insertText(Array.from({ length: 24 }, (_, i) => `Line ${i + 1}: enough detail to make this task grow.`).join('\n'))
  await expect.poll(async () => (await bounds(panel)).height).toBeGreaterThan(short + 30)

  for (const height of [480, 844, 480, 844]) {
    await page.setViewportSize({ width: 390, height })
    await expect
      .poll(async () => {
        const r = await bounds(panel)
        return r.top >= r.visibleTop - 1 && r.bottom <= r.visibleBottom + 1 && r.height > 100
      })
      .toBe(true)
    const make = await page.getByTestId('make').boundingBox()
    expect(make).not.toBeNull()
    expect(make!.y).toBeGreaterThanOrEqual(0)
    expect(make!.y + make!.height).toBeLessThanOrEqual(height)
  }
  await page.getByTestId('new-title').fill('A draft kept while its sheet resizes')
  await expect(page.getByTestId('new-task-body')).toContainText('Line 24:')
})

test('a page’s name and the line under it share the row of its actions, on a phone and a tablet', async ({ page }) => {
  await login(page)
  const bar = page.locator('[data-top-bar]')
  for (const width of [390, 820]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(bar.locator('[data-bar-title]')).toContainText('My Tasks')
    await expect(bar.locator('[data-bar-under]')).toContainText('due today')
    /* Nothing of the head is left in a row of its own. */
    await expect(page.locator('[data-page-head]')).toHaveText('', { useInnerText: true })
    const name = (await bar.locator('[data-bar-title]').boundingBox())!
    const bell = (await bar.getByTestId('nav-notifications').boundingBox())!
    expect(name.x + name.width).toBeLessThanOrEqual(bell.x)
    expect(Math.abs(name.y + name.height / 2 - bell.y - bell.height / 2)).toBeLessThanOrEqual(2)
    /* What the page makes is the phone's disc, and a wider window's first button. */
    await expect(bar.getByTestId('create-new-task')).toHaveCount(width < 640 ? 0 : 1)
    await expect(page.getByTestId('create-new-task')).toBeVisible()
  }
})
