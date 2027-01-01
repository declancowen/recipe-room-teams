import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { login, make, openProject } from './helpers.js'

test('a task in a long list shows its known title while its full read is pending', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('open-tasks-in', 'side'))
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-tasks').click()
  const title = `Known before reading ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)

  // More rows than the task memory holds, with the pressed row first.
  // The list still owns its row even after that row's seed has been evicted.
  let target = ''
  await page.route('**/api/projects/*/tasks?**', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    const first = data.tasks?.find((t: { title: string }) => t.title === title)
    if (!first) return route.fulfill({ response })
    target = first.id
    const tasks = [
      first,
      ...Array.from({ length: 80 }, (_, i) => ({
        ...first,
        id: randomUUID(),
        number: 100_000 + i,
        title: `Other known row ${i}`,
        sort_key: `z${String(i).padStart(3, '0')}`,
      })),
    ]
    await route.fulfill({
      response,
      json: {
        ...data,
        tasks,
        next_cursor: null,
        ...(data.lists
          ? {
              lists: data.lists.map((l: { id: string }) => ({ ...l, total: l.id === first.list_id ? tasks.length : 0, next_cursor: null })),
            }
          : {}),
      },
    })
  })

  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let reads = 0
  await page.route(/\/api\/tasks\/[^/?]+$/, async (route) => {
    if (!route.request().url().endsWith(`/${target}`)) {
      // A neighbour can be read ahead; these extra rows are local fixtures.
      return route.fulfill({
        json: {
          task: { id: route.request().url().split('/').at(-1), title: 'Other known row', author_id: 'fixture', body: null },
          steps: [],
          comments: [],
          time: [],
        },
      })
    }
    reads++
    await pending
    await route.continue()
  })

  try {
    await page.reload()
    const row = page.locator('[data-task]').filter({ hasText: title }).locator('[data-open-task]')
    await expect(row).toBeVisible()
    await row.click()
    await expect.poll(() => reads).toBeGreaterThan(0)
    // The network barrier is still closed: this must come from the row.
    await expect(page.getByTestId('task-title')).toHaveValue(title, { timeout: 2_000 })
    await expect(page.locator('[data-task-in]')).toHaveAttribute('data-task-in', 'side')
    expect(reads).toBe(1)
    const loaded = page.waitForResponse((r) => r.url().endsWith(`/api/tasks/${target}`))
    release()
    await loaded
    await expect(page.getByTestId('new-comment')).toBeVisible()
    await expect(page.getByTestId('task-title')).toHaveValue(title)
  } finally {
    release()
  }
})
