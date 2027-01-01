const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { spawnSync } = require('node:child_process')

const script = fs.readFileSync(join(__dirname, 'inventory.cjs'))
const sha = 'a'.repeat(40)

function scan(cwd, args = []) {
  return spawnSync(process.execPath, ['-', ...args], {
    cwd, input: script, encoding: 'utf8', env: { GIT_SHA: sha },
  })
}

test('independent build agrees with a runtime read of every byte', (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'rr-inventory-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const source = scan(process.cwd())
  assert.equal(source.status, 0, source.stderr)
  for (const tree of ['web/dist', 'server/migrations']) fs.cpSync(tree, join(dir, tree), { recursive: true })
  fs.writeFileSync(join(dir, 'inventory.json'), source.stdout)
  const image = scan(dir, [sha])
  assert.equal(image.status, 0, image.stderr)
  assert.equal(image.stdout, source.stdout)
  const file = join(dir, 'web/dist/launch/1170x2532-dark.png')
  const bytes = fs.readFileSync(file)
  function rejected(reason, args = [sha]) {
    assert.notEqual(scan(dir, args).status, 0, reason)
  }
  rejected('wrong baked commit', ['b'.repeat(40)])
  fs.chmodSync(file, 0)
  rejected('unreadable launch file')
  fs.chmodSync(file, 0o644)
  fs.writeFileSync(file, Buffer.alloc(bytes.length))
  rejected('same size, different bytes')
  fs.truncateSync(file, 0)
  rejected('empty')
  fs.unlinkSync(file)
  rejected('missing')
  fs.symlinkSync('../index.html', file)
  rejected('symlink')
  fs.unlinkSync(file)
  fs.writeFileSync(file, bytes)
  fs.writeFileSync(file + '.extra', bytes)
  rejected('unexpected')
})
