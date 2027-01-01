// Runs the exact packaged main/preload/UI, without launching production or
// changing the package. Start local-server.mjs first; no global app data used.
import assert from 'node:assert/strict'
import { _electron } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { signInLocal } from './qa-sign-in.mjs'
if (!process.argv[2]) throw Error('Pass the unsigned Recipe Room.app path.')
const archive = join(resolve(process.argv[2]), 'Contents/Resources/app.asar')
const origin = 'http://127.0.0.1:8811'
assert.equal((await fetch(origin + '/health')).ok, true, 'Start the disposable local-server.mjs first.')
const temporary = await mkdtemp(join(tmpdir(), 'recipe-room-packaged-'))
const chromeProof = process.argv.includes('--chrome')
let electron
try {
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  if (chromeProof) {
    await mkdir(join(temporary, 'profile'))
    await writeFile(join(temporary, 'profile/window.json'), JSON.stringify({ chrome: { color: '#fafafa', ink: '#222222' } }))
  }
  await writeFile(join(temporary, 'package.json'), JSON.stringify({ ...metadata, main: 'entry.mjs' }))
  await writeFile(
    join(temporary, 'entry.mjs'),
    `import {app,nativeTheme} from 'electron';import {readFileSync} from 'node:fs';globalThis.qaSystemDark=nativeTheme.shouldUseDarkColors;app.on('browser-window-created',(_event,win)=>{if(!globalThis.qaSubject){globalThis.qaSubject=win;globalThis.qaInitialTheme=nativeTheme.themeSource}});app.setAsDefaultProtocolClient=()=>true;const archive=${JSON.stringify(archive)};globalThis.qaPackage={build:JSON.parse(readFileSync(archive+'/ui/BUILD-INFO.json','utf8')),metadata:JSON.parse(readFileSync(archive+'/package.json','utf8'))};await import(${JSON.stringify(pathToFileURL(join(archive, 'src/main.js')).href)});`,
  )
  const env = { ...process.env, RECIPE_ROOM_URL: origin, RECIPE_ROOM_BUNDLED: '1', RECIPE_ROOM_USER_DATA: join(temporary, 'profile') }
  delete env.ELECTRON_RUN_AS_NODE
  electron = await _electron.launch({ executablePath: createRequire(import.meta.url)('electron'), args: [temporary], env })
  const page = await electron.firstWindow()
  await page.waitForFunction(() => window.recipeRoomDesktop?.bundled)
  if (chromeProof)
    assert.equal(
      await electron.evaluate(() => globalThis.qaInitialTheme),
      'system',
      'legacy saved chrome defaults to System before window creation',
    )
  if (chromeProof) {
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
    for (let i = 0; i < 50; i++) {
      if (await electron.evaluate(({ nativeTheme }) => nativeTheme.themeSource === 'dark')) break
      if (i === 49) throw Error('Sign-in did not use dark native chrome.')
      await page.waitForTimeout(50)
    }
  }
  assert.equal(await page.evaluate(() => window.recipeRoomDesktop.version), metadata.version)
  assert.equal(await electron.evaluate(({ app }) => app.getVersion()), metadata.version)
  assert.equal(new URL(page.url()).origin, origin)
  const packed = await electron.evaluate(({ BrowserWindow }) => {
    const { build, metadata } = globalThis.qaPackage
    const { sandbox, contextIsolation, webSecurity, nodeIntegration } = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences()
    return { build, repository: metadata.repository.url, sandbox, contextIsolation, webSecurity, nodeIntegration }
  })
  assert.match(packed.build.commit, /^[a-f0-9]{40}$/)
  assert.equal(packed.build.dirty, false)
  assert.equal(packed.repository, metadata.repository.url)
  assert.deepEqual([packed.sandbox, packed.contextIsolation, packed.webSecurity, packed.nodeIntegration], [true, true, true, false])
  await signInLocal(page)
  await page.getByText('Packaging mock with the second lockup', { exact: true }).first().waitFor()
  await page.evaluate(() => {
    localStorage.setItem('tools-width-shut', '0')
    localStorage.setItem('open-tasks-in', 'side')
  })
  await page.reload()
  await page.locator('aside [data-project]').first().click()
  await page.getByTestId('tool-tasks').click()
  const minimum = await electron.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]
    const [width, height] = win.getMinimumSize()
    win.setSize(width, height)
    return { width, height }
  })
  await page.locator('[data-tools-column]').waitFor()
  assert.equal(await page.locator('[data-tools-column]').getAttribute('data-folded'), null)
  await page.waitForFunction(() => {
    const bar = document.querySelector('[data-tool-row]')
    if (!bar?.lastElementChild) return false
    const room = bar.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(bar).paddingRight)
    return bar.lastElementChild.getBoundingClientRect().right <= room + 1 && document.documentElement.scrollWidth <= innerWidth + 1
  })
  await page.getByTestId('view-menu').click()
  await page.getByTestId('view-panel').waitFor()
  await page.keyboard.press('Escape')
  await page.getByTestId('filter-menu').click()
  await page.getByTestId('filter-panel').waitFor()
  await page.keyboard.press('Escape')
  console.log(`PASS: Tasks toolbar fits the native minimum ${minimum.width}x${minimum.height} with tools open; View and Filter work`)
  await page.locator('[data-open-task]').first().click()
  await page.waitForFunction(() => document.querySelector('[data-testid="task-body"]')?.getAttribute('contenteditable') === 'true')
  const inMargin = () =>
    page.waitForFunction(() => {
      const frame = document.querySelector('[data-task-in]')?.getBoundingClientRect()
      const body = document.querySelector('[data-testid="task-body"]')?.getBoundingClientRect()
      const plus = document.querySelector('[data-testid="block-menu"]')?.getBoundingClientRect()
      return frame && body && plus && plus.left >= frame.left && plus.right <= body.left + 1
    })
  await page.getByTestId('task-body').click()
  await inMargin()
  await page.getByTestId('block-menu').click()
  await page.getByTestId('block-list').waitFor()
  await page.keyboard.press('Escape')
  await page.getByTestId('task-in-centre').click()
  await page.getByTestId('task-body').click()
  await inMargin()
  await page.getByTestId('block-menu').click()
  await page.getByTestId('block-list').waitFor()
  await page.keyboard.press('Escape')
  console.log('PASS: editor plus stays inside side/centre peeks, clear of words, and opens its block menu')
  if (chromeProof) {
    const shots = fileURLToPath(new URL('../.scratch/', import.meta.url))
    await mkdir(shots, { recursive: true })
    const directory = await mkdtemp(join(shots, 'chrome-'))
    const systemDark = await electron.evaluate(() => globalThis.qaSystemDark)
    const capture = async (label, active) => {
      const id = await electron.evaluate(({ BrowserWindow, app }, active) => {
        const win = globalThis.qaSubject
        if (!globalThis.qaControl) {
          const bounds = win.getBounds()
          globalThis.qaControl = new BrowserWindow({
            width: 180,
            height: 120,
            x: bounds.x + bounds.width - 180,
            y: bounds.y + bounds.height - 120,
            title: 'Appearance check',
            webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
          })
        }
        app.focus({ steal: true })
        if (active) win.focus()
        else globalThis.qaControl.focus()
        return win.getMediaSourceId().split(':')[1]
      }, active)
      await page.waitForTimeout(250)
      assert.equal(await electron.evaluate(() => globalThis.qaSubject.isFocused()), active)
      execFileSync('/usr/sbin/screencapture', ['-x', '-l', id, join(directory, `${label}-${active ? 'active' : 'inactive'}.png`)], {
        stdio: 'pipe',
      })
    }
    const workspace = new URL(page.url()).pathname.split('/')[1]
    await page.goto(`${origin}/${workspace}/settings/preferences`)
    for (const choice of [...(systemDark ? ['dark', 'light'] : ['light', 'dark']), 'system']) {
      await page.getByTestId(`theme-${choice}`).click()
      const expected = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
      await page.waitForFunction((theme) => document.documentElement.dataset.theme === theme, expected)
      for (let i = 0; i < 50; i++) {
        const source = await electron.evaluate(({ nativeTheme }) => nativeTheme.themeSource)
        const saved = JSON.parse(await readFile(join(temporary, 'profile/window.json'), 'utf8')).chrome
        const canvas = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim())
        if (source === choice && saved.themeSource === choice && saved.color === canvas) break
        if (i === 49) throw Error('Native theme, saved choice and page canvas did not settle together.')
        await page.waitForTimeout(50)
      }
      await capture(choice, true)
      await capture(choice, false)
    }
    for (const [name, path] of [
      ['sign-up', '/signup'],
      ['setup', '/setup?token=local-theme-proof'],
      ['join', '/invite/local-theme-proof'],
      ['connect', '/oauth/authorize'],
    ]) {
      await page.goto(origin + path)
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
      for (let i = 0; i < 50; i++) {
        if (await electron.evaluate(({ nativeTheme }) => nativeTheme.themeSource === 'dark')) break
        if (i === 49) throw Error('An access page did not use dark native chrome.')
        await page.waitForTimeout(50)
      }
      await capture(name, false)
    }
    await page.goto(`${origin}/${workspace}/settings/preferences`)
    await page.getByTestId('theme-light').click()
    for (let i = 0; i < 50; i++) {
      if (await electron.evaluate(({ nativeTheme }) => nativeTheme.themeSource === 'light')) break
      if (i === 49) throw Error('The explicit saved startup choice was not applied.')
      await page.waitForTimeout(50)
    }
    await electron.close()
    electron = await _electron.launch({ executablePath: createRequire(import.meta.url)('electron'), args: [temporary], env })
    await electron.firstWindow()
    assert.equal(await electron.evaluate(() => globalThis.qaInitialTheme), 'light', 'saved explicit choice applies before the page loads')
    console.log(
      `PASS: native active/inactive chrome screenshots, System round-trip, access-page dark chrome and saved startup choice (system dark=${systemDark}); ${directory}`,
    )
  }
  console.log(
    `PASS: exact packaged main/preload/UI, clean source ${packed.build.commit}, canonical repository, isolated local password sign-in and stored task; all security preferences retained`,
  )
} finally {
  await electron?.close()
  await rm(temporary, { recursive: true, force: true })
}
