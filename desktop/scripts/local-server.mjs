// Disposable server for desktop acceptance and side-by-side screen review.
// Never reads .env. Fixed loopback ports reserved for this desktop task.
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, openSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const fullContract = process.argv.includes('--auth-contract-full')
const dir = mkdtempSync('/tmp/rr-desktop-server-')
const pg = process.env.POSTGRES_BIN || '/opt/homebrew/opt/postgresql@16/bin'
const data = join(dir, 'postgres')
mkdirSync(data)
const log = openSync(join(dir, 'server.log'), 'a', 0o600)
const env = {
  ...process.env,
  DATABASE_URL: 'postgres://tracker@127.0.0.1:5471/recipe_room_desktop',
  DATABASE_URL_APP: 'postgres://tracker_app:local-app@127.0.0.1:5471/recipe_room_desktop',
  DATABASE_URL_WORKER: 'postgres://tracker_worker:local-worker@127.0.0.1:5471/recipe_room_desktop',
  JWT_SECRET: randomBytes(32).toString('hex'),
  PORT: '8811',
  APP_URL: 'http://127.0.0.1:8811',
  STORAGE_DIR: join(dir, 'storage'),
  NODE_ENV: 'development',
}
// Parent environments may hold production credentials. Only the explicitly
// constructed local settings and the executable search path enter the server.
const clean = {
  LC_ALL: 'C',
  LANG: 'C',
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  ...Object.fromEntries(
    Object.entries(env).filter(([key]) =>
      ['DATABASE_URL', 'DATABASE_URL_APP', 'DATABASE_URL_WORKER', 'JWT_SECRET', 'PORT', 'APP_URL', 'STORAGE_DIR', 'NODE_ENV'].includes(key),
    ),
  ),
}
let server,
  started = false,
  stopping = false
const serverRoot = join(root, 'server')
// Exercise the actual checkout. Never repair a mismatched protocol for a test.
function localSignInContract() {
  const native = readFileSync(join(root, 'desktop/src/signin.js'), 'utf8')
  const access = readFileSync(join(serverRoot, 'src/http/access.ts'), 'utf8')
  const label = /\.update\(`([^`]+):\$\{challenge\}`\)/
  const wanted = label.exec(native)?.[1]
  const current = label.exec(access)?.[1]
  if (!wanted || !current || wanted !== current)
    throw Error('Desktop and local server sign-in labels must match in the actual source before QA.')
}

function run(cmd, args, cwd = root, extra = {}) {
  const r = spawnSync(cmd, args, { cwd, env: { ...clean, ...extra }, stdio: ['ignore', log, log] })
  if (r.status !== 0) {
    for (const line of readFileSync(join(dir, 'server.log'), 'utf8')
      .split('\n')
      .filter((line) => /^not ok|^# tests |^# pass |^# fail |github-sign-in.test.ts:[0-9]+:[0-9]+/.test(line)))
      console.error(line)
    throw Error(`${cmd} failed; inspect ${join(dir, 'server.log')} privately.`)
  }
}
async function stop(code = 0) {
  if (stopping) return
  stopping = true
  if (server && !server.killed) {
    server.kill('SIGTERM')
    await new Promise((done) => {
      server.once('exit', done)
      setTimeout(done, 5000).unref()
    })
  }
  if (started) spawnSync(join(pg, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: ['ignore', log, log] })
  closeSync(log)
  rmSync(dir, { recursive: true, force: true })
  process.exit(code)
}
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => void stop())
try {
  localSignInContract()
  run(join(pg, 'initdb'), ['-D', data, '-U', 'tracker', '--auth=trust', '--no-locale', '--encoding=UTF8'])
  run(join(pg, 'pg_ctl'), ['-D', data, '-l', join(dir, 'postgres.log'), '-o', `-p 5471 -h 127.0.0.1 -k ${dir}`, '-w', 'start'])
  started = true
  run(join(pg, 'createdb'), ['-h', '127.0.0.1', '-p', '5471', '-U', 'tracker', 'recipe_room_desktop'])
  run(process.execPath, ['--import', 'tsx', 'src/db/run.ts'], serverRoot)
  // The provider contract suite models the service's open sign-up policy.
  // Change only this disposable database, then restore community policy.
  if (process.argv.includes('--auth-contract') || fullContract) {
    run(join(pg, 'psql'), [
      '-h',
      '127.0.0.1',
      '-p',
      '5471',
      '-U',
      'tracker',
      '-d',
      'recipe_room_desktop',
      '-c',
      'update instance_setting set community = false',
    ])
    run(
      process.execPath,
      ['--import', 'tsx', '--test', ...(fullContract ? [] : ['--test-name-pattern=desktop|native|Mac|device']), 'test/github-sign-in.test.ts'],
      serverRoot,
      { APP_URL: '' },
    )
    console.log(`${fullContract ? 'Full' : 'Focused'} local provider handoff contract checks passed (private output removed at shutdown).`)
    run(join(pg, 'psql'), [
      '-h',
      '127.0.0.1',
      '-p',
      '5471',
      '-U',
      'tracker',
      '-d',
      'recipe_room_desktop',
      '-c',
      'update instance_setting set community = true',
    ])
  }
  run(process.execPath, ['--import', 'tsx', 'scripts/dev.ts'], serverRoot)
  server = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
    cwd: serverRoot,
    env: clean,
    stdio: ['ignore', log, log],
  })
  writeFileSync(join(dir, 'server.pid'), String(server.pid), { mode: 0o600 })
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:8811/health')
      if (r.ok) {
        console.log(
          `Local desktop QA server ready on http://127.0.0.1:8811 (Postgres 5471). Controller PID ${process.pid}; server PID ${server.pid}. Stop the controller with SIGTERM to remove its database and private logs.`,
        )
        break
      }
    } catch {}
    if (i === 59) throw Error('Local server did not become ready.')
    await new Promise((r) => setTimeout(r, 500))
  }
  server.once('exit', () => void stop())
} catch (error) {
  console.error(error.message)
  try {
    const fatal = readFileSync(join(dir, 'postgres.log'), 'utf8')
      .split('\n')
      .filter((line) => /FATAL|could not bind/.test(line))
    for (const line of fatal) console.error(line)
  } catch {}
  await stop(1)
}
