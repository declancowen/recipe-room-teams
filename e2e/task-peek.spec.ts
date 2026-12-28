import { test, expect, type Page } from '@playwright/test'
import { login, make, openProject } from './helpers.js'

/*
 * A task opened from the work: beside it, in the middle over it, or as the
 * page — `docs/specs/task-peek.md`.
 */
type In = 'side' | 'centre' | 'full'
const opensIn = (page: Page, to: In) =>
  page.addInitScript((v) => {
    try {
      if (localStorage.getItem('open-tasks-in') === null) localStorage.setItem('open-tasks-in', v)
    } catch {
      // No storage: the default.
    }
  }, to)

const task = (page: Page) => page.locator('[data-task-in]')
const row = (page: Page, title: string) => page.locator('[data-task]').filter({ hasText: title }).locator('[data-open-task]')
const onTask = /\/tasks\/\d+(\?|$)/

async function twoTasks(page: Page) {
  const stamp = `${Date.now()}`.slice(-7)
  await openProject(page, 'Website')
  await page.getByTestId('tool-tasks').click()
  const titles = [`Peek one ${stamp}`, `Peek two ${stamp}`] as const
  for (const t of titles) await make(page, page.getByTestId('create-new-task'), t)
  await expect(row(page, titles[1])).toBeVisible({ timeout: 15_000 })
  return titles
}

test('a side peek expands to the centre and returns to its side with the same draft and address', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  await login(page)
  const [title] = await twoTasks(page)
  const list = page.url()

  await row(page, title).click()
  await expect(page).toHaveURL(onTask)
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  const address = page.url()
  await expect(page.getByTestId('task-in-centre')).toHaveCount(1)
  await expect(page.getByTestId('task-in-side')).toHaveCount(0)
  await expect(page.getByTestId('task-in-full')).toHaveCount(0)
  await expect(page.getByTestId('task-title')).toHaveValue(title)
  /* The list is still there and still the reader's, the keyboard in the task. */
  await expect(row(page, title)).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-task-in]'))).toBe(true)
  /* Once it has come in: against the window's right edge. */
  await expect.poll(async () => (await task(page).boundingBox())!.x).toBe(1440 - 620)
  expect((await task(page).boundingBox())!.width).toBe(620)

  /* Expanding this side peek keeps its mounted comment draft. */
  const words = page.getByTestId('new-comment')
  await words.fill('Half a thought')

  await page.getByTestId('task-in-centre').click()
  await expect(page.getByRole('dialog', { name: title })).toBeVisible()
  await expect(page.getByTestId('task-in-centre')).toHaveCount(0)
  await expect(page.getByTestId('task-in-side')).toHaveCount(1)
  await expect(page.getByTestId('task-in-full')).toHaveCount(0)
  await expect(words).toHaveValue('Half a thought')
  expect(page.url()).toBe(address)
  await expect(page.locator('[data-task]').first()).toBeAttached()

  await page.getByTestId('task-in-side').click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  await expect(words).toHaveValue('Half a thought')
  expect(page.url()).toBe(address)
  await expect(row(page, title)).toBeVisible()
  await page.getByTestId('task-title').click()
  /* Out of the field, then out of the task: a field has its Escape first. */
  await page.keyboard.press('Escape')
  await expect(task(page)).toHaveCount(1)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.keyboard.press('Escape')
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(list)
  await expect(row(page, title)).toBeFocused()

  /* Said for that one alone: the next opens as chosen. */
  await row(page, title).click()
  await page.getByTestId('task-in-centre').click()
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  await row(page, title).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
})

test('closing a side peek slides it out over a steady list before returning focus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await opensIn(page, 'side')
  await login(page)
  const [title] = await twoTasks(page)
  const list = page.url()
  await row(page, title).click()
  const address = page.url()
  await expect.poll(async () => (await task(page).boundingBox())!.x).toBe(820)
  const before = (await task(page).boundingBox())!
  const work = await row(page, title).boundingBox()
  await page.getByTestId('new-comment').fill('Still here while closing')

  const middle = await task(page).evaluate(async (panel) => {
    const close = panel.querySelector<HTMLButtonElement>('[data-testid="close-task"]')!
    close.click()
    close.click()
    close.click()
    const exits = panel.getAnimations().filter((animation) => animation.id === 'task-side-close')
    const exit = exits[0]
    if (!exit) return null
    // Inspect a rendered middle frame without depending on machine speed.
    exit.pause()
    exit.currentTime = Number(exit.effect!.getTiming().duration) / 2
    await new Promise(requestAnimationFrame)
    const rect = panel.getBoundingClientRect()
    const result = {
      x: rect.x,
      width: rect.width,
      draft: panel.querySelector<HTMLInputElement>('[data-testid="new-comment"]')?.value,
      address: location.href,
      exits: exits.length,
    }
    exit.play()
    return result
  })
  expect(middle).not.toBeNull()
  expect(middle!.x).toBeGreaterThan(before.x)
  expect(middle!.x).toBeLessThan(1440)
  expect(middle!.width).toBe(before.width)
  expect(middle!.draft).toBe('Still here while closing')
  expect(middle!.address).toBe(address)
  expect(middle!.exits).toBe(1)
  expect(await row(page, title).boundingBox()).toEqual(work)
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(list)
  await expect(row(page, title)).toBeFocused()
})

test('opening another task cancels a side peek close without closing the new task', async ({ page }) => {
  await opensIn(page, 'side')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await login(page)
  const [one, two] = await twoTasks(page)
  await row(page, one).click()
  await expect(page.getByTestId('task-title')).toHaveValue(one)
  const previous = await task(page).evaluateHandle((panel) => {
    panel.querySelector<HTMLButtonElement>('[data-testid="close-task"]')!.click()
    const animation = panel.getAnimations().find((animation) => animation.id === 'task-side-close')!
    animation.pause()
    return {
      animation,
      done: animation.finished.then(
        () => 'finished',
        () => 'cancelled',
      ),
    }
  })
  await row(page, two).click()
  await expect(page.getByTestId('task-title')).toHaveValue(two)
  expect(await previous.evaluate((exit) => exit.done)).toBe('cancelled')
  expect(await previous.evaluate((exit) => exit.animation.playState)).toBe('idle')
  await expect(task(page)).not.toHaveAttribute('data-task-closing')
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  await expect(page).toHaveURL(onTask)
  await previous.dispose()
})

test('reduced motion closes a side peek without starting an exit animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await opensIn(page, 'side')
  await login(page)
  const [title] = await twoTasks(page)
  const list = page.url()
  await row(page, title).click()
  await expect(page.getByTestId('task-title')).toHaveValue(title)
  const closing = await task(page).evaluate((panel) => {
    panel.querySelector<HTMLButtonElement>('[data-testid="close-task"]')!.click()
    return {
      marked: panel.hasAttribute('data-task-closing'),
      animated: panel.getAnimations().some((animation) => animation.id === 'task-side-close'),
    }
  })
  expect(closing).toEqual({ marked: false, animated: false })
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(list)
  await expect(row(page, title)).toBeFocused()
})

test('Preferences says how tasks open, and the scrim shuts the one in the middle', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  await login(page)
  const ws = new URL(page.url()).pathname.split('/')[1]!
  await page.goto(`/${ws}/settings/preferences`)
  await expect(page.locator('[data-task-in-choice="side"]')).toBeVisible({ timeout: 15_000 })
  for (const mode of ['side', 'centre', 'full']) await expect(page.getByTestId(`open-tasks-in-${mode}`)).toBeVisible()
  await page.getByTestId('open-tasks-in-centre').click()
  await expect(page.locator('[data-task-in-choice="centre"]')).toBeVisible()

  const [title] = await twoTasks(page)
  await row(page, title).click()
  await expect(page.getByRole('dialog', { name: title })).toBeVisible()
  await expect(page.locator('[data-testid^="task-in-"]')).toHaveCount(0)
  await expect.poll(async () => (await task(page).boundingBox())!.width).toBe(980)
  expect((await task(page).boundingBox())!.x).toBe((1440 - 980) / 2)

  /* A menu inside it takes Escape first. */
  await page.getByTestId('task-menu').click()
  await expect(page.getByTestId('duplicate-task')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('duplicate-task')).toHaveCount(0)
  await expect(task(page)).toHaveCount(1)

  await page.mouse.click(60, 450)
  await expect(task(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(onTask)
  await expect(row(page, title)).toBeVisible()
})

test('a full-page default has no presentation controls and closes back to the list', async ({ page }) => {
  await opensIn(page, 'full')
  await login(page)
  const [title] = await twoTasks(page)
  const list = page.url()
  await row(page, title).click()
  await expect(task(page)).toHaveAttribute('data-task-in', 'full')
  await expect(page.getByTestId('task-title')).toHaveValue(title)
  await expect(page.locator('[data-testid^="task-in-"]')).toHaveCount(0)
  await expect(page.locator('[data-task]')).toHaveCount(0)
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
  expect(page.url()).toBe(list)
  await expect(row(page, title)).toBeVisible()
})

test('its address opens it over the list, and the arrows page through the list beside it', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await opensIn(page, 'side')
  await login(page)
  const [one, two] = await twoTasks(page)
  await row(page, one).click()
  await expect(page).toHaveURL(onTask)
  const address = page.url()

  await page.goto(address)
  await expect(page.getByTestId('task-title')).toHaveValue(one, { timeout: 15_000 })
  await expect(row(page, one)).toBeVisible()

  /* Whichever way the list has the two: there and back. */
  const titles = await page.locator('[data-task]').allInnerTexts()
  const at = (t: string) => titles.findIndex((x) => x.includes(t))
  const [there, back] = at(two) > at(one) ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight']
  await page.getByTestId('task-in-centre').click()
  await page.keyboard.press(there!)
  await expect(page.getByTestId('task-title')).toHaveValue(two)
  await expect(task(page)).toHaveAttribute('data-task-in', 'side')
  await page.keyboard.press(back!)
  await expect(page.getByTestId('task-title')).toHaveValue(one)

  await page.goBack()
  await expect(page.getByTestId('task-title')).toHaveValue(two)
  await page.getByTestId('close-task').click()
  await expect(task(page)).toHaveCount(0)
})

test('a task leaves History when a refreshed permission no longer allows it', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  const [title] = await twoTasks(page)
  await row(page, title).click()
  await page.getByTestId('open-history').click()
  await expect(page.getByTestId('task-history')).toBeVisible()

  /* The shell refreshes in place after reconnecting. The task stays mounted,
     so its selected tab must follow the refreshed permission too. */
  await page.route('**/api/me', async (route) => {
    const response = await route.fetch()
    const me = (await response.json()) as { can: string[] }
    await route.fulfill({ response, json: { ...me, can: me.can.filter((right) => right !== 'activity.read') } })
  })
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'))
    window.dispatchEvent(new Event('online'))
  })

  await expect(page.getByTestId('open-history')).toHaveCount(0)
  await expect(page.getByTestId('open-comments')).toHaveAttribute('data-on', 'true')
  await expect(page.getByTestId('task-history')).toHaveCount(0)
  await expect(page.getByTestId('task-title')).toHaveValue(title)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a task is always the page', async ({ page }) => {
    await opensIn(page, 'centre')
    await login(page)
    /* A task of this test's own, and the list it is in. */
    const list = await page.evaluate(async () => {
      const { access_token } = JSON.parse(localStorage.getItem('session') ?? '{}') as { access_token?: string }
      const headers = { 'x-api-version': '1', authorization: `Bearer ${access_token}`, 'content-type': 'application/json' }
      const me = (await (await fetch('/api/me', { headers })).json()) as { workspace: { slug: string } }
      const { projects } = (await (await fetch('/api/projects', { headers })).json()) as {
        projects: { id: string; slug: string; archived_at?: string | null }[]
      }
      const p = projects.find((x) => !x.archived_at)!
      await fetch(`/api/projects/${p.id}/tasks`, { method: 'POST', headers, body: JSON.stringify({ title: `Phone ${Date.now()}` }) })
      return `/${me.workspace.slug}/${p.slug}/tasks`
    })
    await page.goto(list)
    await page.locator('[data-open-task]').first().click()
    await expect(task(page)).toHaveAttribute('data-task-in', 'full', { timeout: 15_000 })
    await expect(page.locator('[data-testid^="task-in-"]')).toHaveCount(0)
    await page.getByTestId('close-task').click()
    await expect(page.locator('[data-open-task]').first()).toBeVisible()
  })
})
