import assert from 'node:assert/strict'
import { test } from 'node:test'

/* Each case reads the store afresh: it listens once for a page's life. */
let copy = 0
async function page(updates: unknown) {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { recipeRoomDesktop: updates === null ? undefined : { updates } },
  })
  const at = `../src/data/updates.ts?copy=${++copy}`
  return (await import(at)) as typeof import('../src/data/updates.js')
}
function fake(first: unknown = { state: 'idle' }) {
  const asked: string[] = []
  let change = (_: unknown) => {}
  let show = () => {}
  return {
    asked,
    say: (status: unknown) => change(status),
    show: () => show(),
    bridge: {
      state: async () => first,
      check: async (...args: unknown[]) => asked.push(`check:${args.length}`),
      install: async (...args: unknown[]) => asked.push(`install:${args.length}`),
      onChange: (f: typeof change) => {
        change = f
        return () => {}
      },
      onShow: (f: typeof show) => {
        show = f
        return () => {}
      },
    },
  }
}

test('a browser, and an app whose bridge says nothing of updates or only some of it, has none', async () => {
  assert.equal((await page(null)).hasUpdates(), false)
  assert.equal((await page(undefined)).hasUpdates(), false)
  assert.equal((await page({ check: async () => {} })).hasUpdates(), false)
  const none = await page(null)
  none.checkUpdates()
  none.restartToUpdate()
  assert.equal(none.current().state, 'idle')
  assert.equal((await page(fake().bridge)).hasUpdates(), true)
})

test('only what it knows is taken, and only a change is told', async () => {
  const f = fake()
  const u = await page(f.bridge)
  let told = 0
  u.subscribe(() => told++)
  await Promise.resolve()
  told = 0
  for (const odd of [null, 'ready', {}, { state: 'exploded' }, { state: 7 }]) f.say(odd)
  assert.equal(told, 0)
  f.say({ state: 'downloading', version: '0.0.9', percent: 12, failedAt: null })
  f.say({ state: 'downloading', version: '0.0.9', percent: 12, failedAt: null })
  assert.equal(told, 1, 'the same again draws nothing again')
  f.say({ state: 'downloading', version: '<b>', percent: 400, failedAt: '/Users/x' })
  assert.deepEqual(u.current(), { state: 'downloading', version: null, percent: null, failedAt: null, stayed: false, open: false })
})

test('shutting the window keeps the update, a check of its own opens nothing, and a refused restart does', async () => {
  const f = fake()
  const u = await page(f.bridge)
  u.subscribe(() => {})
  f.say({ state: 'checking' })
  f.say({ state: 'failed', failedAt: 'check' })
  assert.equal(u.current().open, false, 'in the background it says nothing')
  f.show()
  f.say({ state: 'ready', version: '0.0.9' })
  assert.equal(u.current().open, true)
  u.closeUpdates()
  assert.deepEqual(u.current(), { state: 'ready', version: '0.0.9', percent: null, failedAt: null, stayed: false, open: false })
  assert.deepEqual(f.asked, [], 'nothing restarts by being shut')
  u.restartToUpdate()
  assert.deepEqual(f.asked, ['install:0'])
  f.say({ state: 'verifying', version: '0.0.9' })
  f.say({ state: 'failed', failedAt: 'install' })
  assert.equal(u.current().open, true)
})

test('an app that stayed open when asked to restart says so once, and the update is ready still', async () => {
  const f = fake()
  const u = await page(f.bridge)
  u.subscribe(() => {})
  f.say({ state: 'downloading', version: '0.0.9', percent: 99 })
  f.say({ state: 'ready', version: '0.0.9' })
  assert.deepEqual([u.current().stayed, u.current().open], [false, false], 'a download that ends asks for nothing')
  u.restartToUpdate()
  f.say({ state: 'verifying', version: '0.0.9' })
  f.say({ state: 'restarting', version: '0.0.9' })
  f.say({ state: 'ready', version: '0.0.9' })
  assert.deepEqual([u.current().state, u.current().stayed, u.current().open], ['ready', true, true])
  u.closeUpdates()
  assert.deepEqual([u.current().state, u.current().stayed, u.current().open], ['ready', false, false])
})
