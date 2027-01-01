import { expect, test as base, type Page } from '@playwright/test'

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

/* These mounted layout checks never sign in to, read, or write a real
   workspace. Delayed answers exercise the frame before data is available. */
const actor = { id: '22222222-2222-4222-8222-222222222222', name: 'Width Tester', timezone: 'Africa/Johannesburg' }
const workspace = { id: '33333333-3333-4333-8333-333333333333', name: 'Width Studio', slug: 'width' }
const project = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'website',
  key: 'WEB',
  name: 'Website',
  description: 'A project with short and overflowing content.',
  tools: ['tasks', 'messages', 'files', 'posts'],
  calendar: true,
  home: true,
  archived_at: null,
  sample: false,
  can: ['task.create', 'content.create', 'project.update', 'project.tools', 'activity.read', 'project.member.add'],
}
const list = { id: '44444444-4444-4444-8444-444444444444', name: 'To do', icon: 'circle', sort_key: 'a0' }
const channel = { id: '66666666-6666-4666-8666-666666666666', project_id: project.id, name: 'website-main', channel: true }
const direct = {
  id: '77777777-7777-4777-8777-777777777777',
  project_id: null,
  name: null,
  channel: false,
  others: 'Chat Tester',
  other_id: '88888888-8888-4888-8888-888888888888',
}
const tasks = Array.from({ length: 60 }, (_, i) => ({
  id: `55555555-5555-4555-8555-${String(i + 1).padStart(12, '0')}`,
  number: i + 1,
  title: `Task ${i + 1} with enough words to exercise the content width`,
  due_on: null,
  completed_at: null,
  icon: 'circle',
  project_id: project.id,
  project_name: project.name,
  project_key: project.key,
  list_id: list.id,
  assignee_id: null,
  assignee_ids: [],
  priority: null,
  starts_at: null,
  ends_at: null,
  sort_key: `a${String(i).padStart(2, '0')}`,
  parent_id: null,
  decided_at: '2026-12-29T10:00:00Z',
}))

async function mockedWorkspace(page: Page, companions = false) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.routeWebSocket('**/ws/**', (socket) => socket.close())
  await page.addInitScript(
    ({ actor, workspace }) => {
      localStorage.setItem(
        'session',
        JSON.stringify({ access_token: 'width-fixture', refresh_token: 'width-fixture', actor_id: actor.id, workspace_id: workspace.id }),
      )
      localStorage.setItem('tools-width-shut', '1')
      localStorage.setItem('push-offered', 'e2e')
      localStorage.setItem('recipe-room:stats-shut', '0')
    },
    { actor, workspace },
  )
  let long = false
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.slice(4)
    const rows = long ? tasks : tasks.slice(0, 1)
    let json: unknown
    switch (path) {
      case '/me':
        json = {
          actor,
          workspace,
          role: 'owner',
          settings: {},
          can: [
            'people.read',
            'members.read',
            'people.invite',
            'people.role',
            'agent.connect',
            'reports.read',
            'project.create',
            'task.create',
            'content.create',
            'activity.read',
            'instance',
          ],
        }
        break
      case '/me/unconfirmed':
        json = { waiting: [] }
        break
      case '/workspaces':
        json = { workspaces: [workspace] }
        break
      case '/projects':
        json = { projects: url.searchParams.has('archived') ? [] : [project] }
        break
      case '/projects/deleted':
        json = { projects: [] }
        break
      case '/people':
        json = { people: [{ actor_id: actor.id, name: actor.name, role: 'owner', agent: false }] }
        break
      case `/people/${actor.id}`:
        json = {
          projects: [project],
          open: tasks.slice(0, 1),
          weeks: [{ week: '2026-12-28', done: 2, said: 1 }],
          hours: [],
          days: companions ? [{ day: '2026-12-28', n: 1 }] : [],
        }
        break
      case '/conversations':
        json = { conversations: [channel, direct] }
        break
      case `/conversations/${channel.id}/members`:
      case `/conversations/${direct.id}/members`:
        json = {
          members: [
            { actor_id: actor.id, name: actor.name, role: 'owner', agent: false },
            { actor_id: direct.other_id, name: direct.others, role: 'member', agent: false },
          ],
          chosen: false,
        }
        break
      case `/conversations/${channel.id}/messages`:
      case `/conversations/${direct.id}/messages`:
        json = {
          messages:
            long && !url.searchParams.has('thread')
              ? tasks.map((task) => ({
                  id: task.id,
                  author_id: actor.id,
                  author_name: actor.name,
                  parent_id: null,
                  body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: task.title }] }] },
                  created_at: '2026-12-29T10:00:00Z',
                  origin: 'web',
                  edited_at: null,
                }))
              : [],
          next_cursor: null,
        }
        break
      case `/conversations/${channel.id}/read`:
      case `/conversations/${direct.id}/read`:
        json = {}
        break
      case '/inbox':
        json = { notifications: [], unread: { mentioned: '0', assigned: '0', subscribed: '0' } }
        break
      case '/scheduled-messages':
        json = { messages: [] }
        break
      case '/my/events':
        json = { events: [] }
        break
      case '/agents':
        json = { agents: [] }
        break
      case '/invites':
        json = { invites: [] }
        break
      case '/my/tasks':
        await new Promise((resolve) => setTimeout(resolve, 650))
        json = { tasks: rows }
        break
      case '/overview':
        await new Promise((resolve) => setTimeout(resolve, 650))
        json = {
          view: url.searchParams.get('view') ?? 'dashboard',
          tasks: rows,
          load: [],
          dashboard: {
            today: '2026-12-29',
            week_ends: '2027-01-03',
            numbers: {
              open: 60,
              overdue: 0,
              oldest_overdue_days: null,
              this_week: 0,
              this_week_unassigned: 0,
              unassigned: 0,
              unassigned_dated: 0,
              done: 2,
              done_before: 1,
            },
            people: [],
            unassigned: { open: 0, overdue: 0, this_week: 0, later: 0, undated: 0 },
            weeks: [{ from: '2026-12-23', to: '2026-12-29', done: 0, added: 0 }],
            started_on: null,
            projects: companions ? [{ id: project.id, name: project.name, key: project.key, total: 1, done: 0, late: 0 }] : [],
            days: [],
          },
        }
        break
      case `/projects/${project.id}`:
        json = { project }
        break
      case `/projects/${project.id}/lists`:
        json = { lists: [list] }
        break
      case `/projects/${project.id}/members`:
        json = { members: [] }
        break
      case `/projects/${project.id}/tasks`:
        await new Promise((resolve) => setTimeout(resolve, 650))
        json = { tasks: rows, lists: [{ id: list.id, total: rows.length, next_cursor: null }] }
        break
      case `/projects/${project.id}/home`:
        json = {
          from: '2026-12-29',
          to: '2027-01-12',
          faces: [],
          tasks: { lists: [], next: [] },
          messages: { room: null, messages: [] },
          calendar: { due: [], events: [] },
          files: [],
          posts: [],
        }
        break
      case `/projects/${project.id}/runs`:
        json = { runs: [] }
        break
      case `/projects/${project.id}/cycles`:
        json = { cycles: [] }
        break
      case `/projects/${project.id}/labels`:
        json = { labels: [] }
        break
      case `/projects/${project.id}/events`:
        json = { events: [] }
        break
      case `/projects/${project.id}/files`:
        json = { files: [], folders: [], next_cursor: null }
        break
      case `/projects/${project.id}/posts`:
        json = { posts: [] }
        break
      case '/doc-templates':
        json = { templates: [] }
        break
      case '/activity':
        json = { events: [], next_cursor: null }
        break
      case '/time':
        json = { time: [] }
        break
      case '/spend':
        json = { spend: [] }
        break
      case '/instance':
        json = {
          sign_up_open: true,
          owners: [{ actor_id: actor.id, name: actor.name, email: 'width@example.test', added_at: '2026-12-29T10:00:00Z' }],
          mail: false,
        }
        break
      default:
        // An optional integration may be unavailable. Never let a fixture
        // request fall through to the preview's real API proxy.
        await route.fulfill({ status: 404, json: { error: { message: 'Not configured in the layout fixture' } } })
        return
    }
    await route.fulfill({ json })
  })
  return {
    errors,
    overflow: () => {
      long = true
    },
  }
}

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
