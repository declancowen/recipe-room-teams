import type { Page } from '@playwright/test'

/* These mounted layout checks never sign in to, read, or write a real
   workspace. Delayed answers exercise the frame before data is available. */
export const actor = { id: '22222222-2222-4222-8222-222222222222', name: 'Width Tester', timezone: 'Africa/Johannesburg' }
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
export const channel = { id: '66666666-6666-4666-8666-666666666666', project_id: project.id, name: 'website-main', channel: true }
export const direct = {
  id: '77777777-7777-4777-8777-777777777777',
  project_id: null,
  name: null,
  channel: false,
  others: 'Chat Tester',
  other_id: '88888888-8888-4888-8888-888888888888',
}
export const tasks = Array.from({ length: 60 }, (_, i) => ({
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

export async function mockedWorkspace(page: Page, companions = false) {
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
