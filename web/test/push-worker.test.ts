import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Execute the shipping service worker, including its asynchronous event handler.
async function push(data: unknown, options: { broken?: boolean; missing?: boolean; language?: string; before?: object } = {}) {
  const listeners = new Map<string, (event: unknown) => void>()
  const shown: { title: unknown; options: Record<string, unknown> }[] = []
  const badges: number[] = []
  const self = {
    navigator: { language: options.language ?? 'en', setAppBadge: (n: number) => badges.push(n) },
    addEventListener: (name: string, handler: (event: unknown) => void) => listeners.set(name, handler),
    registration: {
      getNotifications: async () => (options.before ? [{ data: options.before }] : []),
      showNotification: async (title: unknown, opts: Record<string, unknown>) => {
        shown.push({ title, options: opts })
      },
    },
  }
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, URL, Promise })
  let pending: Promise<unknown> | undefined
  listeners.get('push')!({
    data: options.missing
      ? undefined
      : {
          json: () => {
            if (options.broken) throw new SyntaxError('invalid JSON')
            return data
          },
        },
    waitUntil: (promise: Promise<unknown>) => {
      pending = promise
    },
  })
  assert.ok(pending)
  await pending
  assert.equal(shown.length, 1)
  return { notice: shown[0]!, badges }
}

test('missing, malformed and invalid-title pushes use the Recipe Room fallback in the shipping worker', async () => {
  for (const options of [{ missing: true }, { broken: true }]) {
    const { notice } = await push(null, options)
    assert.equal(notice.title, 'Recipe Room')
    assert.equal(notice.options.body, 'Something for you')
  }
  for (const data of [null, [], 'unexpected', {}, { title: null }, { title: 7 }, { title: '' }, { title: '  ' }]) {
    assert.equal((await push(data)).notice.title, 'Recipe Room')
  }
  assert.equal((await push({}, { language: 'fr-FR' })).notice.options.body, 'Du nouveau pour vous')
})

test('valid payload copy, icon, badge, actions and stronger existing notices retain their behavior', async () => {
  const { notice, badges } = await push({
    title: 'Ada assigned you a task',
    body: 'Ship it',
    unread: 3,
    url: '/tasks/7',
    join: 'https://meet.example/room',
  })
  assert.equal(notice.title, 'Ada assigned you a task')
  assert.equal(notice.options.body, 'Ship it')
  assert.equal(notice.options.icon, '/icon-192.png')
  assert.deepEqual(badges, [3])
  assert.equal((notice.options.actions as { action: string }[])[0]?.action, 'join')
  const french = await push({ join: 'https://meet.example/room' }, { language: 'fr-FR' })
  assert.equal((french.notice.options.actions as { title: string }[])[0]?.title, 'Rejoindre')
  const kept = await push(
    { reason: 'mentioned', title: 'Mentioned', url: '/tasks/7' },
    { before: { reason: 'assigned', title: 'Assigned', body: 'Earlier', url: '/tasks/7' } },
  )
  assert.equal(kept.notice.title, 'Assigned')
  assert.equal(kept.notice.options.body, 'Earlier')
})
