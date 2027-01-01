import { expect, test, type Locator } from '@playwright/test'
import { docKept, login, make, openProject } from './helpers.js'

async function hit(menu: Locator) {
  return menu.evaluate((el) => {
    const row = el.querySelector<HTMLElement>('[data-block]')!
    const box = row.getBoundingClientRect()
    return row.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  })
}

test('the plus opens a usable block menu above the new-task dialog', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('create-new-task').click()
  await page.getByTestId('new-title').fill(`Blocks ${Date.now()}`)
  const body = page.getByTestId('new-task-body')
  await body.click()
  const add = page.getByTestId('block-menu')
  await add.focus()
  await page.keyboard.press('Enter')
  const menu = page.getByTestId('block-list')
  await expect(menu).toBeVisible()
  await expect.poll(() => hit(menu)).toBe(true)
  await menu.locator('[data-block="bullets"]').click()
  await page.keyboard.type('From the plus')
  await expect(body.locator('ul li')).toHaveText('From the plus')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await add.focus()
  await page.keyboard.press('Space')
  await expect(menu).toBeVisible()
  await expect(body).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await add.click()
  await expect.poll(() => hit(menu)).toBe(true)
  await page.keyboard.press('Escape')
  await page.keyboard.type('/table')
  await page.keyboard.press('Escape')
  await page.keyboard.type(' ')
  await expect(menu).toHaveCount(0)
  await expect(body).toContainText('/table ')
  for (let i = 0; i < 7; i++) await page.keyboard.press('Backspace')
  await page.keyboard.type('/table')
  await expect.poll(() => hit(menu)).toBe(true)
  await page.keyboard.press('Enter')
  await expect(body.locator('table tr')).toHaveCount(3)
})

for (const mode of ['full', 'side', 'centre'] as const) {
  test(`slash keyboard and menu scrolling insert a table in a ${mode} task`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript((how) => localStorage.setItem('open-tasks-in', how), mode)
    await login(page)
    await openProject(page, 'Website')
    const title = `Slash ${mode} ${Date.now()}`
    await make(page, page.getByTestId('create-new-task'), title)
    await page.locator('[data-open-task]').filter({ hasText: title }).click()
    const body = page.getByTestId('task-body')
    await body.click()
    await page.keyboard.type('/')
    const menu = page.getByTestId('block-list')
    await expect(menu).toBeVisible()
    await expect.poll(() => hit(menu)).toBe(true)
    await page.keyboard.press('End')
    await expect(menu.locator('[data-chosen]')).toHaveAttribute('data-block', 'file')
    await expect.poll(() => menu.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    await page.keyboard.press('Home')
    await expect(menu.locator('[data-chosen]')).toHaveAttribute('data-block', 'h1')
    await page.keyboard.press('PageDown')
    await expect(menu.locator('[data-chosen]')).not.toHaveAttribute('data-block', 'h1')
    await page.keyboard.press('PageUp')
    await expect(menu.locator('[data-chosen]')).toHaveAttribute('data-block', 'h1')
    await menu.hover()
    await page.mouse.wheel(0, 300)
    await expect.poll(() => menu.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    await page.keyboard.press('Home')
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown')
    await expect(menu.locator('[data-chosen]')).toHaveAttribute('data-block', 'table')
    const chosen = menu.locator('[data-chosen]')
    await expect
      .poll(() =>
        chosen.evaluate((el) => {
          const row = el.getBoundingClientRect()
          const list = el.parentElement!.getBoundingClientRect()
          return row.top >= list.top && row.bottom <= list.bottom
        }),
      )
      .toBe(true)
    await page.keyboard.press('Enter')
    await expect(body.locator('table tr')).toHaveCount(3)
    await expect(body).not.toContainText('/')
    await page.keyboard.type('Kept cell')
    await page.getByTestId('task-title').click()
    await expect(page.locator('[data-unsaved]')).toHaveCount(0)
    await page.reload()
    await expect(page.getByTestId('task-body').locator('th').first()).toHaveText('Kept cell')
  })
}

test('document slash commands insert bullets and tables and persist through collaboration', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-files').click()
  await page.getByTestId('docs-add').click()
  await page.getByTestId('create-new-document').click()
  await expect(page.locator('[data-together]')).toBeVisible({ timeout: 15_000 })
  const body = page.getByTestId('file-body')
  await body.click()
  await page.keyboard.type('/bullet')
  await page.keyboard.press('Enter')
  await page.keyboard.type('A document bullet')
  await expect(body.locator('ul li')).toHaveText('A document bullet')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/table')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Document cell')
  await expect(body.locator('table th').first()).toHaveText('Document cell')
  await page.getByTestId('file-name').click()
  await docKept(page, 'A document bullet', 'Document cell', '"table"')
  await page.reload()
  await expect(page.getByTestId('file-body').locator('ul li')).toHaveText('A document bullet')
  await expect(page.getByTestId('file-body').locator('table th').first()).toHaveText('Document cell')
})

test('ordinary slashes stay literal and slash commands do not interrupt a code block', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('create-new-task').click()
  const body = page.getByTestId('new-task-body')
  await body.click()
  await page.keyboard.type('and/or')
  await expect(page.getByTestId('block-list')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await page.keyboard.type('/code')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/table')
  await expect(page.getByTestId('block-list')).toHaveCount(0)
  await expect(page.getByTestId('block-menu')).toHaveCount(0)
  await expect(body.locator('pre')).toHaveText('/table')
  await expect(body.locator('table')).toHaveCount(0)
})

for (const picker of ['no-results', 'references'] as const) {
  test(`Escape dismisses the ${picker} picker before closing the task dialog`, async ({ page }) => {
    await login(page)
    await openProject(page, 'Website')
    await page.getByTestId('create-new-task').click()
    const title = page.getByTestId('new-title')
    await title.fill(`Escape ${picker}`)
    const body = page.getByTestId('new-task-body')
    await body.click()
    if (picker === 'no-results') {
      await page.keyboard.type('/unmatchedcommand')
      await expect(page.getByTestId('block-list')).toHaveCount(0)
    } else {
      await page.getByTestId('block-menu').click()
      await page.locator('[data-block="ref"]').click()
      await expect(page.locator('[data-ref-list]')).toBeVisible()
    }
    await expect(page.locator('[data-editor-menu]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-editor-menu]')).toHaveCount(0)
    await expect(title).toHaveValue(`Escape ${picker}`)
    await expect(body).toHaveText(picker === 'no-results' ? '/unmatchedcommand' : '')
    await page.keyboard.press('Escape')
    await expect(title).toHaveCount(0)
  })
}

test('the plus stands between a peek’s edge and its words, beside it and over the page', async ({ page }) => {
  /* Narrow enough for the centre peek to lie over the sidebar. */
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.addInitScript(() => localStorage.setItem('open-tasks-in', 'side'))
  await login(page)
  await openProject(page, 'Website')
  const title = `Plus ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)
  await page.locator('[data-open-task]').filter({ hasText: title }).click()
  const body = page.getByTestId('task-body')
  await body.click()
  /* Left of the words, and wholly inside the frame it belongs to. */
  const stands = () =>
    page.evaluate(() => {
      const at = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const plus = document.querySelector('[data-testid="block-menu"]')?.getBoundingClientRect()
      if (!plus) return 'no plus'
      if (plus.left < at('[data-task-in]').left) return 'over the edge'
      return plus.right > at('[data-testid="task-body"]').left + 1 ? 'over the words' : 'in the margin'
    })
  await expect.poll(stands).toBe('in the margin')
  /* Pressed without taking the caret, as Safari does. */
  await page.getByTestId('task-in-centre').evaluate((b: HTMLElement) => b.click())
  await expect(page.getByRole('dialog', { name: title })).toBeVisible()
  await expect.poll(stands).toBe('in the margin')
  await page.getByTestId('task-in-side').evaluate((b: HTMLElement) => b.click())
  await expect.poll(stands).toBe('in the margin')
})
