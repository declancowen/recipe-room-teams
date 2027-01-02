import { expect, test, type Page } from '@playwright/test'
import { actor, mockedWorkspace, tasks } from './mockedWorkspace.js'

/* Twelve weeks and half a year of days, so both charts are drawn. */
const day = (from: string, by: number) => new Date(Date.parse(`${from}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10)
const weeks = Array.from({ length: 12 }, (_, i) => ({
  week: day('2026-10-12', i * 7),
  done: [0, 3, 0, 12, 6, 0, 1, 0, 0, 2, 4, 9][i]!,
  said: 0,
}))
const days = Array.from({ length: 200 }, (_, i) => ({ day: day('2026-06-16', i), n: i % 9 }))

async function open(page: Page, answers: { created?: unknown[]; fails?: string } = {}) {
  const fixture = await mockedWorkspace(page)
  await page.route(`**/api/people/${actor.id}`, (r) =>
    r.fulfill({ json: { projects: [], open: tasks.slice(0, 3), weeks, hours: [], days } }),
  )
  await page.route('**/api/my/tasks?**', async (r) => {
    const tab = new URL(r.request().url()).searchParams.get('tab')
    if (answers.fails === tab) return r.fulfill({ status: 500, json: { error: { message: 'no' } } })
    await r.fulfill({ json: { tasks: tab === 'assigned' ? tasks.slice(0, 4) : tab === 'created' ? (answers.created ?? tasks) : [] } })
  })
  await page.goto('/width')
  await expect(page.locator('[data-person-stats] [data-bars]')).toBeVisible()
  await expect(page.locator('[data-mine]')).toHaveCount(4)
  /* On a narrow screen the mark of the app is over the page until it is ready. */
  await expect(page.locator('#splash')).toHaveCount(0)
  return fixture
}

for (const [width, beside] of [
  [1440, true],
  [1280, true],
  [768, false],
  [390, false],
] as const)
  test(`the weeks' bars fill their card ${beside ? 'beside' : 'under'} Activity at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const fixture = await open(page)
    const at = await page.locator('[data-person-stats]').evaluate((stats) => {
      const box = (el: Element) => {
        const r = el.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom, height: r.height }
      }
      const grid = stats.querySelector('[data-person-grid]')!
      const bars = stats.querySelector('[data-bars]')!
      return {
        grid: { card: box(grid), chart: box(grid.children[1]!), foot: box(grid.children[2]!) },
        bars: { card: box(bars), chart: box(bars.children[1]!), foot: box(bars.children[2]!) },
        heights: [...bars.querySelectorAll('[data-week]')].map((el) => el.firstElementChild!.getBoundingClientRect().height),
        /* What is under the chart's last line, which is the card's own padding. */
        spare: bars.getBoundingClientRect().bottom - bars.children[2]!.getBoundingClientRect().bottom,
      }
    })
    if (beside) {
      expect(Math.abs(at.bars.card.top - at.grid.card.top)).toBeLessThanOrEqual(1)
      expect(Math.abs(at.bars.card.height - at.grid.card.height)).toBeLessThanOrEqual(1)
      expect(Math.abs(at.bars.chart.bottom - at.grid.chart.bottom), 'one baseline').toBeLessThanOrEqual(1)
      expect(Math.abs(at.bars.foot.bottom - at.grid.foot.bottom), 'one last line').toBeLessThanOrEqual(1)
    } else expect(at.bars.card.top).toBeGreaterThan(at.grid.card.bottom)
    expect(at.spare).toBeLessThanOrEqual(15)
    const tall = at.bars.chart.height
    expect(tall).toBeGreaterThanOrEqual(96)
    /* The busiest week is the whole height, the rest their share, none a line. */
    weeks.forEach((w, i) => {
      expect(Math.abs(at.heights[i]! - (w.done === 0 ? 2 : Math.max(4, (w.done / 12) * tall)))).toBeLessThanOrEqual(1)
    })
    const chart = page.locator('[data-bars] [role="img"]')
    await expect(chart).toHaveAttribute('aria-label', /12 .*6 /)
    if (beside) {
      await page.locator('[data-bars] [data-week="2026-11-02"]').hover()
      await expect(page.locator('[data-bars] figcaption')).toContainText('12 ·')
    }
    await info.attach('stats', {
      body: await page.locator('[data-person-stats]').screenshot({ animations: 'disabled' }),
      contentType: 'image/png',
    })
    expect(fixture.errors).toEqual([])
  })

for (const width of [1440, 1024, 390])
  test(`every tab and the calendar stay in the one card at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const fixture = await open(page, { created: [] })
    await page.locator('[data-my-table]').evaluate((el) => Object.assign(window, { card: el }))
    const card = async () => {
      const same = await page.locator('[data-my-table]').evaluate((el) => el === (window as unknown as { card: Element }).card)
      expect(same, 'the same card, not another').toBe(true)
      const table = (await page.locator('[data-my-table]').boundingBox())!
      const tools = (await page.locator('[data-my-table] [data-tool-row]').boundingBox())!
      expect(tools.y - table.y).toBeLessThanOrEqual(2)
      return { ...table, tools }
    }
    const first = await card()
    for (const [tab, said] of [
      ['created', 'No tasks created by you'],
      ['subscribed', 'No subscribed tasks'],
    ] as const) {
      await page.locator(`[data-my-table] [data-pick="${tab}"]`).click()
      await expect(page.locator('[data-my-table]')).toContainText(said)
      await expect(page).toHaveURL(new RegExp(tab))
      const now = await card()
      expect([now.x, now.y, now.width]).toEqual([first.x, first.y, first.width])
      await expect(page.locator('[data-person-stats]')).toBeVisible()
    }
    await page.goBack()
    await expect(page.locator('[data-my-table] [data-pick="created"][data-on]')).toBeVisible()
    await page.locator('[data-my-table] [data-pick="assigned"]').click()
    await expect(page.locator('[data-my-table] [data-mine]')).toHaveCount(4)
    expect((await card()).y).toBe(first.y)

    await page.getByTestId('my-view-calendar').click()
    await expect(page).toHaveURL(/view=calendar/)
    await expect(page.locator('[data-my-table] [data-calendar]')).toBeVisible()
    await expect(page.locator('[data-calendar]')).toHaveCount(1)
    const open_ = await card()
    expect([open_.x, open_.width]).toEqual([first.x, first.width])
    /* Whole on the screen, its controls too: a wheel over it moves its weeks. */
    expect(open_.y).toBeGreaterThanOrEqual(0)
    expect(open_.y + open_.height).toBeLessThanOrEqual(900)
    expect(open_.height).toBeGreaterThanOrEqual(519)
    await expect(page.locator('[data-my-table] [data-mine]')).toHaveCount(0)
    await info.attach('calendar', { body: await page.screenshot(), contentType: 'image/png' })
    await page.locator('[data-my-table] [data-pick="created"]').click()
    await expect(page).toHaveURL(/created.*view=calendar|view=calendar.*created/)
    await expect(page.locator('[data-my-table] [data-calendar]')).toBeVisible()
    const other = await card()
    expect([other.x, other.y, other.width, other.height]).toEqual([open_.x, open_.y, open_.width, open_.height])

    await page.goBack()
    await page.goBack()
    await expect(page.locator('[data-my-table] [data-calendar]')).toHaveCount(0)
    await expect(page.locator('[data-my-table] [data-mine]')).toHaveCount(4)
    expect((await card()).width).toBe(first.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(fixture.errors).toEqual([])
  })

test('a long tab scrolls the page with its card, and a tab that cannot be read keeps it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, { fails: 'subscribed' })
  await page.locator('[data-my-table] [data-pick="created"]').click()
  await expect(page.locator('[data-mine]')).toHaveCount(60)
  const pane = page.locator('[data-foot]').filter({ has: page.locator('[data-my-table]') })
  await page.locator('[data-mine]').first().hover()
  await page.mouse.wheel(0, 600)
  await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(300)
  await pane.evaluate((el) => {
    el.scrollTop = 0
  })
  const was = (await page.locator('[data-my-table]').boundingBox())!
  await page.locator('[data-my-table] [data-pick="subscribed"]').click()
  await expect(page.locator('[data-mine]')).toHaveCount(0)
  const now = (await page.locator('[data-my-table]').boundingBox())!
  expect([now.x, now.y, now.width]).toEqual([was.x, was.y, was.width])
  await page.locator('[data-my-table] [data-pick="assigned"]').click()
  await expect(page.locator('[data-mine]')).toHaveCount(4)
})
