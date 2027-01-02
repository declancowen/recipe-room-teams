import assert from 'node:assert/strict'
import test from 'node:test'
import { releaseRepository } from '../src/updates.js'
import { createRequire } from 'node:module'
import { readFileSync, mkdtempSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const yaml = createRequire(require.resolve('electron-updater'))('js-yaml')
const { releaseTeamId: expectedTeam, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
test('release workflow separates desktop tags, pins actions and refuses missing signing secrets', () => {
  const workflow = yaml.load(readFileSync(new URL('../../.github/workflows/desktop-release.yml', import.meta.url), 'utf8'))
  assert.deepEqual(workflow.on.push.tags, ['desktop-v*'])
  assert.equal(workflow.jobs.package.environment, 'desktop-release')
  assert.equal(workflow.jobs.package.permissions.contents, 'read')
  assert.equal(workflow.jobs.publish.permissions.contents, 'write')
  assert.equal(workflow.jobs.package.if, `github.repository == '${releaseRepository}'`)
  assert.equal(releaseRepository, 'declancowen/recipe-room-teams')
  for (const job of Object.values(workflow.jobs)) for (const step of job.steps) if (step.uses) assert.match(step.uses, /@[a-f0-9]{40}$/)
  const guard = workflow.jobs.package.steps.find((s) => s.name === 'Require signing and notarization secrets')
  const secrets = ['CSC_LINK', 'CSC_KEY_PASSWORD', 'APPLE_API_KEY_P8', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER']
  assert.deepEqual(Object.keys(guard.env).sort(), [...secrets].sort())
  assert.equal(workflow.jobs.package.env.EXPECTED_TEAM_ID, expectedTeam)
  const result = spawnSync('/bin/bash', ['-c', guard.run], { env: { PATH: process.env.PATH }, encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /Missing CSC_LINK/)
  for (const missing of secrets) {
    const env = Object.fromEntries(secrets.filter((name) => name !== missing).map((name) => [name, 'fixture']))
    const refused = spawnSync('/bin/bash', ['-c', guard.run], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' })
    assert.notEqual(refused.status, 0)
    assert.match(refused.stdout, new RegExp(`Missing ${missing}`))
  }
  const build = workflow.jobs.package.steps.find((s) => s.name === 'Build, sign, notarize and verify both architectures')
  assert.match(build.run, /mode: 0o600/)
  assert.match(build.run, /trap 'rm -rf "\$desktop_key_dir"' EXIT/)
  assert.match(build.run, /export APPLE_API_KEY=/)
  assert.match(build.run, /verify-mac.sh dist arm64 x64/)
  assert.match(build.run, /npm run dist:mac -- --arm64 --x64/)
  const publish = workflow.jobs.publish.steps.find((step) => step.name === 'Verify, upload to draft, then publish').run
  assert.match(publish, /gh release create[^\n]+--draft --latest=false/)
  assert.match(publish, /gh release edit[^\n]+--draft=false --latest=false/)
  const temporary = mkdtempSync(join(tmpdir(), 'recipe-room-key-guard-'))
  try {
    const env = Object.fromEntries(secrets.map((name) => [name, 'fixture']))
    env.APPLE_API_KEY_P8 = Buffer.from('not a private key').toString('base64')
    const invalid = spawnSync('/bin/bash', ['-c', build.run], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { PATH: process.env.PATH, RUNNER_TEMP: temporary, EXPECTED_TEAM_ID: expectedTeam, ...env },
      encoding: 'utf8',
    })
    assert.notEqual(invalid.status, 0)
    assert.match(invalid.stderr, /Invalid App Store Connect API key/)
    assert.deepEqual(readdirSync(temporary), [], 'the key directory is removed on failure before any build')
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
})
test('release metadata verifies both architectures and refuses changed bytes or a missing target', () => {
  const temp = mkdtempSync(join(tmpdir(), 'recipe-room-release-test-'))
  try {
    const files = []
    for (const arch of ['arm64', 'x64'])
      for (const ext of ['zip', 'dmg']) {
        const url = `Recipe-Room-${version}-${arch}.${ext}`,
          bytes = Buffer.from(url)
        writeFileSync(join(temp, url), bytes)
        files.push({ url, size: bytes.length, sha512: createHash('sha512').update(bytes).digest('base64') })
      }
    const manifest = { version, files, path: files[0].url, sha512: files[0].sha512 }
    const save = () => writeFileSync(join(temp, 'latest-mac.yml'), yaml.dump(manifest))
    const run = (extra = []) =>
      spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/verify-release.mjs', import.meta.url)), temp, ...extra], {
        encoding: 'utf8',
      })
    save()
    assert.equal(run().status, 0)
    writeFileSync(join(temp, files[0].url), 'tampered')
    assert.notEqual(run().status, 0)
    manifest.files = files.slice(1)
    save()
    assert.notEqual(run().status, 0)
    writeFileSync(join(temp, files[0].url), Buffer.from(files[0].url))
    manifest.files = files.filter((file) => file.url.includes('arm64'))
    save()
    assert.equal(run(['--arch=arm64']).status, 0, 'local one-architecture signing has an explicit verifier mode')
    assert.notEqual(run().status, 0, 'CI still requires both architectures')
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
