import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { installBundle, bundledDocument } from '../src/bundle.js'
import { recipeLink } from '../src/policy.js'
import { compatibility } from '../src/compatibility.js'
const origin = 'https://app.example.invalid'
test('only bundled routes are privileged documents; links never widen sign-in returns', () => {
  assert.ok(bundledDocument(origin + '/studio/tasks/42', origin))
  for (const path of ['/auth/login', '/api/file', '/ws/me', '/oauth/token', '/assets/code.js', '/private%2fsecret', '/x.png'])
    assert.equal(bundledDocument(origin + path, origin), false, path)
  assert.equal(recipeLink('recipe-room://open/studio/project/tasks/42', origin), '/studio/project/tasks/42')
  for (const link of [
    'recipe-room://open/auth/login',
    'recipe-room://open//evil.invalid',
    'recipe-room://u:p@open/studio',
    'recipe-room://open/studio?target=https://evil.invalid',
    'reciperoom-desktop://open/studio',
    'recipe-room://open/assets/foo.js',
  ])
    assert.equal(recipeLink(link, origin), null, link)
})
test('bundle cannot fall back to remote scripts, pages or a service worker', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'recipe-room-bundle-test-'))
  try {
    await mkdir(join(dir, 'assets'))
    await writeFile(join(dir, 'index.html'), '<script>theme()</script>')
    await writeFile(join(dir, 'assets/app.js'), 'local')
    const calls = []
    let handler
    let cleared = false
    await installBundle(
      {
        clearStorageData: async (options) => {
          assert.deepEqual(options.storages, ['serviceworkers', 'cachestorage'])
          cleared = true
        },
        fetch: async (req) => {
          calls.push(req.url)
          return new Response('<script>remote()</script>', { headers: { 'content-type': 'text/html' } })
        },
        protocol: {
          handle: async (scheme, next) => {
            assert.equal(cleared, true)
            assert.equal(scheme, 'https')
            handler = next
          },
        },
      },
      { directory: dir, origin },
    )
    const page = await handler(new Request(origin + '/studio/tasks/42'))
    assert.equal(await page.text(), '<script>theme()</script>')
    assert.match(page.headers.get('content-security-policy'), /script-src https:\/\/app.example.invalid\/assets\/ 'sha256-/)
    assert.equal((await handler(new Request(origin + '/assets/missing.js'))).status, 404)
    assert.equal((await handler(new Request(origin + '/sw.js'))).status, 404)
    const remote = await handler(new Request(origin + '/api/private'))
    assert.match(remote.headers.get('content-security-policy'), /^sandbox;/)
    assert.deepEqual(calls, [origin + '/api/private'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
test('health advertises compatible older headers; offline and malformed health never erase data', () => {
  assert.equal(compatibility({ api_version: 1 }, 1), 'compatible')
  assert.equal(compatibility({ api_version: 2 }, 1), 'compatible')
  assert.equal(compatibility({ api_version: 2, min_api_version: 2 }, 1), 'app-old')
  assert.equal(compatibility({ api_version: 1 }, 2), 'server-old')
  assert.equal(compatibility(null, 1), 'unknown')
})
