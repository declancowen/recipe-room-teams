import { test, expect, type Page } from '@playwright/test'
import { login } from './helpers.js'

/**
 * The strip of tabs across the top of a wide window —
 * `docs/specs/window-tabs.md`.
 */

const tabs = (page: Page) => page.getByTestId('tab')
const front = (page: Page) => page.locator('[data-tab] [aria-current="page"]')
const path = (page: Page) => new URL(page.url()).pathname

/** The projects in the column, each opened behind the page in hand from its row's own menu. */
async function openBehind(page: Page, nth: number): Promise<string> {
  const row = page.locator('aside [data-project]').nth(nth)
  const name = (await row.locator('[data-name]').textContent())!
  const was = await tabs(page).count()
  await row.click({ button: 'right' })
  await page.getByTestId('open-in-tab').click()
  await expect(tabs(page)).toHaveCount(was + 1)
  return name
}

test('a place opens in a tab of its own, and the arrows go between them', async ({ page }) => {
  await login(page)
  await page.getByTestId('nav-my').click()
  await expect(tabs(page)).toHaveCount(1)
  /* One tab has nothing to go between, and cannot be closed. */
  await expect(page.getByTestId('next-tab')).toHaveCount(0)
  await expect(page.getByTestId('close-tab')).toHaveCount(0)
  const home = path(page)
  const search = (await page.getByTestId('nav-search').boundingBox())!

  /* Behind the one in front: the page stays where it is. */
  const first = await openBehind(page, 0)
  expect(path(page)).toBe(home)
  await expect(tabs(page).nth(1)).toContainText(first)
  const second = await openBehind(page, 1)
  /* Beside the one it was opened from, as a browser does. */
  await expect(tabs(page).nth(1)).toContainText(second)

  /* The arrows are as large as the bar's other glyphs, before search, and
     move none of them. */
  for (const id of ['previous-tab', 'next-tab']) {
    const box = (await page.getByTestId(id).boundingBox())!
    expect(box.width).toBe(32)
    expect(box.height).toBe(32)
    expect(box.x + box.width).toBeLessThanOrEqual(search.x)
  }
  expect((await page.getByTestId('nav-search').boundingBox())!.x).toBe(search.x)

  await page.getByTestId('next-tab').click()
  await expect(front(page)).toContainText(second)
  await expect.poll(() => path(page)).not.toBe(home)
  await page.getByTestId('next-tab').click()
  await expect(front(page)).toContainText(first)
  /* Round the end, and back round it. */
  await page.getByTestId('next-tab').click()
  await expect.poll(() => path(page)).toBe(home)
  await page.getByTestId('previous-tab').click()
  await expect(front(page)).toContainText(first)
})

test('back returns to the tab as well as the place, and the tabs outlive a reload', async ({ page }) => {
  await login(page)
  await page.getByTestId('nav-my').click()
  const home = path(page)
  const name = await openBehind(page, 0)

  await tabs(page).nth(1).click()
  await expect(front(page)).toContainText(name)
  await expect.poll(() => path(page)).not.toBe(home)
  const there = path(page)

  await page.getByTestId('tabs-back').click()
  await expect.poll(() => path(page)).toBe(home)
  await expect(tabs(page).nth(0)).toHaveAttribute('aria-current', 'page')
  await page.getByTestId('tabs-forward').click()
  await expect.poll(() => path(page)).toBe(there)
  await expect(tabs(page).nth(1)).toHaveAttribute('aria-current', 'page')

  await page.reload()
  await expect(tabs(page)).toHaveCount(2, { timeout: 15_000 })
  await expect(front(page)).toContainText(name)

  /* Closed, the one beside it comes forward, and the last one stays. */
  await page.getByTestId('close-tab').nth(1).click()
  await expect(tabs(page)).toHaveCount(1)
  await expect.poll(() => path(page)).toBe(home)
  await expect(page.getByTestId('close-tab')).toHaveCount(0)
  await expect(page.locator('[data-tab-gone]')).toHaveCount(0)
})

test('with more tabs than fit, the arrows bring the one they choose into view', async ({ page }) => {
  await login(page)
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.getByTestId('nav-my').click()
  for (let n = 1; n < 14; n++) {
    await page.getByTestId('new-tab').click()
    await expect(tabs(page)).toHaveCount(n + 1)
  }
  const inView = () =>
    page.evaluate(() => {
      const it = document.querySelector('[data-tab] [aria-current="page"]')!.closest('[data-tab]')!
      const box = it.getBoundingClientRect()
      const row = it.parentElement!.getBoundingClientRect()
      return box.width >= 72 && box.left >= row.left - 1 && box.right <= row.right + 1
    })
  await expect.poll(inView).toBe(true)
  /* From the last round to the first, at the row's other end. */
  await page.getByTestId('next-tab').click()
  await expect(tabs(page).first()).toHaveAttribute('aria-current', 'page')
  await expect.poll(inView).toBe(true)
  await page.getByTestId('previous-tab').click()
  await expect(tabs(page).last()).toHaveAttribute('aria-current', 'page')
  await expect.poll(inView).toBe(true)
  /* And nothing at the bar's end was pushed out of the window. */
  const me = (await page.getByTestId('my-presence').boundingBox())!
  expect(me.x + me.width).toBeLessThanOrEqual(1100)
})

test('the default app launch reuses its saved My Tasks tab', async ({ page }) => {
  await login(page)
  await page.getByTestId('nav-my').click()
  const home = path(page)
  const project = await openBehind(page, 0)
  await expect(tabs(page)).toHaveCount(2)

  // A new native window keeps localStorage and has no sessionStorage or
  // history stamp. Its configured root URL settles on this workspace.
  for (let launch = 0; launch < 2; launch++) {
    await page.evaluate(() => {
      for (const key of Object.keys(sessionStorage)) if (key.startsWith('tabs:')) sessionStorage.removeItem(key)
      history.replaceState(null, '', '/')
    })
    await page.reload()
    await expect(tabs(page)).toHaveCount(2, { timeout: 15_000 })
    await expect(front(page)).toHaveText('My Tasks')
    await expect.poll(() => path(page)).toBe(home)
    await expect(tabs(page).nth(1)).toContainText(project)
  }
})
