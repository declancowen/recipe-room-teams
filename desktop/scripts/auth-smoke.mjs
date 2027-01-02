// Optional native runtime smoke. Requires the root Playwright dependency and
// ELECTRON_PATH (an existing Electron executable). No provider, mail or DB.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { cp, mkdtemp, mkdir, rm, writeFile, readFile, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron } from '@playwright/test'

if (!process.env.ELECTRON_PATH) throw Error('Set ELECTRON_PATH to the local Electron executable.')
const fixture = await mkdtemp(join(tmpdir(), 'recipe-room-auth-smoke-'))
await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), join(fixture, 'node_modules'))
await mkdir(join(fixture, 'src'))
await mkdir(join(fixture, 'profile'))
await mkdir(join(fixture, 'ui'))
await writeFile(
  join(fixture, 'ui/index.html'),
  '<!doctype html><title>Bundled native auth fixture</title><iframe src="/api/foreign-page"></iframe>',
)
await cp(fileURLToPath(new URL('../src/', import.meta.url)), join(fixture, 'src'), { recursive: true })
await writeFile(
  join(fixture, 'package.json'),
  JSON.stringify({
    ...JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')),
    main: 'entry.mjs',
    productName: `Recipe Room Auth QA ${Date.now()}`,
  }),
)
await writeFile(join(fixture, 'config.json'), JSON.stringify({ url: '' }))
// The real main module runs. Prevent the fixture from changing the user's
// registered OS protocol handler or opening a real provider/browser.
await writeFile(
  join(fixture, 'entry.mjs'),
  `
import {app,shell,dialog} from 'electron'
app.setPath('appData',${JSON.stringify(join(fixture, 'profile'))})
globalThis.qaOpened=[];globalThis.qaProtocol=[];globalThis.qaDialogs=[]
shell.openExternal=async value=>{globalThis.qaOpened.push(value)}
dialog.showMessageBox=async(...args)=>{globalThis.qaDialogs.push(args.at(-1).message);return {response:0}}
app.setAsDefaultProtocolClient=(...args)=>{globalThis.qaProtocol.push(args);return true}
await import('./src/main.js')
`,
)
const tickets = new Map()
let trades = 0
let origin = ''
const server = createServer(async (req, res) => {
  if (req.url === '/auth/oauth/exchange') {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = JSON.parse(raw)
    const wanted = tickets.get(body.handoff)
    trades++
    assert.equal(req.headers.origin, undefined)
    assert.equal(req.headers['sec-fetch-site'], undefined)
    const right = wanted && wanted === createHash('sha256').update(body.verifier).digest('base64url')
    res.writeHead(right ? 200 : 401, { 'content-type': 'application/json' })
    return res.end(
      JSON.stringify(
        right
          ? { access_token: `a${trades}`, refresh_token: `r${trades}`, actor_id: 'qa', workspace_id: null, nowhere: true }
          : { error: { code: 'unauthorized' } },
      ),
    )
  }
  res.writeHead(200, { 'content-type': 'text/html' })
  res.end('<!doctype html><title>Native auth fixture</title><iframe src="/frame"></iframe>')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
origin = `http://127.0.0.1:${server.address().port}`
let electron
try {
  const launchEnv = { ...process.env, RECIPE_ROOM_URL: origin, RECIPE_ROOM_BUNDLED: '1' }
  delete launchEnv.ELECTRON_RUN_AS_NODE
  electron = await _electron.launch({ executablePath: process.env.ELECTRON_PATH, args: [fixture], env: launchEnv })
  const page = await electron.firstWindow()
  await page.waitForFunction(() => Boolean(window.recipeRoomDesktop?.auth))
  assert.equal(await page.frames()[1].evaluate(() => typeof window.recipeRoomDesktop), 'undefined', 'subframes have no native bridge')
  const protocols = await electron.evaluate(() => globalThis.qaProtocol)
  assert.equal(protocols[0][0], 'reciperoom-desktop')
  // The unsigned fixture cannot download or install. It still exercises the
  // real main/preload update IPC and native menu-to-page message, in CI only.
  const update = await page.evaluate(async () => {
    window.qaUpdateShows = 0
    window.recipeRoomDesktop.updates.onShow(() => window.qaUpdateShows++)
    const status = await window.recipeRoomDesktop.updates.state()
    const checked = await window.recipeRoomDesktop.updates.check()
    const installed = await window.recipeRoomDesktop.updates.install()
    return { status, checked, installed }
  })
  assert.deepEqual(update, {
    status: { state: 'unsigned', version: null, percent: null, failedAt: null },
    checked: true,
    installed: false,
  })
  await electron.evaluate(({ Menu }) => {
    const check = Menu.getApplicationMenu().items
      .flatMap((item) => item.submenu?.items ?? [])
      .find((item) => item.label === 'Check for Updates…')
    if (!check) throw Error('Missing Check for Updates menu item')
    check.click()
  })
  await page.waitForFunction(() => window.qaUpdateShows === 1)
  assert.deepEqual(await electron.evaluate(() => globalThis.qaDialogs), [], 'the app page owns the custom update window')
  console.log('PASS: native update IPC and Check for Updates menu deliver to the app page without a system dialog')
  async function start(invite) {
    const begun = await page.evaluate((value) => window.recipeRoomDesktop.auth.start('google', { 'x-device': 'qa-native' }, value), invite)
    assert.equal(begun.ok, true)
    const opened = await electron.evaluate(() => globalThis.qaOpened.at(-1))
    const url = new URL(opened)
    assert.equal(url.origin, origin)
    assert.equal(url.searchParams.get('app_client'), 'desktop')
    assert.equal(url.searchParams.get('invite'), invite ?? null)
    return { ...begun, challenge: url.searchParams.get('app_challenge') }
  }
  const first = await start(`inv_${'A'.repeat(43)}`)
  const firstTicket = `hof_${'a'.repeat(43)}`
  tickets.set(firstTicket, first.challenge)
  const firstAnswer = page.evaluate((id) => window.recipeRoomDesktop.auth.wait(id), first.attempt)
  await electron.evaluate(
    ({ app }, ticket) => app.emit('open-url', { preventDefault() {} }, `reciperoom-desktop://signin?handoff=${ticket}`),
    firstTicket,
  )
  assert.equal((await firstAnswer).ok, true, 'macOS open-url path returns a native session')
  const beforeDuplicate = trades
  await electron.evaluate(
    ({ app }, ticket) => app.emit('open-url', { preventDefault() {} }, `reciperoom-desktop://signin?handoff=${ticket}`),
    firstTicket,
  )
  assert.equal(trades, beforeDuplicate)
  const second = await start()
  const secondTicket = `hof_${'b'.repeat(43)}`
  tickets.set(secondTicket, second.challenge)
  const secondAnswer = page.evaluate((id) => window.recipeRoomDesktop.auth.wait(id), second.attempt)
  await electron.evaluate(
    ({ app }, ticket) => app.emit('second-instance', {}, ['app', `reciperoom-desktop://signin?handoff=${ticket}`]),
    secondTicket,
  )
  const secondResult = await secondAnswer
  assert.equal(secondResult.ok, true, `Windows second-instance argv path returns a native session (${secondResult.reason ?? 'ok'})`)
  const closed = await start()
  const closedAnswer = page.evaluate((id) => window.recipeRoomDesktop.auth.wait(id), closed.attempt)
  await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  assert.equal((await closedAnswer).reason, 'cancelled', 'closing a retained macOS window still cancels sign-in')
  await electron.evaluate(({ app }) => app.emit('activate'))
  const cancelled = await start()
  const cancelledAnswer = page.evaluate((id) => window.recipeRoomDesktop.auth.wait(id), cancelled.attempt)
  await page.evaluate(() => window.recipeRoomDesktop.auth.cancel())
  assert.equal((await cancelledAnswer).reason, 'cancelled')
  const beforeCancel = trades
  await electron.evaluate(
    ({ app }, ticket) => app.emit('open-url', { preventDefault() {} }, `reciperoom-desktop://signin?handoff=${ticket}`),
    firstTicket,
  )
  assert.equal(trades, beforeCancel)
  const stale = await start()
  const staleAnswer = page.evaluate((id) => window.recipeRoomDesktop.auth.wait(id), stale.attempt)
  await electron.evaluate(
    ({ app }, ticket) => app.emit('open-url', { preventDefault() {} }, `reciperoom-desktop://signin?handoff=${ticket}`),
    firstTicket,
  )
  assert.equal((await staleAnswer).ok, false, 'an older attempt cannot install its session in a new attempt')
  console.log(
    JSON.stringify({
      nativeRuntime: true,
      protocolRegistrationIntercepted: protocols[0][0],
      openURL: true,
      secondInstance: true,
      cancelled: true,
      duplicateRejected: true,
      staleRejected: true,
      subframeIsolated: true,
      trades,
    }),
  )
} finally {
  await electron?.close()
  await new Promise((done) => server.close(done))
  await rm(fixture, { recursive: true, force: true })
}
