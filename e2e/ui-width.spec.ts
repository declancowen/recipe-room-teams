import { expect, test as base, type Page } from '@playwright/test'
import { actor, channel, direct, mockedWorkspace } from './mockedWorkspace.js'

// Default headless Chromium hides scrollbars, concealing the width changes
// caused by a second native track during page entrance.
const test = base.extend({
  launchOptions: async ({ launchOptions }, use) => {
    await use({
      ...launchOptions,
      ignoreDefaultArgs:
        launchOptions.ignoreDefaultArgs === true ? true : [...(launchOptions.ignoreDefaultArgs ?? []), '--hide-scrollbars'],
    })
  },
})

async function go(page: Page, path: string) {
  // The app's popstate route path, without remounting its shell or losing
  // cached answers between surfaces. Project tabs below use actual clicks.
  await page.evaluate((path) => {
    history.pushState(null, '', path)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

async function watchEdges(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const samples: { left: number; right: number; paneRight: number; track: number }[] = []
    const probe = { samples, running: true }
    Object.assign(window, { widthProbe: probe })
    const sample = () => {
      const el = document.querySelector<HTMLElement>(selector)
      if (el) {
        const pane = document.querySelector('main')!.getBoundingClientRect()
        const box = el.getBoundingClientRect()
        const main = document.querySelector('main')!
        samples.push({ left: box.left, right: box.right, paneRight: pane.right, track: main.offsetWidth - main.clientWidth })
      }
      if (probe.running) requestAnimationFrame(sample)
    }
    sample()
  }, selector)
}

async function stopEdges(page: Page) {
  return page.evaluate(() => {
    const probe = (
      window as unknown as {
        widthProbe: { running: boolean; samples: { left: number; right: number; paneRight: number; track: number }[] }
      }
    ).widthProbe
    probe.running = false
    return probe.samples
  })
}

const spread = (values: number[]) => Math.max(...values) - Math.min(...values)

for (const width of [1440, 1024, 768, 390]) {
  for (const companions of [false, true]) {
    test(`progress cards fill their row with ${companions ? 'paired' : 'single'} charts at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      const fixture = await mockedWorkspace(page, companions)
      await page.goto('/width/reports')
      const weeks = page.locator('[data-report-card="weeks"]')
      await expect(weeks).toBeVisible()
      await expect(page.locator('[data-report-card="projects"]')).toHaveCount(companions ? 1 : 0)
      await expect(weeks.locator('table tbody tr')).toHaveCount(1)
      await weeks.locator('[data-weeks]').focus()
      await page.keyboard.press('ArrowRight')
      await expect(weeks.locator('[data-report-tip]')).toContainText('0')
      const reports = await page.locator('[data-report-lane="charts"]').evaluate((lane) => {
        const box = (selector: string) => {
          const rect = lane.querySelector(selector)?.getBoundingClientRect()
          return rect ? { left: rect.left, right: rect.right, top: rect.top } : null
        }
        return {
          weeks: box('[data-report-card="weeks"]')!,
          projects: box('[data-report-card="projects"]'),
          next: box('[data-report-card="next"]')!,
        }
      })
      expect(Math.abs(reports.weeks.left - reports.next.left)).toBeLessThanOrEqual(1)
      expect(
        Math.abs((reports.projects?.top === reports.weeks.top ? reports.projects.right : reports.weeks.right) - reports.next.right),
      ).toBeLessThanOrEqual(1)

      const personal = []
      for (const path of ['/width', `/width/members/${actor.id}`]) {
        await go(page, path)
        const stats = page.locator('[data-person-stats]')
        await expect(stats.locator('[data-bars]')).toBeVisible()
        await expect(stats.locator('[data-person-grid]')).toHaveCount(companions ? 1 : 0)
        personal.push(
          await stats.evaluate((section) => {
            const bars = section.querySelector('[data-bars]')!.getBoundingClientRect()
            const grid = section.querySelector('[data-person-grid]')?.getBoundingClientRect()
            const row = section.querySelector('[data-bars]')!.parentElement!.getBoundingClientRect()
            return {
              left: Math.min(bars.left, grid?.left ?? bars.left) - row.left,
              right: row.right - Math.max(bars.right, grid?.right ?? bars.right),
            }
          }),
        )
      }
      for (const bounds of personal) {
        expect(Math.abs(bounds.left)).toBeLessThanOrEqual(1)
        expect(Math.abs(bounds.right)).toBeLessThanOrEqual(1)
      }
      await info.attach('progress-card-edges', { body: JSON.stringify({ reports, personal }), contentType: 'application/json' })
      expect(fixture.errors).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    })
  }
}

for (const width of [2000, 1024, 390]) {
  test(`reading content stays centred with pane-edge scrollers at ${width}px`, async ({ page }, info) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 1000 })
    const fixture = await mockedWorkspace(page)
    await page.goto('/width/website/tasks?view=list')
    await expect(page.locator('[data-task]').first()).toBeVisible()
    const tabsBefore = width >= 1024 ? await page.locator('[data-project-tabs]').boundingBox() : null
    const underlineBefore = width >= 1024 ? await page.locator('[data-project-tabs] [data-tab-line]').boundingBox() : null
    const reading = []
    for (const [tool, content] of [
      ['posts', '[data-empty="pinboard"]'],
      ['settings', '[data-whole="project-settings"]'],
      ['activity', '[data-empty="abacus"]'],
    ]) {
      await go(page, `/width/website/${tool}`)
      const column = page.locator(content!)
      await expect(column).toBeVisible()
      const bounds = await column.evaluate((el) => {
        const scroll = el.closest<HTMLElement>('.reads')!
        const rect = scroll.getBoundingClientRect()
        const body = el.getBoundingClientRect()
        return {
          centre: Math.abs((body.left + body.right) / 2 - (rect.left + scroll.clientWidth / 2)),
          track: scroll.offsetWidth - scroll.clientWidth,
        }
      })
      expect(bounds.centre).toBeLessThanOrEqual(1)
      expect(bounds.track).toBe(12)
      reading.push({ tool, ...bounds })
      if (tabsBefore) {
        const tabs = (await page.locator('[data-project-tabs]').boundingBox())!
        expect(Math.abs(tabs.y - tabsBefore.y)).toBeLessThanOrEqual(1)
        expect(Math.abs(tabs.height - tabsBefore.height)).toBeLessThanOrEqual(1)
        const underline = (await page.locator('[data-project-tabs] [data-tab-line]').boundingBox())!
        expect(Math.abs(underline.y - underlineBefore!.y)).toBeLessThanOrEqual(1)
        expect(Math.abs(underline.height - underlineBefore!.height)).toBeLessThanOrEqual(1)
        if (tool === 'posts') {
          const action = (await page.getByTestId('create-new-post').boundingBox())!
          expect(action.y).toBeGreaterThanOrEqual(tabs.y)
          expect(tabs.y + tabs.height - action.y - action.height).toBeGreaterThanOrEqual(8)
        }
      }
    }
    const chats = []
    for (const path of [`/width/chat/${channel.id}`, `/width/chat/${direct.id}`, '/width/website/messages']) {
      await go(page, path)
      await expect(page.locator('[data-history] [data-empty="talk"]')).toBeVisible()
      await expect(page.getByTestId('import-slack')).toHaveCount(0)
      await expect(page.getByTestId('import-slack-help')).toHaveCount(0)
      const bounds = await page.locator('[data-chat-frame]').evaluate((frame) => {
        const scroll = frame.querySelector<HTMLElement>('[data-history]')!
        const history = scroll.getBoundingClientRect()
        const content = scroll.querySelector('[data-empty]')!.getBoundingClientRect()
        const composer = frame.querySelector('[data-chat-composer]')!.getBoundingClientRect()
        return {
          centre: Math.abs((content.left + content.right) / 2 - (history.left + scroll.clientWidth / 2)),
          aligned: Math.abs(content.left - composer.left) + Math.abs(content.right - composer.right),
          track: scroll.offsetWidth - scroll.clientWidth,
          width: composer.width,
        }
      })
      expect(bounds.centre).toBeLessThanOrEqual(1)
      expect(bounds.aligned).toBeLessThanOrEqual(1)
      expect(bounds.track).toBe(12)
      expect(bounds.width).toBeLessThanOrEqual(800)
      chats.push({ path, ...bounds })
    }
    const line = page.locator('[data-chat-composer]').first().getByLabel('Message')
    await line.fill('@Chat')
    const mentions = page.locator('[data-mention-list]')
    await expect(mentions).toBeVisible()
    expect(
      await mentions.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('[data-mention-list]') === el
      }),
    ).toBe(true)
    await line.fill('')
    fixture.overflow()
    await page.reload()
    await expect(page.locator('[data-history] [data-message]')).toHaveCount(60)
    expect(await page.locator('[data-history]').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0)
    if (width >= 1024) {
      const message = page.locator('[data-history] [data-message]').last()
      await message.hover()
      await message.getByRole('button', { name: 'Reply in thread' }).click()
      await expect(page.locator('[data-thread]')).toBeVisible()
      if (width === 2000) {
        const bounds = await page.locator('[data-history]').evaluate((scroll) => {
          const history = scroll.getBoundingClientRect()
          const column = scroll.lastElementChild!.getBoundingClientRect()
          const composer = scroll.closest('[data-chat-frame]')!.querySelector('[data-chat-composer]')!.getBoundingClientRect()
          return {
            centre: Math.abs((column.left + column.right) / 2 - (history.left + scroll.clientWidth / 2)),
            aligned: Math.abs(column.left - composer.left) + Math.abs(column.right - composer.right),
          }
        })
        expect(bounds.centre).toBeLessThanOrEqual(1)
        expect(bounds.aligned).toBeLessThanOrEqual(1)
      }
      await page.getByTestId('close-thread').click()
      await expect(page.locator('[data-thread]')).toHaveCount(0)
      await go(page, '/width')
      await page.locator(`aside [data-order="${direct.id}"]`).click({ modifiers: ['Alt'] })
      const beside = page.locator('[data-beside-panel]')
      await expect(beside.locator('[data-chat-composer]')).toBeVisible()
      expect(
        await beside.locator('[data-history]').evaluate((scroll) => {
          const content = scroll.lastElementChild!.getBoundingClientRect()
          const composer = scroll.closest('[data-chat-frame]')!.querySelector('[data-chat-composer]')!.getBoundingClientRect()
          return Math.abs(content.left - composer.left) + Math.abs(content.right - composer.right)
        }),
      ).toBeLessThanOrEqual(1)
      await page.getByTestId('beside-close').click()
      await expect(beside).toHaveCount(0)
    }
    expect(fixture.errors).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    await info.attach('reading-column-geometry', { body: JSON.stringify({ reading, chats }), contentType: 'application/json' })
  })
}

for (const width of [1440, 1024, 768, 390]) {
  test(`content keeps both edges through navigation and delayed overflow at ${width}px`, async ({ page }, info) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    const fixture = await mockedWorkspace(page)
    await page.goto('/width')
    await expect(page.locator('[data-mine]')).toHaveCount(1)
    const content = 'main [data-my-table], main [data-surface-content]'
    await watchEdges(page, content)
    fixture.overflow()
    await page.locator('[data-my-table] [data-pick="created"]').click()
    await expect(page.locator('[data-mine]')).toHaveCount(60)
    expect(
      await page.locator('[data-my-table]').evaluate((el) => {
        const scroller = el.closest('[data-foot]')!
        return scroller.scrollHeight - scroller.clientHeight
      }),
    ).toBeGreaterThan(0)
    await page.locator('[data-my-table]').evaluate((el) => {
      const scroller = el.closest('[data-foot]')!
      scroller.scrollTop = scroller.scrollHeight
    })
    await expect
      .poll(() =>
        page.locator('[data-my-table]').evaluate((el) => {
          const scroller = el.closest('[data-foot]')!.getBoundingClientRect()
          const last = [...el.querySelectorAll('[data-mine]')].at(-1)!.getBoundingClientRect()
          return last.top >= scroller.top - 1 && last.bottom <= scroller.bottom + 1
        }),
      )
      .toBe(true)
    const destinations = ['/reports', '/projects', '/members', '/members/agents', '/chat', '']
    for (const path of destinations) {
      if (width >= 1024 && path === '/reports') await page.getByTestId('nav-reports').click()
      else await go(page, `/width${path}`)
      await expect(page.locator(content).first()).toBeVisible()
      if (path === '/reports') await expect(page.locator('[data-reports-dashboard]')).toBeVisible()
      // Keep recording through arrival/fade and settled frames.
      await page.waitForTimeout(350)
    }
    const samples = await stopEdges(page)
    await info.attach('workspace-edges', { body: JSON.stringify(samples), contentType: 'application/json' })
    expect(samples.length).toBeGreaterThan(10)
    for (const edge of ['left', 'right', 'paneRight', 'track'] as const)
      expect(spread(samples.map((s) => s[edge])), edge).toBeLessThanOrEqual(1)
    expect(fixture.errors).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}

test('the edge probe detects a real 12px scrollbar width regression', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const fixture = await mockedWorkspace(page)
  await page.goto('/width')
  await expect(page.locator('[data-mine]')).toHaveCount(1)
  // Deliberate failure control: the production stylesheet is untouched.
  await page.addStyleTag({ content: '[data-foot], [data-steady] { scrollbar-gutter: auto !important; }' })
  await watchEdges(page, '[data-my-table]')
  fixture.overflow()
  await page.locator('[data-my-table] [data-pick="created"]').click()
  await expect(page.locator('[data-mine]')).toHaveCount(60)
  const samples = await stopEdges(page)
  expect(spread(samples.map((s) => s.right))).toBeGreaterThanOrEqual(10)
  expect(spread(samples.map((s) => s.left))).toBeLessThanOrEqual(1)
  expect(fixture.errors).toEqual([])
})

for (const width of [1440, 1024, 768, 390]) {
  test(`followup project and settings scroll ownership ${width}`, async ({ page }, info) => {
    test.setTimeout(90000)
    await page.setViewportSize({ width, height: 900 })
    const fixture = await mockedWorkspace(page)
    fixture.overflow()
    await page.goto('/width/website/tasks?view=list')
    await expect(page.locator('[data-task]').first()).toBeVisible()
    await watchEdges(page, '[data-tool-body]')
    const scrolls = []
    for (const tool of ['files', 'posts', 'activity', 'settings', 'home', 'calendar', 'tasks']) {
      if (width >= 1024) await page.getByTestId(`tab-${tool}`).click()
      else await go(page, `/width/website/${tool}`)
      await expect(page.locator('[data-tool-body]')).toBeVisible()
      if (tool === 'settings') await expect(page.locator('[data-whole="project-settings"]')).toBeVisible()
      await page.waitForTimeout(800)
      scrolls.push(
        await page.locator('[data-tool-body]').evaluate((body) => {
          return [...body.querySelectorAll<HTMLElement>('*')]
            .filter((el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
            .map((el) => {
              el.scrollTop = el.scrollHeight
              return { cls: el.className, scroll: el.scrollTop, max: el.scrollHeight - el.clientHeight }
            })
        }),
      )
    }
    const samples = await stopEdges(page)
    for (const edge of ['left', 'right', 'paneRight', 'track'] as const)
      expect(spread(samples.map((s) => s[edge])), edge).toBeLessThanOrEqual(1)
    for (const path of ['/width/settings/preferences', '/width/instance']) {
      await go(page, path)
      await expect(page.locator(path.includes('instance') ? '[data-testid="instance"]' : '[data-whole="settings"]')).toBeVisible()
      const scroller = page.locator('main [data-foot]').last()
      await scroller.evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      const bounds = await scroller.evaluate((el) => ({ top: el.scrollTop, max: el.scrollHeight - el.clientHeight }))
      expect(Math.abs(bounds.top - bounds.max)).toBeLessThanOrEqual(1)
      scrolls.push(bounds)
    }
    expect(fixture.errors).toEqual([])
    await info.attach('project-edges', { body: JSON.stringify({ samples, scrolls }), contentType: 'application/json' })
  })
}
