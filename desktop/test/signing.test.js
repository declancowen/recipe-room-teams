import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { localIdentity, assertMacSigning } from '../scripts/signing-policy.js'
const require = createRequire(import.meta.url)
const expectedTeam = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).releaseTeamId
// Deliberately fake fingerprints; no real keychain identity is in this file.
const first = 'A'.repeat(40),
  second = 'B'.repeat(40)
const identity = (hash, team = expectedTeam) => `  1) ${hash} "Developer ID Application: Example (${team})"`
test('packaging cannot silently auto-sign by name or create an unsigned release', () => {
  assert.doesNotThrow(() => assertMacSigning({ identity: null }, {}))
  assert.throws(() => assertMacSigning({ identity: null }, { DESKTOP_RELEASE: '1' }), /cannot use an unsigned/)
  assert.throws(() => assertMacSigning({}, {}), /API-key release guard/)
  const api = { DESKTOP_RELEASE: '1', APPLE_API_KEY: '/fixture/key.p8', APPLE_API_KEY_ID: 'EXAMPLE1234', APPLE_API_ISSUER: 'fixture' }
  assert.doesNotThrow(() => assertMacSigning({}, { ...api, GITHUB_ACTIONS: 'true', CSC_LINK: 'fixture', CSC_KEY_PASSWORD: 'fixture' }))
  assert.throws(
    () => assertMacSigning({ identity: 'Example' }, { ...api, GITHUB_ACTIONS: 'true', CSC_LINK: 'fixture', CSC_KEY_PASSWORD: 'fixture' }),
    /temporary-keychain signer/,
  )
  assert.doesNotThrow(() =>
    assertMacSigning({ identity: first, sign: './scripts/sign-mac.cjs' }, { ...api, RECIPE_ROOM_SIGNING_SHA1: first }),
  )
  assert.throws(() => assertMacSigning({ identity: first }, { ...api, RECIPE_ROOM_SIGNING_SHA1: first }), /fingerprint-preserving/)
})
test('local signing selects an exact fingerprint despite duplicate names and refuses ambiguous, missing or wrong-team identities', () => {
  const rows = [identity(first), identity(second)].join('\n')
  assert.equal(localIdentity(rows, second.toLowerCase()), second)
  for (const value of [undefined, 'Example', '', 'not-a-fingerprint']) assert.throws(() => localIdentity(rows, value), /SHA-1 fingerprint/)
  assert.throws(() => localIdentity(identity(first), second), /missing or ambiguous/)
  assert.throws(() => localIdentity(identity(first) + '\n' + identity(first), first), /missing or ambiguous/)
  assert.throws(() => localIdentity(identity(first, 'ABCDEFGHIJ'), first), /wrong developer team/)
})
test('the local signing hook preserves the hash through the builder instead of falling back to a common name', async () => {
  const module = { exports: null }
  let passed
  const requireStub = (name) => {
    assert.equal(name, 'node:module')
    return {
      createRequire: () => (dependency) => {
        assert.equal(dependency, 'app-builder-lib/out/codeSign/macCodeSign.js')
        return {
          sign: async (options) => {
            passed = options
          },
        }
      },
    }
  }
  requireStub.resolve = (name) => {
    assert.equal(name, 'electron-builder')
    return '/fixture/builder.js'
  }
  vm.runInNewContext(readFileSync(new URL('../scripts/sign-mac.cjs', import.meta.url), 'utf8'), {
    module,
    process: { env: { RECIPE_ROOM_SIGNING_SHA1: first } },
    require: requireStub,
  })
  await module.exports({ identity: first, hardenedRuntime: true })
  assert.equal(passed.identity, first)
  assert.equal(passed.hardenedRuntime, true)
  await assert.rejects(module.exports({ identity: 'Developer ID Application: Example' }), /exact preflight-validated/)
})
test('installed electron-builder 26.18 accepts the documented API key variable names', () => {
  const builderRequire = createRequire(require.resolve('electron-builder'))
  assert.equal(builderRequire('app-builder-lib/package.json').version, '26.18.0')
  const { MacTargetHelper } = builderRequire('app-builder-lib/out/mac/MacTargetHelper.js')
  const names = ['APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID', 'APPLE_API_KEY', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER']
  const before = names.map((name) => [name, process.env[name]])
  try {
    for (const name of names) delete process.env[name]
    process.env.APPLE_API_KEY = '/temporary/fixture.p8'
    process.env.APPLE_API_KEY_ID = 'EXAMPLE1234'
    process.env.APPLE_API_ISSUER = '00000000-0000-0000-0000-000000000000'
    const options = MacTargetHelper.getNotarizeOptions('/fixture.app')
    assert.equal(options.appleApiKey, process.env.APPLE_API_KEY)
    assert.equal(options.appleApiKeyId, process.env.APPLE_API_KEY_ID)
    assert.equal(options.appleApiIssuer, process.env.APPLE_API_ISSUER)
    delete process.env.APPLE_API_KEY_ID
    assert.throws(() => MacTargetHelper.getNotarizeOptions('/fixture.app'), /APPLE_API_KEY, APPLE_API_KEY_ID and APPLE_API_ISSUER/)
  } finally {
    for (const [name, value] of before) value === undefined ? delete process.env[name] : (process.env[name] = value)
  }
})
