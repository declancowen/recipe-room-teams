import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { login, make, openProject, setStatus } from './helpers.js'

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
    await page.getByTestId('task-title').click()
    await page.keyboard.type('An early edit')
    await expect(page.getByTestId('task-title')).toHaveValue(title)
    await expect(page.getByTestId('task-body')).toHaveCount(0)
    await expect(page.getByTestId('new-comment')).toHaveCount(0)
    const loaded = page.waitForResponse((r) => r.url().endsWith(`/api/tasks/${target}`))
    release()
    await loaded
    await expect(page.getByTestId('new-comment')).toBeVisible()
    await expect(page.getByTestId('task-title')).toBeEditable()
    await expect(page.getByTestId('task-title')).toHaveValue(title)
  } finally {
    release()
  }
})

async function existingTask(page: Page) {
  await page.addInitScript(() => localStorage.setItem('open-tasks-in', 'side'))
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-tasks').click()
  const title = `Pending task ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)
  const row = page.locator('[data-task-row]').filter({ hasText: title }).first()
  const id = await row.getAttribute('data-task-row')
  const path = `/api/tasks/${id}`
  const saved = await page.evaluate(async (url) => {
    const session = JSON.parse(localStorage.getItem('session')!)
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${session.access_token}`, 'x-api-version': '1', 'content-type': 'application/json' },
      body: JSON.stringify({
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Already written' }] }] },
      }),
    })
    return res.ok
  }, path)
  expect(saved).toBe(true)
  return { title, path, open: () => row.locator('[data-open-task]').click() }
}

test('a row edit during a slow read leaves the description intact and the task complete', async ({ page }) => {
  const { title, path, open } = await existingTask(page)
  let reads = 0
  const sent: string[] = []
  const held = Promise.withResolvers<void>()
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== 'GET') {
      sent.push(...Object.keys(route.request().postDataJSON()))
      return route.continue()
    }
    if (++reads > 1) return route.continue()
    const response = await route.fetch()
    await held.promise
    await route.fulfill({ response })
  })
  try {
    // Creation may have warmed the detail cache before we installed the route.
    await page.reload()
    await open()
    await expect(page.getByTestId('task-title')).toHaveValue(title)
    // Let the cold-link fallback expire while someone tries the empty space.
    await page.waitForTimeout(500)
    const body = page.getByTestId('task-body')
    if (await body.isVisible()) await body.click()
    else await page.getByTestId('task-title').click()
    await page.keyboard.type('Early typing')
    await page.keyboard.press('Tab')
    const saved = page.waitForResponse(
      (r) => r.url().endsWith(path) && r.request().method() === 'PATCH' && 'list_id' in r.request().postDataJSON(),
    )
    await setStatus(page, title, 'Done')
    await saved
    expect(sent).not.toContain('body')
    held.resolve()
    await expect(page.getByTestId('task-body')).toContainText('Already written')
    await expect(page.locator('[data-task-facts]')).toContainText('Done')
    await expect(page.getByTestId('task-title')).toBeEditable()
    expect(reads).toBeGreaterThan(1)
    expect(sent).not.toContain('body')
  } finally {
    held.resolve()
  }
})

test('a failed shared read retries, a whole remembered task stays editable, and a refusal clears its title', async ({ page }) => {
  const { title, path, open } = await existingTask(page)
  const first = Promise.withResolvers<void>()
  const held = Promise.withResolvers<void>()
  const refused = Promise.withResolvers<void>()
  let reads = 0
  await page.route(`**${path}`, async (route) => {
    if (++reads === 1) {
      await first.promise
      return route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } })
    }
    if (reads === 2) {
      await held.promise
      return route.continue()
    }
    await refused.promise
    return route.fulfill({ status: 403, json: { error: { code: 'forbidden' } } })
  })
  try {
    await page.reload()
    await open()
    await expect(page.getByTestId('task-title')).toHaveValue(title)
    first.resolve()
    await expect(page.getByTestId('task-title')).not.toBeEditable()
    await expect(page.locator('[data-task-in] [role="status"]')).toBeVisible()
    await expect.poll(() => reads).toBe(2)
    held.resolve()
    await expect(page.getByTestId('task-body')).toContainText('Already written')
    await page.getByTestId('close-task').click()
    await expect(page.locator('[data-task-in]')).toHaveCount(0)
    await open()
    await expect(page.getByTestId('task-title')).toBeEditable()
    await expect(page.getByTestId('task-body')).toContainText('Already written')
    refused.resolve()
    await expect(page.locator('[data-task-in]')).toContainText('Can’t find this task')
    await expect(page.getByTestId('task-title')).toHaveCount(0)
    await expect(page.locator('[data-task-in]')).not.toHaveAccessibleName(new RegExp(title))
    await expect(page).not.toHaveTitle(new RegExp(title))
  } finally {
    first.resolve()
    held.resolve()
    refused.resolve()
  }
})
