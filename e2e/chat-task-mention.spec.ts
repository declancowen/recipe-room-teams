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
