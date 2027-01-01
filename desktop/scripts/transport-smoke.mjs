// Real Chromium transport proof, with only loopback traffic and a fresh profile.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron } from '@playwright/test'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { WebSocketServer } = require('ws')
const temp = await mkdtemp(join(tmpdir(), 'recipe-room-transport-'))
const bundle = join(temp, 'ui')
await mkdir(bundle)
await mkdir(join(bundle, 'assets'))
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
let cookie = false
const server = createServer(async (req, res) => {
  let body = Buffer.alloc(0)
  for await (const b of req) body = Buffer.concat([body, b])
  if (req.url === '/api/picture') {
    res.setHeader('content-type', 'image/png')
    return res.end(pixel)
  }
  if (req.url === '/api/file') {
    cookie = req.headers.cookie?.includes('reader=local')
    res.setHeader('content-disposition', 'attachment; filename="local.txt"')
    return res.end('local bytes')
  }
  if (req.url === '/api/evil') {
    res.setHeader('content-type', 'text/html')
    return res.end('<script>parent.evil=true</script>')
  }
  res.setHeader('content-type', 'application/json')
  if (req.url === '/auth/login') {
    assert.equal(JSON.parse(body).password, 'local-password')
    res.setHeader('set-cookie', 'reader=local; HttpOnly; SameSite=Strict; Path=/')
    return res.end(JSON.stringify({ access_token: 'local-access', refresh_token: 'local-refresh' }))
  }
  if (req.url === '/auth/refresh') {
    assert.equal(JSON.parse(body).refresh_token, 'local-refresh')
    return res.end(JSON.stringify({ access_token: 'renewed' }))
  }
  if (req.url === '/api/upload') {
    assert.match(req.headers['content-type'], /multipart\/form-data/)
    assert.match(body.toString(), /file payload/)
    return res.end('{"uploaded":true}')
  }
  res.statusCode = 404
  res.end('{}')
})
const wss = new WebSocketServer({ server })
wss.on('connection', (ws, req) =>
  ws.on('message', (word) => {
    assert.equal(word.toString(), 'auth local-access')
    ws.send(req.url)
  }),
)
await new Promise((done, no) => {
  server.once('error', no)
  server.listen(8811, '127.0.0.1', done)
})
const origin = 'http://127.0.0.1:8811'
await writeFile(
  join(bundle, 'index.html'),
  '<html><title>Bundled interface</title><script type="module" src="/assets/app.js"></script><div id="app">Bundled</div></html>',
)
await writeFile(join(bundle, 'assets/app.js'), 'window.fromBundle=true')
await writeFile(join(temp, 'package.json'), JSON.stringify({ type: 'module', main: 'main.mjs' }))
await writeFile(
  join(temp, 'main.mjs'),
  `
import {app,BrowserWindow,session} from 'electron';
import {installBundle} from ${JSON.stringify(new URL('../src/bundle.js', import.meta.url).href)};
app.setPath('userData',${JSON.stringify(join(temp, 'profile'))});
app.whenReady().then(async()=>{ await installBundle(session.defaultSession,{directory:${JSON.stringify(bundle)},origin:${JSON.stringify(origin)}});
const win=new BrowserWindow({webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
await win.loadURL(${JSON.stringify(origin + '/studio/project/tasks/1')}); });`,
)
let electron
try {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  electron = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH || createRequire(import.meta.url)('electron'),
    args: [temp],
    env,
  })
  const page = await electron.firstWindow()
  await page.waitForFunction(() => window.fromBundle)
  const result = await page.evaluate(async () => {
    const login = await (
      await fetch('/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'local-password' }),
      })
    ).json()
    const refresh = await (
      await fetch('/auth/refresh', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refresh_token: login.refresh_token }),
      })
    ).json()
    const sockets = []
    for (const path of ['/ws/me', '/ws/projects/local', '/ws/conversations/local', '/ws/docs/local'])
      sockets.push(
        await new Promise((done, no) => {
          const ws = new WebSocket(location.origin.replace('http', 'ws') + path)
          ws.onopen = () => ws.send('auth ' + login.access_token)
          ws.onerror = no
          ws.onmessage = (e) => {
            ws.close()
            done(e.data)
          }
        }),
      )
    const form = new FormData()
    form.append('file', new File(['file payload'], 'proof.txt'))
    const upload = await (await fetch('/api/upload', { method: 'POST', body: form })).json()
    const file = await (await fetch('/api/file')).text()
    const picture = await new Promise((done) => {
      const i = new Image()
      i.onload = () => done(i.naturalWidth)
      i.onerror = () => done(0)
      i.src = '/api/picture'
    })
    const evil = await fetch('/api/evil')
    const csp = evil.headers.get('content-security-policy')
    localStorage.setItem('draft-proof', 'unsent words')
    return { refresh: refresh.access_token, sockets, upload, file, picture, csp, path: location.pathname }
  })
  assert.equal(result.refresh, 'renewed')
  assert.equal(result.sockets.length, 4)
  assert.equal(result.upload.uploaded, true)
  assert.equal(result.file, 'local bytes')
  assert.equal(result.picture, 1)
  assert.equal(cookie, true, 'HttpOnly file cookie survives intercepted responses')
  assert.match(result.csp, /sandbox/)
  for (const client of wss.clients) client.terminate()
  await new Promise((done) => server.close(done))
  await page.reload()
  await page.waitForFunction(() => window.fromBundle)
  assert.equal(await page.evaluate(() => localStorage.getItem('draft-proof')), 'unsent words')
  console.log(
    'PASS: local bundle deep route, password body, refresh, four real websockets, multipart upload, download, HttpOnly file cookie, picture, network HTML sandbox, offline shell and retained storage',
  )
} finally {
  await electron?.close()
  for (const client of wss.clients) client.terminate()
  wss.close()
  if (server.listening) await new Promise((done) => server.close(done))
  await rm(temp, { recursive: true, force: true })
}
