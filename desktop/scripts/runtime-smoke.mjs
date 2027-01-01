// Run local-server.mjs first. All requests are fixed to this disposable server.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { _electron } from '@playwright/test'
import { createRequire } from 'node:module'
import { mkdtemp, writeFile, rm, cp, symlink } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { signInLocal } from './qa-sign-in.mjs'
const origin = 'http://127.0.0.1:8811'
let ownedServer, fixture, electron, closing
function cleanup() {
  return (closing ??= (async () => {
    try {
      await electron?.close()
    } finally {
      if (ownedServer && ownedServer.exitCode === null) {
        ownedServer.kill('SIGTERM')
        await new Promise((done) => ownedServer.once('exit', done))
      }
      if (fixture) await rm(fixture, { recursive: true, force: true })
    }
  })())
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void cleanup().finally(() => process.exit(1)))
try {
  if (process.argv.includes('--with-server')) {
    ownedServer = spawn(
      process.execPath,
      [fileURLToPath(new URL('./local-server.mjs', import.meta.url)), process.argv.includes('--auth-contract-full') ? '--auth-contract-full' : '--auth-contract'],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    await new Promise((done, no) => {
      const timer = setTimeout(() => {
        ownedServer.kill('SIGTERM')
        no(Error('Disposable server startup timed out.'))
      }, 60_000)
      ownedServer.once('error', (error) => {
        clearTimeout(timer)
        no(error)
      })
      ownedServer.once('exit', (code) => {
        clearTimeout(timer)
        no(Error('Disposable server exited before becoming ready: ' + code))
      })
      ownedServer.stderr.on('data', (chunk) => process.stderr.write(chunk))
      ownedServer.stdout.on('data', (chunk) => {
        process.stdout.write(chunk)
        if (String(chunk).includes('Local desktop QA server ready')) {
          clearTimeout(timer)
          done()
        }
      })
    })
  }
  fixture = await mkdtemp(join(tmpdir(), 'recipe-room-runtime-'))
  await cp(new URL('../src/', import.meta.url), join(fixture, 'src'), { recursive: true })
  await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), join(fixture, 'node_modules'))
  await symlink(fileURLToPath(new URL('../ui', import.meta.url)), join(fixture, 'ui'))
  await cp(new URL('../config.json', import.meta.url), join(fixture, 'config.json'))
  await writeFile(
    join(fixture, 'package.json'),
    JSON.stringify({
      ...JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')),
      main: 'entry.mjs',
      productName: 'Recipe Room Runtime QA',
    }),
  )
  // Substitute only the OS notification adapter in a disposable copy. Electron's
  // native constructor does not expose a stable writable constructor/prototype.
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  const adapted = main.replace(/\bNotification,\s*/, '')
  if (adapted === main) throw Error('Cannot isolate the native notification adapter in the runtime fixture.')
  await writeFile(join(fixture, 'src/main.js'), "import { Notification } from './qa-notification.js'\n" + adapted)
  await writeFile(
    join(fixture, 'src/qa-notification.js'),
    `import {EventEmitter} from 'node:events';export class Notification extends EventEmitter {static isSupported(){return true} constructor(options){super();this.options=options} show(){globalThis.qaNotices.push(this)} close(){this.emit('close')}}`,
  )
  await writeFile(
    join(fixture, 'entry.mjs'),
    `
import {app,shell,dialog,BrowserWindow,session,ipcMain} from 'electron';
app.setAsDefaultProtocolClient=()=>true;
shell.openExternal=async()=>{};
globalThis.qaNotices=[];globalThis.qaBadges=[];globalThis.qaDialogs=[];
ipcMain.on('recipe-room:notify',(event,value)=>{const win=BrowserWindow.fromWebContents(event.sender);const here=new URL(event.sender.getURL());const to=new URL(value.url,here.origin);globalThis.qaNotifyInput={focused:win.isFocused(),visible:win.isVisible(),samePath:here.pathname===to.pathname,sameSearch:here.search===to.search,sameHash:here.hash===to.hash};});
app.whenReady().then(()=>{
 app.dock.setBadge=value=>globalThis.qaBadges.push(value);
 const clear=session.defaultSession.clearStorageData.bind(session.defaultSession);
 session.defaultSession.clearStorageData=async options=>{app.emit('open-url',{preventDefault(){}},'recipe-room://open/studio');globalThis.qaEarlyWindows=BrowserWindow.getAllWindows().length;return clear(options)};
});
dialog.showMessageBox=async(...args)=>{globalThis.qaDialogs.push(args.at(-1).message);return {response:0}};
await import('./src/main.js');`,
  )
  assert.equal((await fetch(origin + '/health')).ok, true, 'Start local-server.mjs first, or use --with-server')
  const env = { ...process.env, RECIPE_ROOM_URL: origin, RECIPE_ROOM_BUNDLED: '1', RECIPE_ROOM_USER_DATA: join(fixture, 'profile') }
  delete env.ELECTRON_RUN_AS_NODE
  electron = await _electron.launch({ executablePath: createRequire(import.meta.url)('electron'), args: [fixture], env, timeout: 30_000 })
  const page = await electron.firstWindow()
  page.setDefaultTimeout(20_000)
  await page.addInitScript(() => {
    const Base = window.WebSocket
    window.qaPersonalTick = false
    window.WebSocket = class extends Base {
      constructor(url, ...args) {
        super(url, ...args)
        if (String(url).endsWith('/ws/me'))
          this.addEventListener('message', (event) => {
            if (event.data === 'tick') window.qaPersonalTick = true
          })
      }
    }
  })
  const failures = []
  page.on('pageerror', (e) => failures.push(e.message))
  await page.waitForFunction(() => window.recipeRoomDesktop?.bundled)
  assert.equal(new URL(page.url()).origin, origin)
  assert.equal(
    await electron.evaluate(() => globalThis.qaEarlyWindows),
    0,
    'a deep link cannot create a privileged window before the bundle handler is installed',
  )
  await signInLocal(page)
  console.log('PASS: bundled interface password sign-in against the real local server')
  const checks = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('session'))
    const headers = { authorization: 'Bearer ' + s.access_token, 'x-api-version': '1', 'x-device': localStorage.getItem('device') }
    const projects = await (await fetch('/api/projects', { headers })).json()
    const project = projects.projects[0]
    const rooms = await (await fetch('/api/conversations', { headers })).json()
    const room = rooms.conversations[0]
    const paths = ['/ws/me', '/ws/projects/' + project.id, '/ws/conversations/' + room.id]
    const sockets = await Promise.all(
      paths.map(
        (path) =>
          new Promise((done, no) => {
            const ws = new WebSocket(location.origin.replace('http', 'ws') + path)
            const timer = setTimeout(() => {
              ws.close()
              no(Error('no authenticated tick: ' + path))
            }, 30_000)
            ws.onopen = () => ws.send('auth ' + s.access_token)
            ws.onerror = () => no(Error('socket error'))
            ws.onclose = (e) => {
              if (e.code >= 4000) no(Error('socket rejected ' + e.code))
            }
            ws.onmessage = (e) => {
              if (e.data === 'tick') {
                clearTimeout(timer)
                ws.close()
                done(path)
              }
            }
          }),
      ),
    )
    const form = new FormData()
    form.append('file', new File(['desktop local bytes'], 'desktop-proof.txt', { type: 'text/plain' }))
    const upload = await fetch('/api/projects/' + project.id + '/uploads', { method: 'POST', headers, body: form })
    if (!upload.ok) throw Error('upload rejected ' + upload.status)
    const file = await upload.json()
    const link = await (await fetch('/api/files/' + file.id + '/url', { headers })).json()
    window.qaFileURL = link.url
    const download = await fetch(link.url)
    const bytes = await download.text()
    const png = Uint8Array.from(
      atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='),
      (x) => x.charCodeAt(0),
    )
    const pictures = new FormData()
    pictures.append('file', new File([png], 'desktop-picture.png', { type: 'image/png' }))
    const imageFile = await (await fetch('/api/projects/' + project.id + '/uploads', { method: 'POST', headers, body: pictures })).json()
    const imageLink = await (await fetch('/api/files/' + imageFile.id + '/url', { headers })).json()
    const picture = await new Promise((done) => {
      const img = new Image()
      img.onload = () => done(img.naturalWidth)
      img.onerror = () => done(0)
      img.src = imageLink.url
    })
    const ink = 'BT /F1 12 Tf 20 100 Td (Local desktop preview) Tj ET\n'
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      `<< /Length ${ink.length} >>\nstream\n${ink}endstream`,
    ]
    let pdf = '%PDF-1.4\n'
    const offsets = []
    for (const [index, object] of objects.entries()) {
      offsets.push(pdf.length)
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
    }
    const xref = pdf.length
    pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
    pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
    const documents = new FormData()
    documents.append('file', new File([pdf], 'desktop-preview.pdf', { type: 'application/pdf' }))
    const pdfFile = await (await fetch('/api/projects/' + project.id + '/uploads', { method: 'POST', headers, body: documents })).json()
    const pdfLink = await (await fetch('/api/files/' + pdfFile.id + '/url', { headers })).json()
    await window.recipeRoomDesktop.notifications(true)
    const registration = await fetch('/api/push', {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ desktop: true, said: 'Recipe Room local QA' }),
    })
    if (!registration.ok) throw Error('desktop registration failed ' + registration.status)
    const refresh = await fetch('/auth/refresh', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-device': localStorage.getItem('device'),
        'x-device-key': localStorage.getItem('device-key'),
      },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    })
    if (!refresh.ok) throw Error('refresh failed ' + refresh.status)
    const fresh = await refresh.json()
    localStorage.setItem('session', JSON.stringify(fresh))
    return { sockets: sockets.length, bytes, picture, pdf: pdfLink.url, project: project.slug, room: room.id, workspace: s.workspace_id }
  })
  assert.equal(checks.sockets, 3)
  assert.equal(checks.bytes, 'desktop local bytes')
  assert.equal(checks.picture, 1)
  console.log('PASS: real local refresh, all three authenticated websocket streams, upload, download, picture and desktop registration')
  await electron.evaluate(
    ({ session }, path) => {
      globalThis.qaDownload = 'waiting'
      session.defaultSession.once('will-download', (_event, item) => {
        item.setSavePath(path)
        item.once('done', (_event, state) => {
          globalThis.qaDownload = state
        })
      })
    },
    join(fixture, 'download.txt'),
  )
  await page.evaluate(() => {
    const a = document.createElement('a')
    a.href = window.qaFileURL
    a.target = '_blank'
    document.body.append(a)
    a.click()
    a.remove()
  })
  for (let i = 0; i < 100; i++) {
    if (await electron.evaluate(() => globalThis.qaDownload === 'completed')) break
    if (i === 99) throw Error('Native file download did not complete.')
    await page.waitForTimeout(100)
  }
  assert.equal(readFileSync(join(fixture, 'download.txt'), 'utf8'), 'desktop local bytes')
  console.log('PASS: native file download keeps the app session cookie and saves the original bytes')
  const pdfURL = new URL(checks.pdf, origin).href
  const preview = page.waitForEvent('framenavigated', { predicate: (frame) => frame.url() === pdfURL })
  await page.evaluate((url) => {
    const frame = document.createElement('iframe')
    frame.dataset.qaPdf = 'true'
    frame.src = url
    document.body.append(frame)
  }, pdfURL)
  await preview
  await page.locator('iframe[data-qa-pdf]').evaluate((frame) => frame.remove())
  console.log('PASS: protected PDF preview commits in an unprivileged child frame')
  await page.reload()
  await page.locator('[data-top-bar]').waitFor()
  await page.waitForFunction(() => window.qaPersonalTick, undefined, { timeout: 35_000 })
  const deliveredBefore = await electron.evaluate(() => globalThis.qaNotices.length)
  const trial = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('session'))
    return (
      await fetch('/api/push/test', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + s.access_token, 'content-type': 'application/json' },
        body: '{}',
      })
    ).json()
  })
  assert.ok(trial.devices.some((device) => device.kind === 'desktop' && device.status === 200))
  const expected = deliveredBefore + trial.devices.filter((device) => device.kind === 'desktop' && device.status === 200).length
  for (let i = 0; i < 100; i++) {
    if (await electron.evaluate((_electron, count) => globalThis.qaNotices.length >= count, expected)) break
    if (i === 99) throw Error('The server desktop push did not reach the native notification bridge.')
    await page.waitForTimeout(100)
  }
  console.log('PASS: the real server desktop push test reaches the existing /ws/me stream and native notification bridge')
  await electron.evaluate(({ app }) => app.emit('open-url', { preventDefault() {} }, 'recipe-room://open/studio/chat'))
  await page.waitForURL('**/studio/chat')
  await page.evaluate(() => window.recipeRoomDesktop.badge(7))
  assert.equal(await electron.evaluate(() => globalThis.qaBadges.at(-1)), '7')
  // Native delivery is intercepted, leaving the user's notification settings alone.
  // Control this OS input: another agent may be using the shared desktop.
  await electron.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]
    globalThis.qaRealFocus = win.isFocused.bind(win)
    win.isFocused = () => true
  })
  const before = await electron.evaluate(() => globalThis.qaNotices.length)
  await page.evaluate(() =>
    window.recipeRoomDesktop.notify({ title: 'Recipe Room', body: 'Same screen', url: location.pathname, tag: 'same' }),
  )
  await page.waitForTimeout(100)
  assert.equal(await electron.evaluate(() => globalThis.qaNotices.length), before)
  await electron.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].isFocused = globalThis.qaRealFocus
  })
  await page.evaluate(() => window.recipeRoomDesktop.notify({ title: 'Recipe Room', body: 'Another screen', url: '/studio', tag: 'other' }))
  await page.waitForTimeout(100)
  assert.equal(await electron.evaluate(() => globalThis.qaNotices.length), before + 1)
  await electron.evaluate(() => globalThis.qaNotices.at(-1).emit('click'))
  await page.waitForURL('**/studio')
  await electron.evaluate(({ app, BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].close()
    app.emit('activate')
  })
  assert.equal(await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), true)
  console.log(
    'PASS: app deep link, Dock count, foreground notification suppression, notification click route, and Dock activation after closing the window',
  )
  // Exercise text protection without depending on a particular editor screen.
  await page.evaluate(() => {
    const t = document.createElement('textarea')
    t.setAttribute('aria-label', 'Recovery smoke')
    document.body.append(t)
    t.value = 'words not sent yet'
    t.dispatchEvent(new Event('input', { bubbles: true }))
    t.remove()
  })
  assert.match(await page.evaluate(() => localStorage.getItem('recipe-room:desktop-recovery')), /words not sent yet/)
  const reloaded = page.waitForEvent('load')
  await electron.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu().items.find((item) => item.label === 'View')
    view.submenu.items.find((item) => item.label === 'Reload').click()
  })
  await reloaded
  await page.locator('[data-top-bar]').waitFor()
  assert.match(await page.evaluate(() => localStorage.getItem('recipe-room:desktop-recovery')), /words not sent yet/)
  assert.equal(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length)), 0)
  assert.equal(failures.length, 0, failures.join('\n'))
  if (process.env.DESKTOP_OFFLINE_PROOF === '1') {
    // The caller explicitly stops its own disposable server, then signals us.
    await page.getByText('Packaging mock with the second lockup', { exact: true }).first().waitFor()
    console.log('READY_FOR_OFFLINE')
    if (ownedServer) {
      ownedServer.kill('SIGTERM')
      await new Promise((done) => ownedServer.once('exit', done))
    }
    for (let attempt = 0; attempt < 120; attempt++) {
      let online = false
      try {
        online = (await fetch(origin + '/health', { signal: AbortSignal.timeout(500) })).ok
      } catch {}
      if (!online) break
      if (attempt === 119) throw Error('Stop the disposable server controller for the offline proof.')
      await new Promise((done) => setTimeout(done, 500))
    }
    await page.reload()
    await page.locator('[data-top-bar]').waitFor()
    await page
      .getByText(/You’re offline|You're offline/)
      .first()
      .waitFor()
    assert.match(await page.locator('body').innerText(), /Packaging mock with the second lockup/)
    console.log('PASS: app reopens from bundled files with the real stored account shelf while the server is stopped')
  }
  console.log('PASS: native menu reload saves text through the restart handshake; service worker absent; no renderer exceptions')
} finally {
  await cleanup()
}
