import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { login } from './helpers.js'

async function fixture(page: Page) {
  await login(page)
  return page.evaluate(async () => {
    const session = JSON.parse(localStorage.getItem('session')!)
    const headers = { authorization: `Bearer ${session.access_token}`, 'x-api-version': '1' }
    const me = await (await fetch('/api/me', { headers })).json()
    const projects = await (await fetch('/api/projects', { headers })).json()
    const project = projects.projects.find((p: { name: string }) => p.name === 'Website') ?? projects.projects[0]
    return { workspace: me.workspace.slug as string, project: project as { id: string; slug: string } }
  })
}

test('scrolling a thousand task rows settles the cursor once without requesting passing rows', async ({ page }) => {
  const { workspace, project } = await fixture(page)
  let reads = 0
  let deletes = 0
  page.on('request', (r) => {
    if (/\/api\/tasks\/[^/?]+$/.test(r.url())) reads++
    if (r.method() === 'DELETE' && r.url().includes('/api/tasks/')) deletes++
  })
  await page.route(`**/api/projects/${project.id}/tasks?**`, async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    const first = data.tasks.find((t: { parent_id?: string; completed_at?: string }) => !t.parent_id && !t.completed_at)
    expect(first).toBeTruthy()
    const tasks = [
      first,
      ...Array.from({ length: 999 }, (_, i) => ({
        ...first,
        id: randomUUID(),
        number: 10000 + i,
        title: `Large list task ${i}`,
        sort_key: `z${String(i).padStart(6, '0')}`,
      })),
    ]
    await route.fulfill({
      response,
      json: {
        ...data,
        tasks,
        next_cursor: null,
        ...(data.lists
          ? { lists: data.lists.map((l: { id: string }) => ({ ...l, total: l.id === first.list_id ? 1000 : 0, next_cursor: null })) }
          : {}),
      },
    })
  })
  await page.goto(`/${workspace}/${project.slug}/tasks`)
  await expect(page.locator('[data-task-row]')).toHaveCount(1000)
  const pane = page.locator('[data-reads-down][data-own-bar]').first()
  const box = (await pane.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 200)
  await page.waitForTimeout(350)
  const before = reads
  await page.mouse.wheel(0, 800)
  await page.keyboard.press('Meta+Backspace')
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
  await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(500)
  await page.waitForTimeout(200)
  expect(deletes).toBe(0)
  expect(reads - before).toBeLessThanOrEqual(1)
  await expect
    .poll(() =>
      pane.evaluate((el) => {
        const hovered = el.querySelector<HTMLElement>('[data-task-row]:hover')
        return Boolean(hovered && hovered.hasAttribute('data-lit'))
      }),
    )
    .toBe(true)
})

test('My Tasks scrolls a thousand rows and settles its keyboard cursor without reading every passing task', async ({ page }) => {
  await page.route('**/api/my/tasks?**', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    const first = data.tasks?.[0]
    if (!first || new URL(route.request().url()).searchParams.get('tab') !== 'assigned') return route.fulfill({ response })
    const tasks = Array.from({ length: 1000 }, (_, index) => ({
      ...first,
      id: index === 0 ? first.id : randomUUID(),
      number: 10000 + index,
      title: `Large My Tasks row ${index}`,
      completed_at: null,
      due_on: '2030-05-10',
    }))
    await route.fulfill({ response, json: { ...data, tasks, next_cursor: null } })
  })
  await login(page)
  await page.getByTestId('nav-my').click()
  await expect(page.locator('[data-mine]')).toHaveCount(1000)
  const pane = page
    .locator('[data-reads-down]')
    .filter({ has: page.locator('[data-my-table]') })
    .first()
  await page.locator('[data-mine]').first().scrollIntoViewIfNeeded()
  const box = (await page.locator('[data-mine]').first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(350)
  let reads = 0
  page.on('request', (request) => {
    if (/\/api\/tasks\/[^/?]+$/.test(request.url())) reads++
  })
  const before = await pane.evaluate((el) => el.scrollTop)
  await page.mouse.wheel(0, 800)
  await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(before + 500)
  await page.waitForTimeout(200)
  expect(reads).toBeLessThanOrEqual(1)
  await expect.poll(() => pane.evaluate((el) => Boolean(el.querySelector('[data-mine]:hover[data-lit]')))).toBe(true)
})

test('task cards can be previewed, hidden and restored before sending, and hiding survives the send', async ({ page }) => {
  const { workspace, project } = await fixture(page)
  await page.goto(`/${workspace}/${project.slug}/tasks`)
  await expect(page.locator('[data-task-row]').first()).toBeVisible()
  const data = await page.evaluate(async (id) => {
    const headers = { authorization: `Bearer ${JSON.parse(localStorage.getItem('session')!).access_token}`, 'x-api-version': '1' }
    const tasks = await (await fetch(`/api/projects/${id}/tasks?limit=1`, { headers })).json()
    const rooms = await (await fetch('/api/conversations', { headers })).json()
    return { task: tasks.tasks[0], room: rooms.conversations.find((r: { project_id: string }) => r.project_id === id).id }
  }, project.id)
  await page.goto(`/${workspace}/chat/${data.room}`)
  const composer = page.locator('[data-chat-composer]').first()
  const field = composer.locator('[data-message-field]')
  await field.click()
  const href = new URL(`/${workspace}/${project.slug}/tasks/${data.task.number}`, page.url()).href
  await field.evaluate((el, text) => {
    const data = new DataTransfer()
    data.setData('text/plain', text)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, href)
  const preview = composer.locator('[data-composer-task-previews]')
  await expect(preview.locator('[data-task-card]')).toBeVisible()
  await preview.getByTestId('hide-preview').click()
  await expect(preview.locator('[data-task-card]')).toHaveCount(0)
  await preview.getByTestId('show-preview').click()
  await expect(preview.locator('[data-task-card]')).toBeVisible()
  await preview.getByTestId('hide-preview').click()
  // A native QA sign-in in the same disposable studio can leave an account
  // security notice over Send. Acknowledge it through its real control.
  const notice = page.locator('[data-sign-in-notice]')
  if (await notice.count()) await notice.getByTestId('sign-in-was-me').click()
  await expect(notice).toHaveCount(0)
  const sent = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/conversations/${data.room}/messages`))
  await composer.getByTestId('send-message').click()
  const response = await sent
  expect(response.ok()).toBe(true)
  const body = response.request().postDataJSON().body
  expect(body.content.flatMap((n: { content?: unknown[] }) => n.content ?? [])).toContainEqual(
    expect.objectContaining({ type: 'taskref', attrs: expect.objectContaining({ preview: false }) }),
  )
  const message = page.locator('[data-history] [data-message]').filter({ hasText: data.task.title }).last()
  await expect(message).toBeVisible()
  await expect(message.locator('[data-task-card]')).toHaveCount(0)
})
