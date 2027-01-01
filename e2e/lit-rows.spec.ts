import { expect, test } from '@playwright/test'
import { login, openSettings } from './helpers.js'

/**
 * A column of places under the pointer, in both themes: a control's hover is
 * a wash its name is read through, and the open row is filled, a step past
 * the hover beside it.
 */
for (const theme of ['light', 'dark'] as const)
  test(`the hover is a wash and the open row is past it, in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
    await login(page)
    const shot = async (name: string, clip: { x: number; y: number; width: number; height: number }) => {
      if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/lit-${theme}-${name}.png`, clip })
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const workspace = page.getByTestId('workspace-menu').first()
    await workspace.hover()
    /* See-through: what is over the workspace's name must not hide it. */
    const seen = await workspace.evaluate((el) => {
      const c = document.createElement('canvas').getContext('2d')!
      c.fillStyle = getComputedStyle(el, '::after').backgroundColor
      c.fillRect(0, 0, 1, 1)
      return c.getImageData(0, 0, 1, 1).data[3]!
    })
    expect(seen).toBeGreaterThan(0)
    expect(seen).toBeLessThan(64)
    await page.waitForTimeout(200)
    await shot('workspace', { x: 0, y: 0, width: 520, height: 220 })

    await openSettings(page, 'preferences')
    const column = page.locator('[data-settings-column]')
    await column.getByTestId('settings-section-notifications').hover()
    await page.waitForTimeout(400)
    const box = (await column.boundingBox())!
    await shot('settings', { x: 0, y: 0, width: box.x + box.width + 40, height: 420 })
    /* How far each ground is from the column's own, as drawn: a strip inside
       the row's end, where nothing is written. */
    const grounds = async () => {
      const at = async (id: string) => {
        const r = (await column.getByTestId(`settings-section-${id}`).boundingBox())!
        return { x: r.x + r.width - 20, y: r.y + r.height / 2, width: 1, height: 1 }
      }
      const read = async (clip: { x: number; y: number; width: number; height: number }) => {
        const png = (await page.screenshot({ clip })).toString('base64')
        return page.evaluate(async (src) => {
          const img = new Image()
          img.src = `data:image/png;base64,${src}`
          await img.decode()
          const c = document.createElement('canvas').getContext('2d')!
          c.drawImage(img, 0, 0)
          return c.getImageData(0, 0, 1, 1).data[0]!
        }, png)
      }
      const [open, lit, rest] = [await at('preferences'), await at('notifications'), await at('profile')]
      const ground = await read(rest)
      return { open: Math.abs((await read(open)) - ground), lit: Math.abs((await read(lit)) - ground) }
    }
    const { open, lit } = await grounds()
    expect(lit).toBeGreaterThan(4)
    expect(open).toBeGreaterThan(lit)
  })
