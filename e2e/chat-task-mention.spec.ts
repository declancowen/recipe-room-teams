import { expect, test, type Page } from '@playwright/test'
import { login, make, openProject } from './helpers.js'

/**
 * A task named in chat — with `@` and words of its title, or by pasting its
 * link — is its chip in the line and its card under the message, in a
 * channel and in a direct conversation. `docs/specs/chat-composer.md`.
 */
async function task(page: Page) {
  await login(page)
  await openProject(page, 'Website')
  const title = `Kitchen island ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)
  const id = await page.locator('[data-open-task]').filter({ hasText: title }).first().getAttribute('data-open-task')
  return { title, id }
}
const line = (page: Page) => page.locator('[data-chat-composer]').first().getByLabel('Message')

async function named(page: Page, title: string) {
  const field = line(page)
  await expect(field).toBeVisible({ timeout: 15_000 })
  await field.click()
  /* Words, with the space between them. */
  await page.keyboard.type(`Look at @${title.toLowerCase()}`)
  const list = page.locator('[data-mention-list]')
  await expect(list.locator('[data-task-row]')).toHaveCount(1)
  await expect(list).toContainText(title)
  await page.keyboard.press('Enter')
  await expect(list).toHaveCount(0)
  await expect(field.locator('[data-taskref]')).toContainText(title)
  await page.keyboard.press('Enter')
  const said = page.locator('[data-history] [data-message]').filter({ hasText: title }).last()
  await expect(said.locator('button[data-task-card]')).toContainText(title, { timeout: 15_000 })
}

test('@ and words of a title name a task in a channel, and its card is under the message', async ({ page }) => {
  const { title } = await task(page)
  await page.getByTestId('tool-messages').click()
  await named(page, title)
})

test('@ finds a title typed without its spaces, and says when there is none', async ({ page }) => {
  const { title } = await task(page)
  await page.getByTestId('tool-messages').click()
  const field = line(page)
  await field.click()
  await page.keyboard.type(`@${title.toLowerCase().replace(/ /g, '')}`)
  await expect(page.locator('[data-mention-list] [data-task-row]')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(field.locator('[data-taskref]')).toContainText(title)
  /* Nobody's name and no task: said, and the words still go as they are. */
  const none = `nosuchthing${Date.now()}`
  await page.keyboard.type(`@${none}`)
  await expect(page.locator('[data-no-mention]')).toHaveText('No matching tasks in projects you share')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-no-mention]')).toHaveCount(0)
  await expect(page.locator('[data-history] [data-message]').last()).toContainText(`@${none}`)
})

/* With somebody on the task's project: one who is not is never shown it. */
test('@ names a task in a direct conversation', async ({ page }) => {
  const { title } = await task(page)
  await page.getByTestId('start-dm').click()
  await page.getByTestId('new-chat-direct').click()
  await page.locator('[data-direct-to]').filter({ hasText: 'Sam' }).first().click()
  await named(page, title)
})

test('@ offers people before tasks, and the arrows walk both', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  const title = `Sam pan ${Date.now()}`
  await make(page, page.getByTestId('create-new-task'), title)
  await page.getByTestId('tool-messages').click()
  await line(page).click()
  await page.keyboard.type('@sam')
  const rows = page.locator('[data-mention-list] button')
  await expect(page.locator('[data-mention-list] [data-task-row]').first()).toBeVisible()
  await expect(rows.first()).toHaveAttribute('data-mention-row', /./)
  /* Up from the first is the last, which is a task. */
  const last = await rows.last().locator('span').last().innerText()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(line(page).locator('[data-taskref]')).toContainText(last)
  /* A time is not a task: none is offered, and Enter sends the words. */
  await page.keyboard.type('see you @1')
  await page.waitForTimeout(500)
  await expect(page.locator('[data-mention-list] [data-task-row]')).toHaveCount(0)
  await page.keyboard.type(' then')
  await expect(page.locator('[data-mention-list]')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-history] [data-message]').last()).toContainText('see you @1 then')
})

test('a pasted task link becomes the task; another address stays a link', async ({ page }) => {
  const { title } = await task(page)
  await page.locator('[data-open-task]').filter({ hasText: title }).first().click()
  await expect(page).toHaveURL(/\/tasks\/\d+/)
  const link = page.url().split(/[?#]/)[0]!
  await page.goto(link.replace(/\/tasks\/\d+$/, '/messages'))
  const field = line(page)
  await expect(field).toBeVisible({ timeout: 15_000 })
  const paste = (text: string) =>
    field.evaluate((el, t) => {
      const data = new DataTransfer()
      data.setData('text/plain', t)
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, text)
  await field.click()
  await page.keyboard.type('See ')
  await paste(`${link}99999`)
  await page.keyboard.type(' and ')
  let release = () => {}
  const held = new Promise<void>((done) => {
    release = done
  })
  await page.route('**/conversations/*/tasks?kind=task&q=*', async (r) => {
    await held
    await r.continue()
  })
  await paste(link)
  await page.keyboard.type(' while waiting')
  release()
  await expect(field.locator('[data-taskref]')).toHaveCount(1)
  await expect(field.locator('[data-taskref]')).toContainText(title)
  await expect(field).toContainText(`${link}99999`)
  await page.keyboard.type(' here')
  await expect(field).toContainText('while waiting here')
  await page.keyboard.press('Enter')
  const said = page.locator('[data-history] [data-message]').filter({ hasText: title }).last()
  await expect(said.locator('button[data-task-card]')).toContainText(title, { timeout: 15_000 })
})

/* The server reads other sites for real, so here it is answered for. */
const card = (url: string) => ({ url, title: 'Sourdough, slowly', description: 'Three days, one loaf.', image: null, site: 'Bread' })

test('a link brings its card: over the line, taken off, sent in a hurry, and kept by an edit', async ({ page }) => {
  let wait = 0
  await page.route('**/api/preview?url=*', async (r) => {
    await new Promise((ok) => setTimeout(ok, wait))
    await r.fulfill({ json: card(new URL(r.request().url()).searchParams.get('url')!) })
  })
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-messages').click()
  const field = line(page)
  await expect(field).toBeVisible({ timeout: 15_000 })
  const held = page.locator('[data-chat-composer] [data-link-card]')
  const said = (words: string) => page.locator('[data-history] [data-message]').filter({ hasText: words }).last()
  const stamp = Date.now()

  await field.click()
  await page.keyboard.type(`Read ${stamp} https://bread.example/loaf `)
  await expect(held).toContainText('Sourdough, slowly')
  await page.keyboard.press('Enter')
  await expect(held).toHaveCount(0)
  await expect(said(`Read ${stamp}`).locator('[data-link-card]')).toContainText('Three days, one loaf.')

  /* Hidden, it is a link alone, and can be brought back until it is sent. */
  await page.keyboard.type(`Plain ${stamp} https://bread.example/two `)
  await held.getByTestId('hide-preview').click()
  await expect(held).toHaveCount(0)
  await page.getByTestId('show-preview').last().click()
  await expect(held).toHaveCount(1)
  await held.getByTestId('hide-preview').click()
  await field.click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(said(`Plain ${stamp}`)).toBeVisible()
  await expect(said(`Plain ${stamp}`).locator('[data-link-card]')).toHaveCount(0)

  /* Sent before the card came: the words at once, the card after them, and kept. */
  wait = 500
  await page.keyboard.type(`Hurry ${stamp} https://bread.example/three`)
  await page.keyboard.press('Enter')
  await expect(said(`Hurry ${stamp}`)).toBeVisible()
  await expect(said(`Hurry ${stamp}`).locator('[data-link-card]')).toHaveCount(1)
  await page.reload()
  await expect(said(`Hurry ${stamp}`).locator('[data-link-card]')).toHaveCount(1, { timeout: 15_000 })

  /* This app's own addresses bring none. */
  await field.click()
  await page.keyboard.type(`Own ${stamp} ${new URL(page.url()).origin}/signin `)
  await page.waitForTimeout(1200)
  await expect(held).toHaveCount(0)
  await page.keyboard.press('Enter')

  await said(`Hurry ${stamp}`).hover()
  await said(`Hurry ${stamp}`).getByTestId('message-menu').click()
  await page.getByTestId('edit-message').click()
  const editor = page.locator('[data-message-editor]')
  await expect(editor.locator('[data-message-extra] [data-link-card]')).toHaveCount(1)
  await editor.locator('[contenteditable="true"]').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' again')
  await page.keyboard.press('Enter')
  await expect(said(`Hurry ${stamp}`)).toContainText('again')
  await expect(said(`Hurry ${stamp}`).locator('[data-link-card]')).toHaveCount(1)
})

test('a preview is hidden and shown: a task is its card or its name, and a link always stays', async ({ page }) => {
  await page.route('**/api/preview?url=*', (r) => r.fulfill({ json: card(new URL(r.request().url()).searchParams.get('url')!) }))
  const { title } = await task(page)
  await page.getByTestId('tool-messages').click()
  const field = line(page)
  await field.click()
  const last = page.locator('[data-history] [data-message]').last()
  const cards = last.locator('button[data-task-card]')
  const words = last.locator('[data-message-body]')
  const mention = async () => {
    await page.keyboard.type(`@${title.toLowerCase().replace(/ /g, '')}`)
    await expect(page.locator('[data-mention-list] [data-task-row]')).toHaveCount(1)
    await page.keyboard.press('Enter')
  }

  /* A task and nothing else: its card alone, then its name alone. */
  await mention()
  await page.keyboard.press('Enter')
  await expect(cards).toContainText(title, { timeout: 15_000 })
  await expect(words).toBeHidden()
  await last.hover()
  await last.getByTestId('hide-preview').click()
  await expect(cards).toHaveCount(0)
  await expect(words).toContainText(title)
  await last.getByTestId('show-preview').click()
  await expect(cards).toHaveCount(1)
  await expect(words).toBeHidden()

  /* In a sentence with a link: the handle while the card says the title; the link either way. */
  await field.click()
  await page.keyboard.type('Finish ')
  await mention()
  await page.keyboard.type('like https://bread.example/loaf ')
  await expect(page.locator('[data-chat-composer] [data-link-card]')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(last.locator('[data-link-card]')).toHaveCount(1, { timeout: 15_000 })
  await expect(cards).toHaveCount(1)
  await expect(last.locator('button[data-taskref]')).toHaveText(/^[A-Z]+-\d+$/)
  await expect(last.locator('button[data-taskref]')).toHaveAccessibleName(new RegExp(title))
  await expect(words).toContainText('https://bread.example/loaf')
  await last.hover()
  await last.getByTestId('hide-preview').click()
  await expect(last.locator('[data-link-card]')).toHaveCount(0)
  await expect(cards).toHaveCount(0)
  await expect(last.locator('button[data-taskref]')).toContainText(title)
  await expect(words).toContainText('https://bread.example/loaf')
  /* Another reader on this device gets a separate preference. */
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('previews-hidden:')))
  expect(stored).toEqual([expect.stringMatching(/^previews-hidden:[a-f0-9-]{36}$/)])
  /* Kept on this device. */
  await page.reload()
  await expect(last.getByTestId('show-preview')).toBeVisible({ timeout: 15_000 })
  await expect(last.locator('[data-link-card]')).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('the tabs step aside for the line while it is written on, and come back', async ({ page }) => {
    await login(page)
    const ws = new URL(page.url()).pathname.split('/')[1]
    await page.goto(`/${ws}/website/messages`)
    const tabs = page.locator('[data-phone-tabs]')
    await expect(line(page)).toBeVisible({ timeout: 15_000 })
    await expect(tabs).toBeVisible()
    await line(page).focus()
    await expect(tabs).toBeHidden()
    await page.keyboard.type('From a phone')
    /* Nothing over the arrow: a press on it sends. */
    await page.getByTestId('send-message').tap()
    await expect(page.locator('[data-history] [data-message]').last()).toContainText('From a phone', { timeout: 15_000 })
    await line(page).blur()
    await expect(tabs).toBeVisible()
  })
})

test('a slow card cannot reverse two sends or replace a later draft on refusal', async ({ page }) => {
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-messages').click()
  const field = line(page)
  await field.click()
  const order: string[] = []
  const first = 'https://bread.example/first'
  const second = 'The next line'
  const third = 'https://bread.example/refused'
  const next = 'Still writing'
  await page.route('**/api/preview?url=*', async (r) => {
    await new Promise((done) => setTimeout(done, 600))
    await r.fulfill({ json: card(new URL(r.request().url()).searchParams.get('url')!) })
  })
  await page.route('**/api/conversations/*/messages', async (r) => {
    if (r.request().method() === 'POST') {
      const body = r.request().postData() ?? ''
      if (body.includes(third)) return r.fulfill({ status: 403, json: { error: { code: 'forbidden' } } })
      order.push(body.includes(first) ? 'first' : 'second')
    }
    await r.continue()
  })
  for (const text of [first, second]) {
    await page.keyboard.insertText(text)
    await page.keyboard.press('Enter')
  }
  await expect.poll(() => order).toHaveLength(2)
  expect(order).toEqual(['first', 'second'])
  await page.keyboard.insertText(third)
  await page.keyboard.press('Enter')
  await page.keyboard.insertText(next)
  await expect(field).toContainText(third)
  await expect(field).toContainText(next)
  await expect(page.locator('[data-history] [data-message]').filter({ hasText: third })).toHaveCount(0)
})

test('only the address still in the line gets a preview, never one in code', async ({ page }) => {
  const asked: string[] = []
  await page.route('**/api/preview?url=*', async (r) => {
    const url = new URL(r.request().url()).searchParams.get('url')!
    asked.push(url)
    if (url.endsWith('/old')) await new Promise((done) => setTimeout(done, 800))
    await r.fulfill({ json: card(url) })
  })
  await login(page)
  await openProject(page, 'Website')
  await page.getByTestId('tool-messages').click()
  const field = line(page)
  await field.click()
  await page.keyboard.insertText('https://bread.example/old')
  await expect.poll(() => asked).toHaveLength(1)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('https://bread.example/new')
  await page.keyboard.press('Enter')
  const preview = page.locator('[data-history] [data-link-card] a').last()
  await expect(preview).toHaveAttribute('href', 'https://bread.example/new')
  await field.click()
  await page.keyboard.press('ControlOrMeta+e')
  await page.keyboard.insertText('https://bread.example/code')
  await expect(field.locator('code')).toContainText('bread.example/code')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-history] code').last()).toContainText('bread.example/code')
  await page.waitForTimeout(800)
  expect(asked).toEqual(['https://bread.example/old', 'https://bread.example/new'])
  await expect(preview).toHaveAttribute('href', 'https://bread.example/new')
})

test('a comment preview can be hidden and restored without asking the site twice', async ({ page }) => {
  let reads = 0
  const url = 'https://bread.example/comment'
  await page.route('**/api/preview?url=*', (r) => {
    reads++
    return r.fulfill({ json: card(url) })
  })
  const { title } = await task(page)
  await page.locator('[data-open-task]').filter({ hasText: title }).first().click()
  const field = page.getByTestId('new-comment')
  await field.fill(url)
  await page.getByTestId('hide-preview').click()
  await expect(page.locator('[data-link-card]')).toHaveCount(0)
  await page.getByTestId('show-preview').click()
  await expect(page.locator('[data-link-card]')).toContainText('Sourdough, slowly')
  expect(reads).toBe(1)
})
