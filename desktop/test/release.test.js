import assert from 'node:assert/strict'
import test from 'node:test'
import { releaseRepository } from '../src/updates.js'
import { createRequire } from 'node:module'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const yaml = createRequire(require.resolve('electron-updater'))('js-yaml')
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
  const result = spawnSync('/bin/bash', ['-c', guard.run], { env: { PATH: process.env.PATH }, encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /Missing CSC_LINK/)
})
test('release metadata verifies both architectures and refuses changed bytes or a missing target', () => {
  const temp = mkdtempSync(join(tmpdir(), 'recipe-room-release-test-'))
  try {
    const files = []
    for (const arch of ['arm64', 'x64'])
      for (const ext of ['zip', 'dmg']) {
        const url = `Recipe-Room-0.1.2-${arch}.${ext}`,
          bytes = Buffer.from(url)
        writeFileSync(join(temp, url), bytes)
        files.push({ url, size: bytes.length, sha512: createHash('sha512').update(bytes).digest('base64') })
      }
    const manifest = { version: '0.1.2', files, path: files[0].url, sha512: files[0].sha512 }
    const save = () => writeFileSync(join(temp, 'latest-mac.yml'), yaml.dump(manifest))
    const run = () =>
      spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/verify-release.mjs', import.meta.url)), temp], { encoding: 'utf8' })
    save()
    assert.equal(run().status, 0)
    writeFileSync(join(temp, files[0].url), 'tampered')
    assert.notEqual(run().status, 0)
    manifest.files = files.slice(1)
    save()
    assert.notEqual(run().status, 0)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
