import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appURL,
  browserSignIn,
  chromeColors,
  externalURL,
  sameOrigin,
  visibleBounds,
  sameScreen,
  fileLink,
  publicPage,
} from '../src/policy.js'

test('protected file frames and downloads keep the exact server origin and file route', () => {
  const origin = 'https://app.example.invalid'
  assert.equal(fileLink(origin + '/api/blob/local.pdf?proof=local', origin), true)
  for (const value of [
    'https://other.invalid/api/blob/local.pdf',
    origin + '/api/foreign-page',
    origin + '/auth/start',
    origin + '/api/blobs/local.pdf',
    origin + '/api/blob/../foreign-page',
  ])
    assert.equal(fileLink(value, origin), false)
})

test('pages shared outside the workspace open in the browser, workspaces stay in the app', () => {
  const origin = 'https://app.example.invalid'
  for (const path of ['/d/abc', '/s/abcdefghijklmnopqrstuvwx', '/f/acme', '/f/acme/confirm/token'])
    assert.equal(publicPage(origin + path, origin), true, path)
  for (const path of ['/', '/studio/tasks', '/design/files', '/signin', '/d', '/s/'])
    assert.equal(publicPage(origin + path, origin), false, path)
  assert.equal(publicPage('https://other.invalid/d/abc', origin), false)
})

test('development defaults and packaged HTTPS config (never the environment)', () => {
  assert.equal(appURL({ packaged: false }), 'http://localhost:5180/')
  assert.equal(appURL({ packaged: false, development: 'http://localhost:5300/app' }), 'http://localhost:5300/app')
  assert.equal(
    appURL({ packaged: true, configured: 'https://example.invalid/app', development: 'http://localhost:5300' }),
    'https://example.invalid/app',
  )
  for (const configured of ['', undefined, 'bad', 'http://example.invalid', 'file:///tmp/app', 'https://user:pass@example.invalid']) {
    assert.throws(() => appURL({ packaged: true, configured, development: 'https://ignored.invalid' }))
  }
})

test('origin and external-link boundaries include scheme, port and credentials', () => {
  const origin = 'https://example.invalid'
  assert.ok(sameOrigin(`${origin}/tasks?q=1`, origin))
  for (const value of [
    'https://example.invalid.evil.test/',
    'http://example.invalid',
    'https://example.invalid:444',
    'about:blank',
    'file:///tmp/a',
    'javascript:alert(1)',
    'data:text/html,a',
    'https://a:b@example.invalid',
  ]) {
    assert.equal(sameOrigin(value, origin), false, value)
  }
  for (const value of ['https://elsewhere.invalid/', 'http://localhost:5180', 'mailto:test@example.invalid']) assert.ok(externalURL(value))
  for (const value of [
    'file:///tmp/a',
    'javascript:alert(1)',
    'data:text/html,a',
    'recipe-room://app',
    'bad',
    'https://a:b@example.invalid',
  ])
    assert.equal(externalURL(value), false, value)
  assert.ok(browserSignIn(`${origin}/auth/oauth/oidc/start?invite=a`, origin))
  assert.equal(browserSignIn(`${origin}/auth/oauth/oidc/callback`, origin), false)
  assert.equal(browserSignIn('https://elsewhere.invalid/auth/oauth/oidc/start', origin), false)
})

test('chrome accepts only complete RGB hex colors; removed displays are clamped', () => {
  assert.deepEqual(chromeColors({ color: '#aAbB00', ink: '#123456' }), { color: '#aAbB00', ink: '#123456', themeSource: 'system' })
  for (const themeSource of ['system', 'light', 'dark'])
    assert.equal(chromeColors({ color: '#ffffff', ink: '#222222', themeSource }).themeSource, themeSource)
  for (const themeSource of ['auto', 'Dark', '', null, {}, true])
    assert.equal(chromeColors({ color: '#ffffff', ink: '#222222', themeSource }), null)
  for (const color of ['red', '#fff', '#123456ff', '#12345g', null]) assert.equal(chromeColors({ color, ink: '#123456' }), null)
  assert.equal(chromeColors(null), null)
  const screen = { x: 0, y: 25, width: 1440, height: 875 }
  assert.deepEqual(visibleBounds({ x: 3000, y: -200, width: 2000, height: 1500 }, [screen]), screen)
  const second = { x: -1920, y: 0, width: 1920, height: 1080 }
  const kept = { x: -1700, y: 100, width: 1100, height: 700 }
  assert.deepEqual(visibleBounds(kept, [screen, second]), kept)
})

test('a highlighted message or filtered view is the same foreground screen', () => {
  const origin = 'https://example.invalid'
  assert.equal(sameScreen(origin + '/studio/chat/room?message=42', origin + '/studio/chat/room#reply', origin), true)
  assert.equal(sameScreen(origin + '/studio/chat/room/', origin + '/studio/chat/room', origin), true)
  assert.equal(sameScreen(origin + '/studio/chat/other', origin + '/studio/chat/room', origin), false)
  assert.equal(sameScreen('https://foreign.invalid/studio', origin + '/studio', origin), false)
})
