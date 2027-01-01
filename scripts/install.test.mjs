// Exercise the actual install/update scripts with isolated files and fake external
// processes. No daemon, database, production .env or network is touched.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, chmodSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const revision = 'a123456789012345678901234567890123456789'
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'recipe-room-install-'))
  for (const dir of ['scripts', 'server/src', 'bin']) mkdirSync(join(root, dir), { recursive: true })
  for (const name of ['setup.sh', 'try.sh', 'update.sh']) copyFileSync(new URL(name, import.meta.url), join(root, 'scripts', name))
  writeFileSync(join(root, 'server/src/version.ts'), "export const VERSION = '1.12.0'\n")
  const log = join(root, 'calls.jsonl')
  const executable = (name, body) => {
    const path = join(root, 'bin', name)
    writeFileSync(path, `#!${process.execPath}\n${body}`)
    chmodSync(path, 0o755)
  }
  executable('git', `const a=process.argv.slice(2); if(a[0]==='rev-parse') console.log('${revision}'); else if(a[0]==='status') console.log(process.env.DIRTY||''); else if(a[0]==='merge-base') process.exit(process.env.BAD_ANCESTRY?1:0); else process.exit(99);`)
  executable('curl', `const a=process.argv.slice(2); if(a.some(x=>x.endsWith('/health'))) process.exit(0); if(a.some(x=>x.endsWith('/auth/setup'))) {console.log('200');process.exit(0)} process.exit(7);`)
  executable('docker', `
const fs=require('node:fs');const a=process.argv.slice(2);
fs.appendFileSync(process.env.CALL_LOG,JSON.stringify({args:a,sha:process.env.GIT_SHA,files:process.env.COMPOSE_FILE,
  trialImage:process.env.RECIPE_ROOM_TRY_IMAGE,trialPull:process.env.RECIPE_ROOM_TRY_PULL})+'\\n');
const s=a.join(' ');
if(a[0]==='inspect') {
 if(s.includes('.State.Status')) console.log('running healthy');
 else if(s.includes('.Image')) console.log(a.at(-1)==='worker-id' && process.env.BAD_WORKER?'sha256:other':'sha256:built');
 else process.exit(99);
} else if(s==='compose version --short' || s==='compose version') console.log('2.30.0');
else if(s==='compose ls -a' || s==='volume ls -q' || a[0]==='info') {}
else if(a[0]==='volume' && a[1]==='ls') {}
else if(s==='image inspect recipe-room:${revision}') { if(process.env.NO_IMAGE)process.exit(1); }
else if(s.endsWith(' build app') || s==='compose build app worker') { if(process.env.FAIL_BUILD)process.exit(1); }
else if(s.includes(' exec -T app node -e ')) console.log('1.12.0 '+(process.env.BAD_COMMIT?'fffffff':'${revision.slice(0,7)}'));
else if(s==='compose ps -q app') console.log('app-id');
else if(s==='compose ps --status running -q worker') console.log('worker-id');
else if(a.includes('up') || a.includes('logs') || a.includes('stop')) {}
else { console.error('Unexpected mock Docker call: '+s);process.exit(99); }
`)
  const env = { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, CALL_LOG: log, RECIPE_ROOM_UPDATE_WAIT: '1' }
  for (const key of ['RECIPE_ROOM_VERSION','RECIPE_ROOM_IMAGE','RECIPE_ROOM_BUILD','COMPOSE_FILE','GIT_SHA','OWNER_EMAIL','PROXY']) delete env[key]
  return {
    root,
    run(script, args = [], extra = {}) { return spawnSync('bash', [`scripts/${script}.sh`, ...args], { cwd: root, env: { ...env, ...extra }, encoding: 'utf8' }) },
    calls() { try { return readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse) } catch { return [] } },
    installed(files = 'docker-compose.prod.yml:docker-compose.build.yml') { writeFileSync(join(root, '.env'), `COMPOSE_FILE=${files}\nGIT_SHA=${'b'.repeat(40)}\nRECIPE_ROOM_VERSION=1.12.0\nJWT_SECRET=keep-this-secret\n`) },
    read(name = '.env') { return readFileSync(join(root, name), 'utf8') },
    clean() { rmSync(root, { recursive: true, force: true }) },
  }
}
function withFixture(run) { const f=fixture();try { run(f) } finally { f.clean() } }

test('setup with the inherited release version builds this source and never downloads an app', () => withFixture(f => {
  const r = f.run('setup', ['app.example.com', 'owner@example.com'])
  assert.equal(r.status, 0, r.stderr)
  assert.match(f.read(), /COMPOSE_FILE=docker-compose.prod.yml:docker-compose.build.yml/)
  assert.match(f.read(), new RegExp(`GIT_SHA=${revision}`))
  assert.match(f.read(), /UPDATE_CHECK=off/)
  assert.match(r.stdout, /docker compose up -d --build/)
  assert.equal(f.calls().some(c => c.args.includes('pull')), false)
  const prior = f.read()
  assert.notEqual(f.run('setup', ['elsewhere.example.com']).status, 0)
  assert.equal(f.read(), prior, 'rerunning setup must not rotate existing database secrets')
}))

test('trial builds current fork for app and worker without reading production env or pulling a release', () => withFixture(f => {
  f.installed()
  const before = f.read()
  const r=f.run('try', ['--no-open'], { RECIPE_ROOM_IMAGE: 'ghcr.io/declancowen/recipe-room-teams:latest' })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(f.read(), before)
  assert.match(f.read('.env.try'), /RECIPE_ROOM_TRY_PULL=build/)
  assert.match(f.read('.env.try'), /RECIPE_ROOM_TRY_IMAGE=recipe-room:try-/)
  assert.equal(f.calls().some(c => c.args.includes('pull')), false)
  const builds=f.calls().filter(c => c.args.includes('build'))
  assert.deepEqual(builds.map(c => c.args.slice(-2)), [['build', 'app']])
  const up=f.calls().find(c => c.args.includes('up'))
  assert.equal(up.sha, revision)
  assert.equal(builds[0].trialPull, 'build')
  assert.equal(up.trialPull, 'never')
  assert.match(up.trialImage, /^recipe-room:try-[a-f0-9]{6}$/)
  assert.equal(up.trialImage, builds[0].trialImage)
  assert.ok(up.args.includes('--no-build'))
  const trial=f.read('.env.try')
  assert.equal(f.run('try', ['--no-open']).status, 0)
  assert.equal(f.read('.env.try'), trial)
}))

test('update dry run leaves secrets, source and containers untouched', () => withFixture(f => {
  f.installed('docker-compose.prod.yml')
  const before=f.read()
  const r=f.run('update', ['--dry-run'])
  assert.equal(r.status, 0, r.stderr)
  assert.equal(f.read(), before)
  assert.equal(f.calls().some(c => c.args.includes('build') || c.args.includes('up')), false)
}))

test('source update builds before replacing both processes and verifies their image identity', () => withFixture(f => {
  f.installed('docker-compose.prod.yml')
  const r=f.run('update', ['--yes'])
  assert.equal(r.status, 0, r.stderr)
  const calls=f.calls(), build=calls.findIndex(c=>c.args.includes('build')), up=calls.findIndex(c=>c.args.includes('up'))
  assert.ok(build>=0 && up>build)
  assert.deepEqual(calls[build].args, ['compose','build','app','worker'])
  assert.ok(calls[up].args.includes('--no-build') && calls[up].args.includes('never'))
  assert.equal(calls[up].sha, revision)
  assert.match(f.read(), /JWT_SECRET=keep-this-secret/)
  assert.match(f.read(), new RegExp(`GIT_SHA=${revision}`))
  assert.match(r.stdout, /app and worker run the same image/)
}))

test('build failure preserves running processes and env; no upstream fallback', () => withFixture(f => {
  f.installed();const before=f.read()
  const r=f.run('update', ['--yes'], { FAIL_BUILD: '1' })
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /Build failed/)
  assert.equal(f.read(), before)
  assert.equal(f.calls().some(c=>c.args.includes('up')||c.args.includes('pull')), false)
}))

test('update refuses mismatched worker image and prints backup recovery guidance', () => withFixture(f => {
  f.installed()
  const r=f.run('update', ['--yes'], { BAD_WORKER: '1' })
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /restore that backup/)
}))

test('source metadata cannot claim a dirty tree or select a different inherited version', () => withFixture(f => {
  f.installed()
  assert.match(f.run('update', ['--yes'], { DIRTY: ' M server/src/version.ts' }).stderr, /Commit or set aside source changes/)
  assert.notEqual(f.run('update', ['2.0.0','--yes']).status, 0)
  assert.equal(f.calls().some(c=>c.args.includes('build')||c.args.includes('up')), false)
}))

test('healthy old app commit is rejected even when its inherited version matches', () => withFixture(f => {
  f.installed()
  const r=f.run('update', ['--yes'], { BAD_COMMIT: '1' })
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /Update did not complete/)
}))

test('custom compose overrides and source downgrades require explicit manual review', () => withFixture(f => {
  f.installed('custom.yml:docker-compose.traefik.yml')
  assert.match(f.run('update', ['--yes']).stderr, /Custom COMPOSE_FILE/)
  f.installed()
  assert.match(f.run('update', ['--yes'], { BAD_ANCESTRY: '1' }).stderr, /does not descend/)
  assert.equal(f.calls().some(c=>c.args.includes('build')||c.args.includes('up')), false)
}))

test('the supported Traefik overlay is retained in source updates', () => withFixture(f => {
  f.installed('docker-compose.prod.yml:docker-compose.traefik.yml')
  assert.equal(f.run('update', ['--yes']).status, 0)
  assert.match(f.calls().find(c=>c.args.includes('up')).files, /docker-compose[.]traefik[.]yml$/)
  assert.match(f.read(), /COMPOSE_FILE=docker-compose.prod.yml:docker-compose.build.yml:docker-compose.traefik.yml/)
}))

test('an update reads legacy metadata and timeout, then writes canonical metadata without rotating secrets', () => withFixture(f => {
  f.installed()
  writeFileSync(join(f.root, '.env'), f.read().replace('RECIPE_ROOM_VERSION=', 'TUFF_VERSION='))
  const r = f.run('update', ['--yes'], { RECIPE_ROOM_UPDATE_WAIT: '', TUFF_UPDATE_WAIT: '1' })
  assert.equal(r.status, 0, r.stderr)
  assert.match(f.read(), /RECIPE_ROOM_VERSION=1.12.0/)
  assert.doesNotMatch(f.read(), /^TUFF_VERSION=/m)
  assert.match(f.read(), /JWT_SECRET=keep-this-secret/)
}))

test('a try install retains its saved legacy Docker project name', () => withFixture(f => {
  assert.equal(f.run('try', ['--no-open']).status, 0)
  const legacy = f.read('.env.try').replace(/COMPOSE_PROJECT_NAME=recipe-room-try-([a-f0-9]{6})/, 'COMPOSE_PROJECT_NAME=tuff-try-$1')
  writeFileSync(join(f.root, '.env.try'), legacy)
  const r = f.run('try', ['--no-open'])
  assert.equal(r.status, 0, r.stderr)
  assert.match(f.read('.env.try'), /^COMPOSE_PROJECT_NAME=tuff-try-/m)
  assert.match(f.read('.env.try'), /^RECIPE_ROOM_TRY_IMAGE=recipe-room:try-/m)
}))
