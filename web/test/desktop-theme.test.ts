import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { applyTheme, readTheme, watchSystem, writeTheme } from '../src/data/theme.js'

const keys = ['window', 'document', 'localStorage', 'getComputedStyle', 'matchMedia'] as const
const before = keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const)
afterEach(() => {
  for (const [key, descriptor] of before)
    descriptor ? Object.defineProperty(globalThis, key, descriptor) : Reflect.deleteProperty(globalThis, key)
})
function fixture(systemDark: boolean) {
  const stored = new Map<string, string>()
  const root = { dataset: {} as Record<string, string> }
  const calls: { color: string; ink: string; themeSource: string }[] = []
  const listeners = new Set<() => void>()
  const pending: (() => void)[] = []
  let dark = systemDark
  const media = {
    get matches() {
      return dark
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  const globals = {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
    document: { documentElement: root, querySelector: () => ({ content: '' }) },
    getComputedStyle: () => ({
      getPropertyValue: (key: string) => (key === '--canvas' ? (root.dataset.theme === 'dark' ? '#181818' : '#fafafa') : '#eeeeee'),
    }),
    matchMedia: () => media,
    window: {
      recipeRoomDesktop: {
        setChrome(value: (typeof calls)[number]) {
          calls.push(value)
          const next = value.themeSource === 'system' ? systemDark : value.themeSource === 'dark'
          if (next !== dark) {
            dark = next
            pending.push(() => {
              for (const listen of listeners) listen()
            })
          }
        },
      },
    },
  }
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value })
  return {
    stored,
    root,
    calls,
    flush: () => {
      for (let i = 0; pending.length; i++) {
        assert.ok(i < 10, 'native/media feedback must settle')
        pending.shift()!()
      }
    },
  }
}
for (const systemDark of [true, false]) {
  test(`desktop keeps the choice and settles back to System after an explicit override (system dark=${systemDark})`, () => {
    const f = fixture(systemDark)
    const stop = watchSystem()
    writeTheme(systemDark ? 'light' : 'dark')
    f.flush()
    writeTheme('system')
    assert.equal(f.calls.at(-1)?.themeSource, 'system', 'send the choice even while media still reflects the old override')
    f.flush()
    assert.equal(readTheme(), 'system')
    assert.equal(f.root.dataset.theme, systemDark ? 'dark' : 'light')
    assert.equal(f.calls.at(-1)?.themeSource, 'system')
    assert.equal(f.calls.at(-1)?.color, systemDark ? '#181818' : '#fafafa')
    stop()
  })
}
test('a forced-dark access page updates native chrome without replacing the saved user choice', () => {
  const f = fixture(false)
  f.stored.set('theme', 'light')
  applyTheme('dark')
  assert.equal(f.root.dataset.theme, 'dark')
  assert.equal(f.calls.at(-1)?.themeSource, 'dark')
  assert.equal(readTheme(), 'light')
})
