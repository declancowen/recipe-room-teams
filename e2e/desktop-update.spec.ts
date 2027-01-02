import { expect, test, type Page } from '@playwright/test'
import { channel, mockedWorkspace } from './mockedWorkspace.js'

/*
 * The desktop app's updates as its page draws them, over a bridge of our own
 * in place of the native side: `desktop/src/updates.js` has its own tests,
 * and nothing here downloads, restarts or opens the app.
 */
type Status = { state: string; version?: string | null; percent?: number | null; failedAt?: string | null }
type Fake = { asked: string[]; say: (s: Status) => void; show: () => void; command: (name: string) => void }
const say = (page: Page, status: Status) => page.evaluate((s) => (window as unknown as { fake: Fake }).fake.say(s), status)
const show = (page: Page) => page.evaluate(() => (window as unknown as { fake: Fake }).fake.show())
const asked = (page: Page) => page.evaluate(() => (window as unknown as { fake: Fake }).fake.asked)

async function app(page: Page, { updates = true, first = { state: 'idle' } as Status, path = '/width' } = {}) {
  await page.addInitScript(
    ({ updates, first }) => {
      const hear = { change: new Set<(s: unknown) => void>(), show: new Set<() => void>(), command: new Set<(name: string) => void>() }
      const f: Fake = {
        asked: [],
        say: (s) => hear.change.forEach((h) => h(s)),
        show: () => hear.show.forEach((h) => h()),
        command: (name) => hear.command.forEach((h) => h(name)),
      }
      function on<T>(all: Set<T>) {
        return (h: T) => {
          all.add(h)
          return () => all.delete(h)
        }
      }
      Object.assign(window, {
        fake: f,
        recipeRoomDesktop: {
          platform: 'darwin',
          version: '0.0.3',
          onCommand: on(hear.command),
          setChrome() {},
          ...(updates
            ? {
                updates: {
                  state: async () => first,
                  check: async () => f.asked.push('check'),
                  install: async () => f.asked.push('install'),
                  onChange: on(hear.change),
                  onShow: on(hear.show),
                },
              }
            : {}),
        },
      })
    },
    { updates, first },
  )
  const fixture = await mockedWorkspace(page)
  await page.goto(path)
  await expect(page.locator(path === '/width' ? '[data-mine]' : '[data-chat-composer]').first()).toBeVisible()
  return fixture
}
const at = (page: Page) => page.getByTestId('update-window')
const bar = (page: Page) => page.getByTestId('update-bar').filter({ visible: true })

test('a check in the background says nothing until there is something to fetch, then a bar that holds its own room', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const fixture = await app(page)
  for (const state of ['checking', 'current', 'checking', 'failed', 'idle', 'unsigned']) {
    await say(page, { state, failedAt: 'check' })
    await expect(bar(page)).toHaveCount(0)
    await expect(at(page)).toHaveCount(0)
  }
  await say(page, { state: 'available', version: '0.0.4' })
  await expect(bar(page)).toHaveCount(1)
  await expect(bar(page)).toContainText('Version 0.0.4 is available')
  await expect(bar(page).getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', /./)
  await say(page, { state: 'downloading', version: '0.0.4', percent: 42 })
  await expect(bar(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42')
  await expect(bar(page)).toContainText('42%')
  await expect(at(page), 'nobody asked for a window').toHaveCount(0)
  /* At the sidebar's foot, under its list and not over it. */
  const side = (await page.locator('[data-side-column]').boundingBox())!
  const box = (await bar(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(side.x)
  expect(box.x + box.width).toBeLessThanOrEqual(side.x + side.width)
  expect(box.y + box.height).toBeLessThanOrEqual(900)
  const list = (await page.locator('[data-side-column] [data-fluid]').first().boundingBox())!
  expect(list.y + list.height).toBeLessThanOrEqual(box.y)
  await info.attach('downloading', { body: await page.screenshot(), contentType: 'image/png' })
  /* The same foot in the dark. */
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await show(page)
  await info.attach('dark', { body: await page.screenshot(), contentType: 'image/png' })
  await page.keyboard.press('Escape')
  await say(page, { state: 'ready', version: '0.0.4' })
  await expect(at(page)).toHaveCount(0)
  await expect(page.getByTestId('update-restart').filter({ visible: true })).toBeVisible()
  await info.attach('ready', { body: await page.screenshot(), contentType: 'image/png' })
  expect(await asked(page), 'and nothing restarted').toEqual([])
  expect(fixture.errors).toEqual([])
})

test('asked for, the window goes from looking to ready; later keeps the button, and only the button restarts', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await app(page)
  const shot = async (name: string) => info.attach(name, { body: await at(page).screenshot(), contentType: 'image/png' })
  await say(page, { state: 'checking' })
  await show(page)
  await expect(at(page)).toContainText('Checking for updates')
  await expect(page.getByTestId('update-away')).toBeFocused()
  await shot('checking')
  await say(page, { state: 'current' })
  await expect(at(page)).toContainText('You have the latest version, 0.0.3.')
  await shot('current')
  const height = (await at(page).boundingBox())!.height
  await say(page, { state: 'available', version: '0.0.4' })
  await expect(at(page)).toContainText('Version 0.0.4 is available')
  await say(page, { state: 'downloading', version: '0.0.4', percent: 10 })
  await expect(at(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10')
  await expect(page.getByTestId('update-away'), 'the keyboard stays in it as it changes').toBeFocused()
  await shot('downloading')
  expect((await at(page).boundingBox())!.height).toBe(height)

  /* Shut while it downloads: the bar goes on, and a press on it is the way back. */
  await page.getByTestId('update-away').click()
  await expect(at(page)).toHaveCount(0)
  await say(page, { state: 'downloading', version: '0.0.4', percent: 90 })
  await expect(bar(page)).toContainText('90%')
  await bar(page).getByTestId('update-open').click()
  await expect(at(page)).toContainText('90%')
  await say(page, { state: 'ready', version: '0.0.4' })
  await expect(at(page)).toContainText('Copy Recovered Text')
  await expect(page.getByTestId('update-restart-now')).toBeVisible()
  await expect(page.getByTestId('update-restart-now'), 'a key already on its way restarts nothing').not.toBeFocused()
  await shot('ready')

  /* Later, by its button and by Escape: nothing asked, the button stays. */
  await page.getByTestId('update-away').click()
  await expect(at(page)).toHaveCount(0)
  await show(page)
  await page.keyboard.press('Escape')
  await expect(at(page)).toHaveCount(0)
  await expect(page.getByTestId('update-restart').filter({ visible: true })).toBeVisible()
  await page.getByTestId('nav-projects-all').click()
  await expect(page.getByTestId('update-restart').filter({ visible: true }), 'on every screen').toBeVisible()
  expect(await asked(page)).toEqual([])

  await page.getByTestId('update-restart').filter({ visible: true }).click()
  expect(await asked(page)).toEqual(['install'])
  await say(page, { state: 'verifying', version: '0.0.4' })
  await expect(page.getByTestId('update-restart').filter({ visible: true }), 'one press, one restart').toHaveCount(0)
  await say(page, { state: 'restarting', version: '0.0.4' })
  await expect(bar(page)).toContainText('Restarting')
  /* The text could not be kept, so the app stayed: it says why, and the button is back. */
  await say(page, { state: 'ready', version: '0.0.4' })
  await expect(at(page)).toContainText('Recipe Room didn’t restart')
  await expect(at(page)).toContainText('couldn’t confirm that your unsent text is saved')
  await expect(page.getByTestId('update-restart-now')).toBeVisible()
  await shot('stayed')
  await page.getByTestId('update-away').click()
  await expect(bar(page)).toContainText('Version 0.0.4 is ready')
  await expect(page.getByTestId('update-restart').filter({ visible: true })).toBeVisible()
  expect(await asked(page), 'and it tries nothing by itself').toEqual(['install'])
})

test('a failed install says so without being asked, and a failure can be tried again', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await app(page, { first: { state: 'ready', version: '0.0.4' } })
  await page.getByTestId('update-restart').filter({ visible: true }).click()
  await say(page, { state: 'verifying', version: '0.0.4' })
  await say(page, { state: 'failed', failedAt: 'install' })
  await expect(at(page)).toContainText('Couldn’t install the update')
  await info.attach('failed', { body: await at(page).screenshot(), contentType: 'image/png' })
  await page.getByTestId('update-again').click()
  expect(await asked(page)).toEqual(['install', 'check'])
  await say(page, { state: 'checking' })
  await expect(at(page)).toContainText('Checking for updates')
  await say(page, { state: 'failed', failedAt: 'check' })
  await expect(at(page)).toContainText('Couldn’t check for updates')
  await say(page, { state: 'failed', failedAt: 'download' })
  await expect(at(page)).toContainText('Couldn’t download the update')
  await say(page, { state: 'unsigned' })
  await expect(at(page)).toContainText('This copy can’t update itself')
  await expect(page.getByTestId('update-again')).toHaveCount(0)
})

test('the keyboard goes round the window’s own buttons, and back to the words being written', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await app(page, { first: { state: 'ready', version: '0.0.4' }, path: `/width/chat/${channel.id}` })
  const line = page.locator('[data-chat-composer]').first().getByLabel('Message')
  await line.click()
  await page.keyboard.type('half a sentnce')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  /* The editor hears of a caret a moment after the page has moved it. */
  const caret = () =>
    line.evaluate((el) => (el as unknown as { editor: { state: { selection: { from: number } } } }).editor.state.selection.from)
  await expect.poll(caret).toBe(12)
  await show(page)
  const away = page.getByTestId('update-away')
  const restart = page.getByTestId('update-restart-now')
  const shut = at(page).getByRole('button').first()
  await expect(away).toBeFocused()
  for (const [key, next] of [
    ['Tab', restart],
    ['Tab', shut],
    ['Tab', away],
    ['Shift+Tab', shut],
    ['Shift+Tab', restart],
  ] as const) {
    await page.keyboard.press(key)
    await expect(next).toBeFocused()
  }
  /* The app's own keys are the app's, not the window's. */
  await page.keyboard.press('c')
  await expect(page.locator('[role="dialog"]')).toHaveCount(1)
  /* Pressed, its button goes with the state, and the keyboard stays. */
  await page.keyboard.press('Enter')
  expect(await asked(page)).toEqual(['install'])
  await say(page, { state: 'verifying', version: '0.0.4' })
  await expect(away).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(shut).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(away).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(at(page)).toHaveCount(0)
  await expect(line).toBeFocused()
  await page.keyboard.type('e')
  await expect(line, 'and the caret is where it was').toHaveText('half a sentence')
})

test('with the sidebar shut it is a glyph there, and with no sidebar it floats in that corner', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await app(page, { first: { state: 'ready', version: '0.0.4' } })
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.command('toggle-sidebar'))
  const side = page.locator('[data-side-column]')
  await expect(side).toHaveAttribute('data-shut', '')
  const glyph = page.locator('[data-update-dock] [data-testid="update-open"]')
  await expect(glyph).toHaveAttribute('aria-label', 'Version 0.0.4 is ready')
  await expect(bar(page)).toHaveCount(0)
  const box = (await glyph.boundingBox())!
  const column = (await side.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(column.x + column.width)
  await info.attach('shut', { body: await page.screenshot(), contentType: 'image/png' })
  await glyph.click()
  await expect(at(page)).toContainText('Version 0.0.4 is ready')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 800, height: 700 })
  await expect(bar(page)).toHaveCount(1)
  await expect(page.locator('[data-update-float]')).toBeVisible()
  await info.attach('narrow', { body: await page.screenshot(), contentType: 'image/png' })
})

test('in a browser, and in an older app with no word of updates, there is none of it', async ({ page }) => {
  const fixture = await app(page, { updates: false })
  await expect(page.locator('[data-update-dock], [data-update-float], [data-testid="update-window"]')).toHaveCount(0)
  expect(fixture.errors).toEqual([])
})
