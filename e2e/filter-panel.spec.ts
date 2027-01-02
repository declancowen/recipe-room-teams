import { expect, test, type Page } from '@playwright/test'
import { actor, mockedWorkspace, tasks } from './mockedWorkspace.js'

/* Without the opening fades, so a picture of the page is not one of a page coming in. */
test.use({ contextOptions: { reducedMotion: 'reduce' } })

/* A project with more labels than any screen has room for. */
const project = '11111111-1111-4111-8111-111111111111'
const label = (i: number) => ({
  id: `99999999-9999-4999-8999-${String(i).padStart(12, '0')}`,
  name: i === 24 ? 'Zebra crossing' : `Label ${i} with a name as long as people give them`,
  color: 'blue',
})
const labels = Array.from({ length: 24 }, (_, i) => label(i + 1))
const last = labels.at(-1)!

async function open(page: Page, query: string) {
  const fixture = await mockedWorkspace(page)
  /* Every third task wears the last label and is the reader's own. */
  const rows = tasks.map((t, i) => (i % 3 ? t : { ...t, labels: [last], assignee_id: actor.id, assignee_ids: [actor.id] }))
  await page.route(`**/api/projects/${project}/labels**`, (r) => r.fulfill({ json: { labels } }))
  await page.route(`**/api/projects/${project}/tasks**`, (r) =>
    r.fulfill({
      json: { tasks: rows, lists: [{ id: rows[0]!.list_id, total: rows.length, next_cursor: null }] },
    }),
  )
  await page.route(`**/api/tasks/*`, (r) => {
    const id = new URL(r.request().url()).pathname.split('/').at(-1)
    return r.fulfill({
      json: {
        task: { ...rows.find((t) => t.id === id)!, body: null, author_id: actor.id, author_name: actor.name },
        steps: [],
        comments: [],
        time: [],
      },
    })
  })
  await page.goto(`/width/website/tasks${query}`)
  await expect(page.locator('[data-open-task]').first()).toBeVisible()
  await expect(page.locator('#splash')).toHaveCount(0)
  return fixture
}

for (const [width, height] of [
  [1440, 900],
  [1024, 420],
  [768, 500],
  [390, 844],
  [320, 480],
] as const)
  test(`every label and Clear filters are in reach at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    const fixture = await open(page, `?view=list&sort=due&who=mine&labels=${last.id}`)
    const wide = width >= 1024
    await expect(page.locator('[data-open-task]')).toHaveCount(20)
    await page.getByTestId(wide ? 'filter-menu' : 'view-menu').click()
    const panel = page.locator('[data-popover]')
    await expect(page.getByTestId(wide ? 'filter-panel' : 'view-panel')).toBeVisible()
    await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))

    /* Inside the window, and longer than it: what does not fit scrolls. */
    const box = (await panel.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(height + 1)
    const long = await panel.evaluate((el) => ({ over: el.scrollHeight - el.clientHeight, aside: el.scrollWidth - el.clientWidth }))
    expect(long.over).toBeGreaterThan(0)
    expect(long.aside).toBe(0)
    /* A long name takes a second line of its chip and stays inside it. */
    expect(
      await panel.evaluate(
        (el) =>
          [...el.querySelectorAll('[data-view-label]')].filter((b) => b.scrollHeight > b.clientHeight || b.scrollWidth > b.clientWidth)
            .length,
      ),
    ).toBe(0)

    /* Clear filters before anything is scrolled, and still there after. */
    const clear = page.getByTestId('filter-clear')
    const reachable = () =>
      clear.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return r.bottom <= window.innerHeight && el.contains(on)
      })
    expect(await reachable()).toBe(true)
    await page.screenshot({ path: info.outputPath('opened.png') })

    /* The wheel takes the panel to its last label and leaves the work where it was. */
    const behind = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('*')]
          .filter((e) => !e.closest('[data-popover]'))
          .map((e) => e.scrollTop)
          .join(),
      )
    const was = await behind()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 400)
    await expect.poll(() => panel.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1)
    expect(await behind()).toBe(was)
    expect(await reachable()).toBe(true)
    const end = panel.getByRole('button', { name: last.name })
    const clears = async () => (await end.boundingBox())!.y + (await end.boundingBox())!.height <= (await clear.boundingBox())!.y
    expect(await clears()).toBe(true)
    await page.screenshot({ path: info.outputPath('at-the-end.png') })

    /* The keyboard brings each label out from under the foot too. */
    await panel.evaluate((el) => el.scrollTo(0, 0))
    await panel.getByRole('button', { name: labels[21]!.name }).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(end).toBeFocused()
    await expect.poll(clears).toBe(true)

    /* Cleared: what narrowed the tasks goes, and how they are drawn stays. */
    await clear.click()
    await expect(page).not.toHaveURL(/labels=|who=/)
    await expect(page).toHaveURL(/sort=due/)
    await expect(clear).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect.poll(() => page.locator('[data-open-task]').count()).toBeGreaterThan(20)
    expect(fixture.errors).toEqual([])
  })

/* As wide as the margin, its ground ran into a side peek's own line. */
for (const how of ['side', 'centre', 'full'] as const)
  for (const width of [1440, 800])
    test(`the plus beside an empty line is clear of the edge and the words: ${how} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 })
      await page.addInitScript((how) => localStorage.setItem('open-tasks-in', how), how)
      await open(page, '?view=list')
      await page.locator('[data-open-task]').first().click()
      await expect(page.locator(`[data-task-in="${how}"]`)).toBeVisible()
      await page.getByTestId('task-body').click()
      const plus = page.getByTestId('block-menu')
      await plus.hover()
      await expect(plus).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await page.screenshot({ path: info.outputPath(`${how}.png`) })
      const at = await plus.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const inset = Number.parseFloat(getComputedStyle(el).borderLeftWidth)
        const words = document.querySelector('[data-testid="task-body"]')!.getBoundingClientRect().left
        const frame = document.querySelector('[data-task-in]')!.getBoundingClientRect().left
        const sheet = document.querySelector('[data-task-in]')!.closest('[data-panel]')?.getBoundingClientRect().left ?? 0
        return {
          press: r.width,
          left: r.left + inset - (frame < words ? frame : sheet),
          right: words - (r.right - inset),
          under: el.contains(document.elementFromPoint(r.left + inset + 1, r.top + r.height / 2)),
        }
      })
      expect(at.press).toBe(24)
      expect(at.left).toBeGreaterThanOrEqual(2)
      expect(at.right).toBeGreaterThanOrEqual(2)
      expect(at.under).toBe(true)
    })

/* Wider than the gutter, the link beside a paragraph was cut off by the page. */
for (const width of [1440, 800])
  test(`a paragraph’s link and the plus stand whole in a document’s margin at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 })
    await mockedWorkspace(page)
    const file = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      project_id: project,
      name: 'Notes',
      body: {
        type: 'doc',
        content: [{ type: 'paragraph', attrs: { blockId: 'abcd1234' }, content: [{ type: 'text', text: 'Words' }] }, { type: 'paragraph' }],
      },
      version: 2,
      author_id: actor.id,
      author_name: actor.name,
      created_at: '2026-12-29T10:00:00Z',
      updated_at: '2026-12-29T10:00:00Z',
      may_edit: true,
    }
    await page.route(`**/api/files/${file.id}`, (r) => r.fulfill({ json: { file, comments: [] } }))
    await page.goto(`/width/website/files/${file.id}`)
    const body = page.getByTestId('file-body')
    await expect(page.locator('#splash')).toHaveCount(0)
    /* How far a control's ground stands from the page's edge and from the words. */
    const clear = (control: string, ground: string) =>
      page.evaluate(
        ([control, ground]) => {
          const el = document.querySelector(control!)!
          const r = (ground ? el.querySelector(ground) : el)!.getBoundingClientRect()
          const inset = Number.parseFloat(getComputedStyle(el).borderLeftWidth)
          const words = document.querySelector('[data-testid="file-body"]')!.getBoundingClientRect().left
          const edge = document.querySelector('[data-foot]')!.getBoundingClientRect().left
          return Math.min(r.left + inset - edge, words - (r.right - inset))
        },
        [control, ground],
      )
    await body.locator('p').first().hover()
    const link = page.locator('[data-block-link]')
    await expect(link).toHaveCSS('opacity', '1')
    await link.hover()
    await page.screenshot({ path: info.outputPath('link.png') })
    expect(await clear('[data-block-link]', 'span')).toBeGreaterThanOrEqual(2)
    await body.locator('p').last().click()
    await page.getByTestId('block-menu').hover()
    await page.screenshot({ path: info.outputPath('plus.png') })
    expect(await clear('[data-testid="block-menu"]', '')).toBeGreaterThanOrEqual(2)
  })
