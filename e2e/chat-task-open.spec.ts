import { expect, test, type Page } from '@playwright/test'
import { login, make, openProject } from './helpers.js'

/**
 * A task opened from a conversation opens over it, in any of the three
 * views, and Close or Back is the conversation again —
 * `docs/specs/task-peek.md`, "Over a conversation".
 */
type In = 'side' | 'centre' | 'full'
const opensIn = (page: Page, to: In) =>
  page.addInitScript((v) => {
    if (location.protocol !== 'about:') localStorage.setItem('open-tasks-in', v)
  }, to)
const task = (page: Page) => page.locator('[data-task-in]')
const line = (page: Page) => page.locator('[data-chat-composer]').first().getByLabel('Message')

/** A request from somewhere else: another device of this person's, or an agent's token. No tab is said, so it is news here. */
async function call<T>(page: Page, path: string, method = 'GET', body?: unknown, token?: string): Promise<T> {
  return page.evaluate(
    async ([p, m, b, t]) => {
      const { access_token } = JSON.parse(localStorage.getItem('session') ?? '{}') as { access_token?: string }
      const r = await fetch(`/api${p}`, {
        method: m,
        headers: { 'x-api-version': '1', authorization: `Bearer ${t ?? access_token}`, 'content-type': 'application/json' },
        ...(b === undefined ? {} : { body: JSON.stringify(b) }),
      })
      const said = await r.text()
      return said ? (JSON.parse(said) as unknown) : null
    },
    [path, method, body, token] as const,
  ) as Promise<T>
}

/** Two tasks named in one message, in the project's first channel or a conversation with Sam. */
async function named(page: Page, direct = false, intro = '') {
  await login(page)
  await openProject(page, 'Website')
  const stamp = `${Date.now()}`.slice(-7)
  const titles = [`Larder one ${stamp}`, `Larder two ${stamp}`] as const
  for (const t of titles) await make(page, page.getByTestId('create-new-task'), t)
  if (direct) {
    await page.getByTestId('start-dm').click()
    await page.getByTestId('new-chat-direct').click()
    await page.locator('[data-direct-to]').filter({ hasText: 'Sam' }).first().click()
  } else await page.getByTestId('tool-messages').click()
  const field = line(page)
  await expect(field).toBeVisible({ timeout: 15_000 })
  await field.click()
  if (intro) await page.keyboard.type(intro)
  for (const t of titles) {
    await page.keyboard.type(` @${t.toLowerCase()}`)
    await expect(page.locator('[data-mention-list] [data-task-row]')).toHaveCount(1)
    await page.keyboard.press('Enter')
    await expect(field.locator('[data-taskref]').filter({ hasText: t })).toHaveCount(1)
  }
  await page.keyboard.press('Enter')
  const said = page.locator('[data-history] [data-message]').filter({ hasText: titles[0] }).last()
  const card = (t: string) => said.locator('button[data-task-card]').filter({ hasText: t })
  await expect(card(titles[1])).toBeVisible({ timeout: 15_000 })
  return { titles, said, card }
}

test('a card opens its task beside the conversation, and every view is one press from the others', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  const { titles, said, card } = await named(page)
  const room = page.url()
  await line(page).click()
  await page.keyboard.type('Half a sentence')

  await card(titles[0]).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  expect(new URL(page.url()).pathname).toBe(new URL(room).pathname)
  await expect.poll(async () => (await task(page).boundingBox())!.x).toBe(1440 - 620)
  /* The conversation is still the reader's. */
  await expect(said).toBeVisible()
  await expect(line(page)).toContainText('Half a sentence')
  /* It stands aside: its line and its button are clear of the panel. */
  const send = (await page.getByTestId('send-message').first().boundingBox())!
  expect(send.x + send.width).toBeLessThanOrEqual(1440 - 620)

  const words = page.getByTestId('new-comment')
  await words.fill('Kept between views')
  await page.getByTestId('task-in-centre').click()
  await expect(page.getByRole('dialog', { name: titles[0] })).toBeVisible()
  await expect(words).toHaveValue('Kept between views')
  await page.getByTestId('task-in-full').click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'full')
  await expect(words).toHaveValue('Kept between views')
  /* Across the whole sheet: nothing of the room under it can be pressed. */
  const box = (await task(page).boundingBox())!
  const sheet = (await page.locator('main').boundingBox())!
  expect(Math.round(box.width)).toBe(Math.round(sheet.width - 1))
  await page.getByTestId('task-in-side').click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  await expect(words).toHaveValue('Kept between views')

  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(room)
  await expect(line(page)).toContainText('Half a sentence')
  await expect(card(titles[0])).toBeFocused()
  /* A view change ends with this opening, even for the very same card. */
  await card(titles[0]).click()
  await page.getByTestId('task-in-full').click()
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  await card(titles[0]).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
})

test('the next card, Back, Close and a reload each land where they say', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  const { titles, said, card } = await named(page, false, 'Compare')
  const room = page.url()
  const title = page.getByTestId('task-title')

  /* The name in the words opens it as the card does. */
  await said.locator('button[data-taskref]').first().click()
  await expect(title).toHaveValue(titles[0])
  await card(titles[1]).click({ position: { x: 20, y: 20 } })
  await expect(title).toHaveValue(titles[1])
  await page.goBack()
  await expect(title).toHaveValue(titles[0])
  await page.goForward()
  await expect(title).toHaveValue(titles[1])
  await page.reload()
  await expect(title).toHaveValue(titles[1], { timeout: 15_000 })
  /* Two tasks deep, and one press is the conversation. */
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(room)

  /* A link that arrived with the task on it. */
  const id = await card(titles[0]).getAttribute('data-task-card')
  await page.goto('about:blank')
  await page.goto(`${room}?task=${id}`)
  await expect(title).toHaveValue(titles[0], { timeout: 15_000 })
  /* The task has the keys, and the room arriving after it does not take them. */
  await expect(said).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(500)
  await expect(task(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(room)
})

test('a link to a covering task waits for its project before marking the room read', async ({ page }) => {
  test.setTimeout(90_000)
  await opensIn(page, 'full')
  const { titles, card } = await named(page, true)
  const room = page.url()
  const id = await card(titles[0]).getAttribute('data-task-card')
  await page.goto('about:blank')
  let release = () => {}
  const held = new Promise<void>((done) => {
    release = done
  })
  await page.route(`**/api/tasks/${id}/card`, async (r) => {
    await held
    await r.continue()
  })
  const reads: string[] = []
  const path = `/api/conversations/${new URL(room).pathname.split('/').pop()}/read`
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === path) reads.push(req.method())
  })
  try {
    await page.goto(`${room}?task=${id}`)
    await expect(page.locator('[data-history] [data-message]').last()).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('[inert] [data-history]')).toHaveCount(1)
  } finally {
    release()
  }
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  expect(reads).toEqual([])
  await page.getByTestId('close-task').click()
  await expect.poll(() => reads).toEqual(['POST'])
})

test('an invalid reference and one from a lost project leave the conversation alone', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-messages').click()
  await expect(line(page)).toBeVisible({ timeout: 15_000 })
  const room = page.url()
  const id = crypto.randomUUID()
  const projectId = crypto.randomUUID()
  const title = `Old reference ${Date.now()}`
  const content = [
    { type: 'taskref', attrs: { id: 'invalid', projectId, title: 'Invalid reference' } },
    { type: 'taskref', attrs: { id, projectId, title } },
  ]
  await call(page, `/conversations/${new URL(room).pathname.split('/').pop()}/messages`, 'POST', {
    body: { type: 'doc', content: [{ type: 'paragraph', content }] },
  })
  const message = page.locator('[data-history] [data-message]').filter({ hasText: title }).last()
  await expect(message).toContainText('Invalid reference')
  await expect(message.locator('[data-taskref="invalid"]')).toHaveCount(0)
  await message.locator(`[data-taskref="${id}"]`).click()
  expect(page.url()).toBe(room)
  await expect(task(page)).toHaveCount(0)
  await page.goto(`${room}?task=${id}`)
  await expect(message).toBeVisible()
  await expect(page.locator('[inert] [data-history]')).toHaveCount(0)
  await expect(line(page)).toBeEditable()
  await expect(task(page)).toHaveCount(0)
})

test('a change made over the conversation is on its card, and a delete is offered back', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'centre')
  const { titles, said: message, card } = await named(page)
  await card(titles[0]).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'centre')
  await page.getByTestId('mark-complete').click()
  /* The scrim is the way out of the one in the middle. */
  await page.mouse.click(40, 450)
  await expect(task(page)).toHaveCount(0)
  await expect(card(titles[0]).locator('span').filter({ hasText: titles[0] }).last()).toHaveCSS('text-decoration-line', 'line-through')

  await card(titles[1]).click()
  await page.getByTestId('task-menu').click()
  await page.getByTestId('delete-task').click()
  await expect(task(page)).toHaveCount(0)
  await expect(card(titles[1])).toHaveCount(0)
  /* A lost card keeps its name. The other task still has its own card. */
  await expect(message.locator('[data-message-body]')).toBeVisible()
  await expect(message.locator('[data-message-body]')).toContainText(titles[1])
  await expect(message.locator('[data-message-body]')).not.toContainText(titles[0])
  await page.locator('[data-undo-toast]').getByRole('button').click()
  await expect(card(titles[1])).toBeVisible()
  await expect(message.locator('[data-message-body]')).toBeHidden()
})

test('a task slow to arrive comes with its way back', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'full')
  const { titles, card } = await named(page)
  await page.reload()
  await expect(card(titles[0])).toBeVisible({ timeout: 15_000 })
  const id = await card(titles[0]).getAttribute('data-task-card')
  let arrive = () => {}
  const held = new Promise<void>((done) => {
    arrive = done
  })
  await page.route(`**/api/tasks/${id}`, async (r) => {
    await held
    await r.continue()
  })
  await page.evaluate(() => indexedDB.databases().then((all) => all.forEach((d) => d.name && indexedDB.deleteDatabase(d.name))))
  await card(titles[0]).click()
  const out = page.getByTestId('close-task')
  await expect(out).toBeVisible({ timeout: 10_000 })
  /* Where it will be when the task is there: at the head's start. */
  const at = async () => (await out.boundingBox())!.x
  const waiting = await at()
  arrive()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  expect(Math.abs((await at()) - waiting)).toBeLessThanOrEqual(1)
  await out.click()
  await expect(task(page)).toHaveCount(0)
})

/* No project is open behind a direct conversation, so the task hears its own. */
test('over a direct conversation it follows a change made somewhere else', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  const { titles, card } = await named(page, true)
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]+$/)
  const room = page.url()
  const id = (await card(titles[0]).getAttribute('data-task-card'))!
  await card(titles[0]).click()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  await call(page, `/tasks/${id}`, 'PATCH', { title: 'Renamed elsewhere' })
  await expect(page.getByTestId('task-title')).toHaveValue('Renamed elsewhere')
  await expect(page.locator(`[data-history] button[data-task-card="${id}"]`).last()).toContainText('Renamed elsewhere')
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(room)
})

/* The address is the only record of where somebody is, so leaving the
   conversation by any door leaves the task opened from it. */
test('another conversation takes the task away, and Back brings both', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  const { titles, card } = await named(page, true)
  await card(titles[0]).click()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  await page.locator('aside').getByText('acme-rebrand-main').click()
  await expect(page.locator('[data-room-bar]').first()).toContainText('main')
  await expect(task(page)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
})

test('a task it is blocked by opens over the same conversation', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  const { titles, card } = await named(page)
  const room = page.url()
  const second = await card(titles[1]).getAttribute('data-task-card')
  const handle = /[A-Z0-9]+-\d+/.exec((await card(titles[1]).textContent())!)![0]
  await card(titles[0]).click()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  /* The palette knows which task is open here, as it does in a project. */
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByTestId('palette-input').fill(`blocked by ${handle}`)
  await page.locator('[role="option"]').filter({ hasText: handle }).first().click()
  await page.locator(`[data-related="${second}"] [data-open-related]`).click()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[1])
  expect(new URL(page.url()).pathname).toBe(new URL(room).pathname)
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(room)
})

test('Escape in a thread’s empty line shuts the thread and leaves the task', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1600, height: 900 })
  await opensIn(page, 'side')
  const { titles, said, card } = await named(page)
  const room = new URL(page.url()).pathname.split('/').pop()!
  const thread = page.locator('[data-thread]')
  const opened = async () => {
    await said.hover()
    await said.getByRole('button', { name: 'Reply in thread' }).click()
    await expect(thread).toBeVisible()
  }
  await opened()
  await card(titles[0]).click()
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0])
  await thread.locator('[data-chat-composer]').getByLabel(/./).first().click()
  await page.keyboard.press('Escape')
  await expect(thread).toHaveCount(0)
  await expect(task(page)).toHaveCount(1)
  /* And beside a task open in its own project. */
  const id = await card(titles[0]).getAttribute('data-task-card')
  const at = new URL(page.url())
  await page.goto(`${at.pathname.replace(/\/messages.*$/, '')}/tasks/${id}?beside=${room}`)
  await expect(page.getByTestId('task-title')).toHaveValue(titles[0], { timeout: 15_000 })
  await expect(said).toBeVisible({ timeout: 15_000 })
  await opened()
  await page.keyboard.press('Escape')
  await expect(thread).toHaveCount(0)
  await expect(task(page)).toHaveCount(1)
})

/* A conversation under a task that covers it is not being read. */
test('a message that arrives under the whole page waits unread until the task is closed', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'full')
  const { titles, card } = await named(page)
  const room = new URL(page.url()).pathname.split('/').pop()!
  const { projects } = await call<{ projects: { id: string; slug: string }[] }>(page, '/projects')
  const { token } = await call<{ token: string }>(page, '/agents', 'POST', {
    name: `Waiter ${Date.now() % 100000}`,
    project_ids: [projects.find((p) => p.slug === 'website')!.id],
    reach: 'mcp',
  })
  const unread = async () => {
    const { conversations } = await call<{ conversations: { id: string; unread: string }[] }>(page, '/conversations')
    return Number(conversations.find((c) => c.id === room)!.unread)
  }
  const arrives = async (body: string) => {
    const said = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: body }] }] }
    await call(page, `/conversations/${room}/messages`, 'POST', { body: said }, token)
    await expect(page.locator('[data-history] [data-message]').filter({ hasText: body })).toHaveCount(1, { timeout: 15_000 })
  }
  await card(titles[0]).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'full')
  const waits = `Under the task ${Date.now()}`
  await arrives(waits)
  await expect(page.locator(`aside [data-room][data-order="${room}"]`)).toContainText('1')
  await page.waitForTimeout(1500)
  expect(await unread()).toBe(1)
  /* Nor does leaving from there read it. */
  await page.locator('aside').getByText('acme-rebrand-main').click()
  await expect(task(page)).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(await unread()).toBe(1)
  await page.goBack()
  await expect(task(page)).toHaveAttribute('data-task-in', 'full')
  /* Beside it, the conversation is there to read. */
  await page.getByTestId('task-in-side').click()
  await expect.poll(unread).toBe(0)
  await arrives(`Beside the task ${Date.now()}`)
  await expect.poll(unread).toBe(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('it is the whole page, and its way back is the conversation', async ({ page }) => {
    test.setTimeout(90_000)
    await login(page)
    const ws = new URL(page.url()).pathname.split('/')[1]
    await page.goto(`/${ws}/website/messages`)
    await expect(line(page)).toBeVisible({ timeout: 15_000 })
    /* A task of this test's own, named the way a phone names one. */
    const title = `Pantry ${Date.now()}`
    const { projects } = await call<{ projects: { id: string; slug: string }[] }>(page, '/projects')
    await call(page, `/projects/${projects.find((p) => p.slug === 'website')!.id}/tasks`, 'POST', { title })
    await line(page).focus()
    await page.keyboard.type(`@${title.toLowerCase()}`)
    await page.locator('[data-mention-list] [data-task-row]').first().tap()
    await page.getByTestId('send-message').tap()
    const card = page.locator('[data-history] button[data-task-card]').filter({ hasText: title })
    await expect(card).toBeVisible({ timeout: 15_000 })
    await line(page).blur()
    const room = page.url()

    const make = page.locator('[data-phone-make]').getByTestId('create-new-channel')
    await expect(make).toBeVisible()
    await card.tap()
    await expect(task(page)).toHaveAttribute('data-task-in', 'full')
    await expect(make).toBeHidden()
    await expect(page.getByTestId('task-title')).toHaveValue(title)
    await expect(page.locator('[data-testid^="task-in-"]')).toHaveCount(0)
    expect((await task(page).boundingBox())!.width).toBe(390)
    await page.getByTestId('close-task').tap()
    await expect(task(page)).toHaveCount(0)
    expect(page.url()).toBe(room)
    await expect(make).toBeVisible()
    await expect(card).toBeVisible()
    /* The card is the only visible part of this message. Holding it must
       still offer the words, including the title, for copying and selection. */
    const touch = await page.context().newCDPSession(page)
    const hold = async () => {
      /* The row slides down as the previous sheet closes. Let it settle
         before taking the coordinates of the next press. */
      await card.tap({ trial: true })
      const box = (await card.boundingBox())!
      const at = { x: box.x + 24, y: box.y + 46 }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
      await expect(page.locator('[data-message-sheet]')).toBeVisible()
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(150)
    }
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await hold()
    await page.getByTestId('copy-message-text').tap()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(title)
    await expect(page.locator('[data-message-sheet]')).toHaveCount(0)
    await hold()
    await page.getByTestId('select-message-text').tap()
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toContain(title)
  })
})
