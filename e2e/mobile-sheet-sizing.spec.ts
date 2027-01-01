import { expect, test, type Locator } from '@playwright/test'
import { login } from './helpers'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

const bounds = (panel: Locator) =>
  panel.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const vv = window.visualViewport!
    return { top: r.top, bottom: r.bottom, height: r.height, visibleTop: vv.offsetTop, visibleBottom: vv.offsetTop + vv.height }
  })

test('a task sheet grows with its content and keeps its actions visible as the keyboard opens and closes', async ({ page }) => {
  await login(page)
  await page.keyboard.press('c')
  const dialog = page.getByTestId('new-task')
  const panel = dialog.locator('..')
  await expect(dialog).toBeVisible()
  await expect(panel).toHaveAttribute('data-sheet')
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
