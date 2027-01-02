// Two invocations (old/new) give the reviewer exactly two isolated windows.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
const mode = process.argv[2]
if (!['old', 'new', 'packaged'].includes(mode)) throw Error('Use: node desktop/scripts/compare.mjs old|new|packaged [app path]')
const root = fileURLToPath(new URL('../../', import.meta.url))
const temporary = mkdtempSync(join(tmpdir(), 'recipe-room-compare-' + mode + '-'))
mkdirSync(join(temporary, 'data'))
let source = join(root, 'desktop/src/main.js')
if (mode === 'packaged') {
  if (!process.argv[3]) throw Error('Pass the unsigned Recipe Room.app path.')
  const archive = join(resolve(process.argv[3]), 'Contents/Resources/app.asar')
  if (!existsSync(archive)) throw Error('Cannot find the packaged application resources.')
  // Electron resolves modules and UI assets inside asar. The installed app is
  // unchanged; this isolated development launcher makes loopback QA possible.
  source = join(archive, 'src/main.js')
}
if (mode === 'old') {
  const archive = spawnSync('git', ['archive', '9d5c9686', 'desktop'], { cwd: root, maxBuffer: 4 * 1024 * 1024 })
  if (archive.status !== 0) throw Error('The review base 9d5c9686 is unavailable.')
  const unpack = spawnSync('tar', ['-x', '-C', temporary], { input: archive.stdout })
  if (unpack.status !== 0) throw Error('Cannot unpack the old desktop app.')
  symlinkSync(join(root, 'desktop/node_modules'), join(temporary, 'desktop/node_modules'))
  const nativePath = join(temporary, 'desktop/src/preload.cjs')
  const preload = readFileSync(nativePath, 'utf8')
  const bridge = /exposeInMainWorld\('([^']+)'/.exec(preload)?.[1]
  const channel = /ipcRenderer\.invoke\('([^:]+):/.exec(preload)?.[1]
  const argument = /argument\('([^']+)-origin'/.exec(preload)?.[1]
  if (!bridge || !channel || !argument) throw Error('Cannot adapt the archived bridge vocabulary for comparison.')
  for (const name of ['main.js', 'preload.cjs']) {
    const path = join(temporary, 'desktop/src', name)
    let code = readFileSync(path, 'utf8')
      .replaceAll(bridge, 'recipeRoomDesktop')
      .replaceAll(channel + ':', 'recipe-room:')
      .replaceAll('--' + argument + '-', '--recipe-room-')
      .replaceAll("'" + argument + '-origin' + "'", "'recipe-room-origin'")
      .replaceAll("'" + argument + '-version' + "'", "'recipe-room-version'")
    code = code.replace(/development: process\.env\.[A-Z_]+/, 'development: process.env.RECIPE_ROOM_URL')
    writeFileSync(path, code)
  }
  source = join(temporary, 'desktop/src/main.js')
}
const metadata = JSON.parse(
  readFileSync(mode === 'old' ? join(temporary, 'desktop/package.json') : join(root, 'desktop/package.json'), 'utf8'),
)
writeFileSync(join(temporary, 'package.json'), JSON.stringify({ ...metadata, main: 'entry.mjs' }))
writeFileSync(
  join(temporary, 'entry.mjs'),
  `import {app} from 'electron';app.setPath('appData',${JSON.stringify(join(temporary, 'data'))});app.setAsDefaultProtocolClient=()=>true;await import(${JSON.stringify(pathToFileURL(source).href)});`,
)
const env = {
  ...process.env,
  RECIPE_ROOM_URL: 'http://127.0.0.1:8811',
  RECIPE_ROOM_BUNDLED: mode !== 'old' ? '1' : '0',
  RECIPE_ROOM_USER_DATA: join(temporary, 'new-profile'),
}
delete env.ELECTRON_RUN_AS_NODE
const child = spawn(createRequire(import.meta.url)('electron'), [temporary], { env, stdio: 'inherit' })
console.log(
  `${mode === 'old' ? 'Old web wrapper' : mode === 'packaged' ? 'Packaged resources' : 'New bundled app'}: local server 8811, isolated disposable profile. Electron PID ${child.pid}. Quit this app or stop this command when finished.`,
)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill('SIGTERM'))
child.once('exit', (code) => {
  rmSync(temporary, { recursive: true, force: true })
  process.exitCode = code || 0
})
