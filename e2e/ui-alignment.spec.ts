import { expect, test } from '@playwright/test'
import { login, make, openProject } from './helpers.js'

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
    localStorage.setItem('recipe-room:my-shut', '[]')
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

test('announcement creation shares the tabs row and Calendar Filter precedes its show switches', async ({ page }) => {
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
  const view = page.getByTestId('filter-menu')
  await expect(view).toBeVisible()
  const bounds = await Promise.all(
    [view, page.getByTestId('calendar-show-tasks'), page.getByTestId('calendar-show-events')].map((el) => el.boundingBox()),
  )
  expect(bounds[0]!.x + bounds[0]!.width).toBeLessThan(bounds[1]!.x)
  expect(Math.abs(bounds[0]!.y - bounds[1]!.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(bounds[1]!.y - bounds[2]!.y)).toBeLessThanOrEqual(1)
  await view.click()
  await expect(page.getByTestId('filter-panel')).toBeVisible()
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

test('workspace surfaces keep one content origin and width at every window size', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  const ws = new URL(page.url()).pathname.split('/')[1]!
  const baseline = new Map<number, { left: number; width: number }>()
  for (const [path, selector] of [
    ['', '[data-my-table]'],
    ['/reports', '[data-surface-content]'],
    ['/projects', '[data-surface-content]'],
    ['/members', '[data-members-column]'],
    ['/members/agents', '[data-members-column]'],
    ['/chat', '[data-chats-page]'],
  ]) {
    await page.goto(`/${ws}${path}`)
    const content = page.locator(`main ${selector}`).first()
    await expect(content).toBeVisible()
    for (const width of [2000, 1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await expect
        .poll(
          async () => {
            const geometry = await content.evaluate((el) => {
              const pane = el.closest('main')!.getBoundingClientRect()
              const box = el.getBoundingClientRect()
              return { left: box.left - pane.left, width: box.width }
            })
            const before = baseline.get(width)
            if (!before) {
              baseline.set(width, geometry)
              return 0
            }
            return Math.max(Math.abs(geometry.left - before.left), Math.abs(geometry.width - before.width))
          },
          { message: `${path || 'My Tasks'} stays on the shared grid at ${width}px` },
        )
        .toBeLessThanOrEqual(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  }
})

test('project reading surfaces and a full task start on their pane gutter', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 2000, height: 1000 })
  await login(page)
  await openProject(page, 'Website')
  for (const tool of ['posts', 'activity', 'settings']) {
    await page.getByTestId(`tab-${tool}`).click()
    const column = page.locator('[data-tool-body] > .reads')
    await expect(column).toBeVisible()
    await expect(column.locator(':scope > *').first()).toBeVisible()
    for (const width of [2000, 1440, 1024]) {
      await page.setViewportSize({ width, height: 1000 })
      await expect
        .poll(() =>
          column.evaluate((el) => {
            const pane = el.closest('[data-panel]')!.getBoundingClientRect()
            const first = el.firstElementChild!.getBoundingClientRect()
            return Math.abs(first.left - pane.left - parseFloat(getComputedStyle(el).getPropertyValue('--gutter')))
          }),
        )
        .toBeLessThanOrEqual(1)
    }
    await page.setViewportSize({ width: 2000, height: 1000 })
  }
  await page.getByTestId('tab-tasks').click()
  await page.getByTestId('view-list-mode').click()
  const title = `Reading alignment ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)
  await page.locator('[data-task]').filter({ hasText: title }).locator('[data-open-task]').click()
  const body = page.locator('[data-task-column]')
  await expect(body).toBeVisible()
  await expect
    .poll(() =>
      body.evaluate((el) => {
        const pane = el.closest('[data-panel]')!.getBoundingClientRect()
        return Math.abs(el.getBoundingClientRect().left - pane.left - parseFloat(getComputedStyle(el).getPropertyValue('--gutter')))
      }),
    )
    .toBeLessThanOrEqual(1)
})

test('opening and closing a chat thread keeps the room on its left edge throughout the motion', async ({ page }) => {
  await page.setViewportSize({ width: 2000, height: 1000 })
  await login(page)
  await page.locator('aside').getByText('acme-rebrand-main').click()
  const frame = page.locator('[data-chat-frame]')
  await expect(frame).toBeVisible()
  await frame.evaluate(async (el) => {
    await Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})))
  })
  const line = page.locator('[data-chat-composer]').first().getByLabel('Message')
  const words = `Steady room ${Date.now()}`
  await line.fill(words)
  await line.press('Enter')
  const message = page.locator('[data-history] [data-message]').filter({ hasText: words })
  await expect(message).toBeVisible()
  const origin = await frame.evaluate((el) => el.firstElementChild!.getBoundingClientRect().left)
  for (const opening of [true, false]) {
    await frame.evaluate((el) => {
      const room = el.firstElementChild!
      const samples = [room.getBoundingClientRect().left]
      const probe = { samples, running: true }
      Object.assign(window, { roomAlignment: probe })
      const sample = () => {
        samples.push(room.getBoundingClientRect().left)
        if (probe.running) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    if (opening) {
      await message.hover()
      await message.getByRole('button', { name: 'Reply in thread' }).click()
      await expect(page.locator('[data-thread]')).toBeVisible()
    } else {
      await page.getByTestId('close-thread').click()
      await expect(page.locator('[data-thread]')).toHaveCount(0)
    }
    await frame.evaluate(async (el) => {
      await Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})))
    })
    const samples = await page.evaluate(() => {
      const probe = (window as unknown as { roomAlignment: { running: boolean; samples: number[] } }).roomAlignment
      probe.running = false
      return probe.samples
    })
    expect(Math.max(...samples.map((x) => Math.abs(x - origin))), opening ? 'thread opens' : 'thread closes').toBeLessThanOrEqual(1)
  }
})
