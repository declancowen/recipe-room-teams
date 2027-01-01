import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mcpSetup, pluginSetup, runnerSetup } from '../src/data/agentSetup.js'

test('manual MCP configurations name Recipe Room and use the selected server and token', () => {
  const origin = 'https://room.example:8443'
  const token = 'tok_manual_example'
  const claude = mcpSetup(origin, 'claude', token)
  assert.match(claude, /--transport http recipe-room-agent https:\/\/room\.example:8443\/mcp/)
  assert.ok(claude.includes(`Authorization: Bearer ${token}`))
  const codex = mcpSetup(origin, 'codex', token)
  assert.match(codex, /\[mcp_servers\.recipe-room-agent\]/)
  assert.ok(codex.includes('bearer_token_env_var = "RECIPE_ROOM_AGENT_TOKEN"'))
  assert.ok(codex.includes(`export RECIPE_ROOM_AGENT_TOKEN="${token}"`))
  const cursor = JSON.parse(mcpSetup(origin, 'cursor', token).replace('// ~/.cursor/mcp.json\n', ''))
  assert.deepEqual(cursor.mcpServers['recipe-room-agent'], {
    url: `${origin}/mcp`,
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.ok(mcpSetup(origin, 'other', token).includes(`${origin}/mcp`))
  for (const client of ['claude', 'codex', 'cursor', 'other'] as const)
    assert.ok(!mcpSetup(origin, client, token).includes('teams.reciperoom.io'))
})

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'recipe-room-source-command-')),
    home = join(root, 'home'),
    bin = join(root, 'bin')
  mkdirSync(home)
  mkdirSync(bin)
  const log = join(root, 'calls.jsonl'),
    repo = fileURLToPath(new URL('../..', import.meta.url))
  const executable = (name: string, body: string) => writeFileSync(join(bin, name), `#!${process.execPath}\n${body}`, { mode: 0o755 })
  executable(
    'git',
    `const fs=require('node:fs'),p=require('node:path'),a=process.argv.slice(2);fs.appendFileSync(process.env.TEST_CALLS,JSON.stringify(['git',...a])+'\\n');
if(a[0]==='clone'){if(a[3]!=='https://github.com/declancowen/tuff.git')process.exit(9);const out=a[4];fs.mkdirSync(out,{recursive:true});for(const f of ['agent-plugin','runner','LICENSE'])fs.cpSync(p.join(process.env.TEST_SOURCE,f),p.join(out,f),{recursive:true});}
else if(a.includes('get-url'))console.log(process.env.TEST_REMOTE||'https://github.com/declancowen/tuff.git');else if(a.includes('--show-current'))console.log('main');else if(a.includes('status')||a.includes('pull')){}else process.exit(9);`,
  )
  for (const client of ['claude', 'codex'])
    executable(
      client,
      `const fs=require('node:fs'),a=process.argv.slice(2);fs.appendFileSync(process.env.TEST_CALLS,JSON.stringify(['${client}',...a])+'\\n');`,
    )
  executable(
    'node',
    `const fs=require('node:fs'),a=process.argv.slice(2);if(a[0].endsWith('/runner/bin/runner.js'))fs.appendFileSync(process.env.TEST_CALLS,JSON.stringify(['runner',...a])+'\\n');else process.exit(require('node:child_process').spawnSync(${JSON.stringify(process.execPath)},a,{stdio:'inherit'}).status);`,
  )
  return {
    root,
    home,
    run(command: string, extra = {}) {
      return spawnSync('bash', ['-c', command], {
        cwd: root,
        env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, TEST_SOURCE: repo, TEST_CALLS: log, ...extra },
        encoding: 'utf8',
      })
    },
    calls() {
      return readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as string[])
    },
    clean() {
      rmSync(root, { recursive: true, force: true })
    },
  }
}

test('each actual copied plugin command prepares the fork source and installs its local marketplace', () => {
  for (const client of ['claude', 'codex'] as const) {
    const f = fixture()
    try {
      const command = pluginSetup('https://room.example:8443', client, 'tuff_test_token')!
      const r = f.run(command)
      assert.equal(r.status, 0, r.stderr)
      const marketplace = join(f.home, '.local/share/recipe-room/marketplace')
      const manifest = JSON.parse(readFileSync(join(marketplace, client, '.mcp.json'), 'utf8'))
      assert.equal(manifest.mcpServers['recipe-room'].url, 'https://room.example:8443/mcp')
      assert.ok(f.calls().some((c) => c[0] === client && c.includes(marketplace)))
      assert.ok(f.calls().some((c) => c[0] === client && c.includes('recipe-room@recipe-room')))
      assert.equal(readFileSync(join(f.home, '.config/recipe-room/server'), 'utf8'), 'https://room.example:8443')
      assert.equal(f.run(command).status, 0, 'a clean existing source checkout updates before preparation')
      assert.equal(f.calls().filter((c) => c[0] === 'git' && c[1] === 'clone').length, 1)
      const installed = f.calls().filter((c) => c[0] === client).length
      assert.notEqual(
        f.run(pluginSetup('https://other.example', client, 'tuff_different_token')!, { TEST_REMOTE: 'https://github.com/usetuff/tuff.git' })
          .status,
        0,
      )
      assert.equal(
        readFileSync(join(f.home, '.config/recipe-room/server'), 'utf8'),
        'https://room.example:8443',
        'a source check failure preserves existing credentials',
      )
      assert.equal(f.calls().filter((c) => c[0] === client).length, installed, 'a different source remote is never installed')
    } finally {
      f.clean()
    }
  }
  assert.equal(pluginSetup('https://room.example', 'cursor'), null)
})

test('runner start and service commands run the fork checkout and pass the actual origin', () => {
  const f = fixture()
  try {
    for (const install of [false, true]) assert.equal(f.run(runnerSetup('http://localhost:8080', 'tuff_test_token', install)).status, 0)
    const runs = f.calls().filter((c) => c[0] === 'runner')
    assert.equal(runs.length, 2)
    assert.ok(runs.every((c) => c[1] === join(f.home, '.local/share/recipe-room/source/runner/bin/runner.js')))
    assert.ok(runs.every((c) => c.at(-1) === 'http://localhost:8080'))
    assert.ok(runs[1]!.includes('install'))
    assert.ok(
      !f
        .calls()
        .flat()
        .some((s) => s.includes('npx') || s.includes('usetuff/tuff-plugin')),
    )
  } finally {
    f.clean()
  }
})
