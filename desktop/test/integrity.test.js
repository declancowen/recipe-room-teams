import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
const require = createRequire(import.meta.url)
const updaterRequire = createRequire(require.resolve('electron-updater'))
const { DigestTransform } = updaterRequire('builder-util-runtime')
const { parseUpdateInfo } = require('electron-updater/out/providers/Provider.js')
test('the actual updater parser rejects broken feeds and its digest transform rejects changed archive bytes', async () => {
  const bytes = Buffer.from('local update archive')
  const hash = createHash('sha512').update(bytes).digest('base64')
  const feed = `version: 0.2.0\nfiles:\n  - url: Recipe-Room-0.2.0-arm64.zip\n    sha512: ${hash}\n    size: ${bytes.length}\n`
  assert.equal(parseUpdateInfo(feed, 'latest-mac.yml', 'http://127.0.0.1:8811/latest-mac.yml').version, '0.2.0')
  assert.throws(() => parseUpdateInfo('files: [unterminated', 'latest-mac.yml', 'http://127.0.0.1:8811/latest-mac.yml'))
  const check = (b) =>
    pipeline(
      Readable.from([b]),
      new DigestTransform(hash, 'sha512', 'base64'),
      new Writable({
        write(_chunk, _encoding, done) {
          done()
        },
      }),
    )
  await check(bytes)
  await assert.rejects(check(Buffer.from('tampered update archive')), /sha512 checksum mismatch/i)
})
