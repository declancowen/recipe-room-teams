import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { prepare } from '../prepare.mjs'

const json = file => JSON.parse(readFileSync(file, 'utf8'))
const temp = () => mkdtempSync(join(tmpdir(), 'recipe-room-plugin-'))

test('preparation configures every marketplace target, ships the licensed icon and matches every hook to its MCP server', () => {
  const root = temp()
  try {
    const out = prepare({ server: 'https://room.example:8443', out: join(root, 'marketplace') })
    for (const [catalog, client] of [['.claude-plugin/marketplace.json', 'claude'], ['.agents/plugins/marketplace.json', 'codex']]) {
      const market = json(join(out, catalog))
      assert.equal(market.name, 'recipe-room')
      const entry = market.plugins[0]
      const path = typeof entry.source === 'string' ? entry.source : entry.source.path
      assert.equal(path, `./${client}`)
      assert.equal(entry.name, 'recipe-room')
      const hidden = client === 'claude' ? '.claude-plugin' : '.codex-plugin'
      const manifest = json(join(out, client, hidden, 'plugin.json'))
      assert.equal(manifest.name, entry.name)
      assert.equal(manifest.displayName ?? manifest.interface.displayName, 'Recipe Room')
      assert.match(readFileSync(join(out, client, hidden === '.claude-plugin' ? hidden : 'assets', 'HEROICONS-LICENSE'), 'utf8'), /Tailwind Labs/)
      const icon = manifest.icon ?? manifest.interface.logo
      assert.deepEqual(readFileSync(join(out, client, icon)), readFileSync(new URL('../../web/public/icon-512.png', import.meta.url)))
      const servers = json(join(out, client, '.mcp.json')).mcpServers
      assert.deepEqual(Object.keys(servers), ['recipe-room'])
      const mcp = servers['recipe-room']
      assert.equal(mcp.url, 'https://room.example:8443/mcp')
      if (client === 'codex') assert.equal(mcp.bearer_token_env_var, 'RECIPE_ROOM_AGENT_TOKEN')
      const hook = readFileSync(join(out, client, 'hook.mjs'), 'utf8')
      assert.match(hook, /process.env.RECIPE_ROOM_SERVER = "https:\/\/room.example:8443"/)
      const prefix = client === 'claude' ? 'plugin_recipe-room_recipe-room' : 'recipe-room'
      const commands = Object.values(json(join(out, client, 'hooks/hooks.json')).hooks).flat().flatMap(group => group.hooks)
      assert.ok(commands.length)
      for (const { command } of commands) assert.ok(command.endsWith(` --cli=${client} --mcp=${prefix}`), command)
      assert.match(readFileSync(join(out, client, 'LICENSE'), 'utf8'), /GNU AFFERO/)
    }
    assert.equal(json(join(out, 'directory/.claude-plugin/plugin.json')).name, 'recipe-room')
    assert.equal(json(join(out, 'directory/.mcp.json')).mcpServers['recipe-room'].url, 'https://room.example:8443/mcp')
    prepare({ server: 'http://localhost:8787', out })
    assert.equal(json(join(out, 'codex/.mcp.json')).mcpServers['recipe-room'].url, 'http://localhost:8787/mcp')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('the prepared headers helper uses the saved server guard and refuses a foreign MCP URL', () => {
  const root = temp(), home = join(root, 'home')
  try {
    const out = prepare({ server: 'https://room.example', out: join(root, 'marketplace') })
    mkdirSync(join(home, '.config/recipe-room'), { recursive: true })
    writeFileSync(join(home, '.config/recipe-room/token'), 'tok_test_token', { mode: 0o600 })
    writeFileSync(join(home, '.config/recipe-room/server'), 'https://room.example', { mode: 0o600 })
    const helper = url => spawnSync(process.execPath, [join(out, 'claude/hook.mjs'), '--headers', `--home=${home}`], {
      env: { PATH: process.env.PATH, RECIPE_ROOM_SERVER: 'https://untrusted.example', CLAUDE_CODE_MCP_SERVER_URL: url }, encoding: 'utf8',
    })
    const mine = helper('https://room.example/mcp')
    assert.equal(mine.status, 0, mine.stderr)
    assert.deepEqual(JSON.parse(mine.stdout), { Authorization: 'Bearer tok_test_token' })
    assert.deepEqual(JSON.parse(helper('https://untrusted.example/mcp').stdout), {})
    prepare({ server: 'https://other-room.example', out })
    assert.deepEqual(JSON.parse(helper('https://other-room.example/mcp').stdout), {}, 'a newly prepared server needs a matching saved server file')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('preparation fails before touching unrelated output or accepting an unusable server', () => {
  const root = temp()
  try {
    const out = join(root, 'unrelated'); mkdirSync(out); writeFileSync(join(out, 'keep'), 'keep')
    assert.throws(() => prepare({ server: 'https://room.example', out }), /unrelated/)
    assert.equal(readFileSync(join(out, 'keep'), 'utf8'), 'keep')
    const linked = join(root, 'linked'); symlinkSync(out, linked)
    assert.throws(() => prepare({ server: 'https://room.example', out: linked }), /plain directory/)
    for (const server of ['', 'http://public.example', 'https://u:p@room.example', 'https://room.example/path', 'https://configure-recipe-room.invalid']) {
      assert.throws(() => prepare({ server, out: join(root, 'new') }), undefined, server)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
