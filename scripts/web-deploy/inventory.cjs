// Run from the repository root after pnpm build, or feed the same file on
// stdin to node in a disposable container. Never give it production env.
const { createHash } = require('node:crypto')
const { lstatSync, readFileSync, readdirSync } = require('node:fs')
const { strict: assert } = require('node:assert')

function inventory(dir, prefix = '') {
  const files = Object.create(null)
  assert(lstatSync(dir).isDirectory(), dir)
  for (const name of readdirSync(dir).sort()) {
    const path = dir + '/' + name
    const key = prefix + name
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      Object.assign(files, inventory(path, key + '/'))
    } else {
      assert(stat.isFile(), path)
      assert(stat.size > 0, path)
      const bytes = readFileSync(path)
      assert.equal(bytes.length, stat.size, path)
      files[key] = createHash('sha256').update(bytes).digest('hex')
    }
  }
  return files
}

const [sha, mode] = process.argv.slice(2)
if (sha) {
  assert.notEqual(process.getuid(), 0)
  assert.match(sha, /^[0-9a-f]{40}$/)
  assert.equal(process.env.GIT_SHA, sha)
}
const web = inventory('web/dist')
const migrations = inventory('server/migrations')
for (const name of ['index.html', 'manifest.webmanifest', 'sw.js', 'icon-512.png', 'icon-maskable-512.png']) {
  assert(web[name], name)
}
assert(Object.keys(web).some((key) => key.startsWith('launch/')))
assert(Object.keys(migrations).length > 0)
const result = JSON.stringify({ web, migrations }) + '\n'
if (sha && mode !== 'legacy') assert.equal(readFileSync('inventory.json', 'utf8'), result)
process.stdout.write(result)
