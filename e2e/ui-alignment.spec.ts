import { expect, test } from '@playwright/test'
import { login, openProject } from './helpers.js'

test('My Tasks column labels align with status and facts as the pane narrows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await login(page)
  const title = `Alignment ${Date.now()} — a task with enough words to exercise the title column`
  await page.evaluate(async (title) => {
    const session = JSON.parse(localStorage.getItem('session') ?? '{}') as { access_token: string }
    const headers = { authorization: `Bearer ${session.access_token}`, 'x-api-version': '1', 'content-type': 'application/json' }
    const { actor } = await (await fetch('/api/me', { headers })).json()
    const { projects } = await (await fetch('/api/projects', { headers })).json()
    const made = await fetch(`/api/projects/${projects[0].id}/tasks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title, due_on: '2099-12-31', assignee_ids: [actor.id] }),
    })
    if (!made.ok) throw new Error(`Could not stage alignment task: ${made.status}`)
    localStorage.setItem('tuff:my-shut', '[]')
  }, title)
  await page.reload()
  const row = page.locator('[data-mine]').filter({ hasText: title })
  await expect(row).toBeVisible()
  const stats = page.locator('[data-person-stats]')
  await expect(stats).toBeVisible()
  const overview = (await stats.boundingBox())!
  const table = (await page.locator('[data-my-table]').boundingBox())!
  expect(table.y).toBeGreaterThan(overview.y + overview.height)
  await expect(page.locator('[data-my-table] [data-testid="my-view-list"]')).toBeVisible()

  for (const width of [1440, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 })
    const heading = page.locator('[data-my-columns]')
    await expect(heading).toBeVisible()
    await expect
      .poll(
        async () => {
          const labels = await heading.locator(':scope > span').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left))
          const facts = await row.evaluate((el) =>
            [el.children[0], el.children[2], el.children[3], el.children[4]].map((cell) => cell!.getBoundingClientRect().left),
          )
          return Math.max(...labels.map((left, i) => Math.abs(left - facts[i]!)))
        },
        { message: `Column alignment at ${width}px` },
      )
      .toBeLessThanOrEqual(1)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('[data-my-columns]')).toBeHidden()
  await expect(row.locator('[data-open-mine]')).toContainText(title)
  const subscribed = await page.locator('[data-my-table] [data-pick="subscribed"]').boundingBox()
  expect(subscribed!.x + subscribed!.width).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('a laptop calendar shows six complete weeks with its tray aligned', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tab-calendar').click()
  /* With both navigation columns open, the calendar correctly keeps the
     narrow pane for its days. Fold the project column so the laptop has
     room for the undated tray whose alignment this checks. */
  const fold = page.getByTestId('tools-fold')
  if ((await fold.getAttribute('aria-pressed')) !== 'true') await fold.click()
  await expect(page.locator('[data-tools-column]')).toHaveAttribute('data-folded', '')
  const tasks = page.getByTestId('calendar-show-tasks')
  await expect(tasks).toBeVisible()
  if ((await tasks.getAttribute('aria-pressed')) !== 'true') await tasks.click()
  await expect(page.locator('[data-calendar-grid]')).toBeVisible()
  await expect(page.locator('[data-cal-tray-rows]')).toBeVisible()
  await expect(page.getByTestId('calendar-month')).toHaveCount(1)
  await expect(page.getByTestId('calendar-week')).toHaveCount(1)
  await expect(page.getByTestId('calendar-agenda')).toHaveCount(1)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const grid = document.querySelector('[data-calendar-grid]')!.getBoundingClientRect()
        const weeks = [...document.querySelectorAll('[data-cal-week]')]
          .map((el) => el.getBoundingClientRect())
          .filter((week) => week.bottom > grid.top + 1 && week.top < grid.bottom - 1)
        const tray = document.querySelector('[data-cal-tray-rows]')!.getBoundingClientRect()
        return {
          weeks: weeks.length,
          aligned: Math.abs(weeks[0]!.top - grid.top) <= 1 && Math.abs(weeks.at(-1)!.bottom - grid.bottom) <= 1,
          trayAligned: Math.abs(tray.top - grid.top) <= 1,
          fits: document.documentElement.scrollWidth <= innerWidth + 1,
        }
      }),
    )
    .toEqual({ weeks: 6, aligned: true, trayAligned: true, fits: true })
})

test('announcement creation shares the tabs row and Calendar View precedes its show switches', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tab-posts').click()
  const create = page.getByTestId('create-new-post')
  await expect(create).toBeVisible()
  const tab = (await page.getByTestId('tab-posts').boundingBox())!
  const button = (await create.boundingBox())!
  expect(Math.abs(tab.y + tab.height / 2 - button.y - button.height / 2)).toBeLessThanOrEqual(1)
  await create.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByTestId('tab-calendar').click()
  const view = page.getByTestId('view-menu')
  await expect(view).toBeVisible()
  const bounds = await Promise.all(
    [view, page.getByTestId('calendar-show-tasks'), page.getByTestId('calendar-show-events')].map((el) => el.boundingBox()),
  )
  expect(bounds[0]!.x + bounds[0]!.width).toBeLessThan(bounds[1]!.x)
  expect(Math.abs(bounds[0]!.y - bounds[1]!.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(bounds[1]!.y - bounds[2]!.y)).toBeLessThanOrEqual(1)
  await view.click()
  await expect(page.getByTestId('view-panel')).toBeVisible()
})

test('My Tasks offers creation only with a workspace or project task grant', async ({ page }) => {
  await page.route('**/api/me', async (route) => {
    const response = await route.fetch()
    const me = await response.json()
    await route.fulfill({ response, json: { ...me, can: me.can.filter((right: string) => right !== 'task.create') } })
  })
  await page.route(/\/api\/projects(?:\?|$)/, async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    await route.fulfill({
      response,
      json: {
        ...body,
        projects: body.projects.map((project: { can?: string[] }) => ({
          ...project,
          can: project.can?.filter((right) => right !== 'task.create'),
        })),
      },
    })
  })
  await login(page)
  await expect(page.getByTestId('my-view-list')).toBeVisible()
  await expect(page.locator('main').getByTestId('create-new-task')).toHaveCount(0)
})
