import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app } from '../src/http/routes.js'
import { oauth } from '../src/http/oauth.js'
import { closeDb, makeOwner, makeProject } from './helpers.js'
import { signedRight, GENERIC_SIGNATURE } from '../src/hookTasks.js'
import { ZipWriter } from '../src/zip.js'
import { readArchive } from '../src/http/recipeRoomImport.js'
import { readDumpName } from '../src/backup.js'
import { deviceName } from '../src/newSignIn.js'

after(closeDb)

for (const scope of ['tuff', 'recipe-room']) {
  test(`OAuth ${scope} request connects and refreshes without changing registration`, async () => {
    const owner = await makeOwner()
    const redirect = 'http://localhost:8769/callback'
    const post = async (path: string, body: unknown, signed = false) => {
      const response = await (signed ? app : oauth).request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(signed ? { authorization: `Bearer ${owner.token}` } : {}) },
        body: JSON.stringify(body),
      })
      assert.equal(response.status < 400, true, `${path}: ${response.status} ${await response.clone().text()}`)
      return response.json() as Promise<Record<string, string>>
    }
    const client = await post('/oauth/register', { client_name: 'Name compatibility', redirect_uris: [redirect] })
    const verifier = 'v'.repeat(48)
    const allowed = await post(
      '/api/oauth/authorize',
      {
        client_id: client.client_id,
        redirect_uri: redirect,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
        scope,
      },
      true,
    )
    const grant = await post('/oauth/token', {
      grant_type: 'authorization_code',
      client_id: client.client_id,
      redirect_uri: redirect,
      code: new URL(allowed.redirect!).searchParams.get('code'),
      code_verifier: verifier,
      scope,
      resource: 'https://legacy.example/mcp',
    })
    assert.equal(grant.scope, 'recipe-room')
    const renewed = await post('/oauth/token', {
      grant_type: 'refresh_token',
      client_id: client.client_id,
      refresh_token: grant.refresh_token,
      scope,
    })
    assert.equal(renewed.scope, 'recipe-room')
    const result = await app.request('/mcp', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${renewed.access_token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_projects', arguments: {} } }),
    })
    assert.equal(result.status, 200)
    assert.notEqual(((await result.json()) as { result: { isError?: boolean } }).result.isError, true)
  })
}

test('OAuth metadata advertises only recipe-room', async () => {
  for (const path of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/mcp',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-authorization-server/mcp',
  ]) {
    const response = await oauth.request(path)
    assert.deepEqual(((await response.json()) as { scopes_supported: string[] }).scopes_supported, ['recipe-room'])
  }
})

test('old and new import API aliases execute the same authorization checks', async () => {
  const owner = await makeOwner()
  for (const name of ['tuff', 'recipe-room']) {
    const response = await app.request(`/api/import/${name}`, { headers: { authorization: `Bearer ${owner.token}` } })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { imports: [] })
    assert.equal((await app.request(`/api/import/${name}`)).status, 401)
  }
})

for (const name of ['tuff', 'recipe-room']) {
  test(`${name} archives remain readable without weakening validation`, async () => {
    const dir = await mkdtemp(join(tmpdir(), 'recipe-room-archive-'))
    try {
      const path = join(dir, 'archive.zip'),
        zip = new ZipWriter(path)
      await zip.add(
        `${name}-export.json`,
        JSON.stringify({
          format: `${name}-export`,
          version: 1,
          exported_at: new Date().toISOString(),
          workspace: { name: 'Before rename', slug: 'before-rename' },
          projects: [],
          counts: {},
          left_out: [],
        }),
      )
      await zip.close()
      const read = await readArchive(path)
      assert.notEqual(typeof read, 'string')
      if (typeof read !== 'string') assert.equal(read.manifest.workspace.slug, 'before-rename')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
}

test('incoming generic webhooks accept each signature header and reject a bad MAC', () => {
  const raw = new TextEncoder().encode('{"title":"Legacy delivery"}'),
    secret = 'name-compatibility-secret'
  const mac = `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`
  assert.equal(GENERIC_SIGNATURE, 'x-recipe-room-signature')
  for (const name of ['x-tuff-signature', GENERIC_SIGNATURE]) {
    assert.equal(
      signedRight('generic', raw, (key) => (key === name ? mac : undefined), secret),
      true,
    )
    assert.equal(
      signedRight('generic', raw, (key) => (key === name ? 'sha256=' + '0'.repeat(64) : undefined), secret),
      false,
    )
  }
})

test('legacy backups and installed app user agents remain recognized', () => {
  for (const name of ['tuff', 'recipe-room']) assert.equal(readDumpName(`${name}-1.12.0-m532-20270101-120000.dump`)?.head, 532)
  for (const name of ['Tuff', 'RecipeRoom', 'Recipe Room']) assert.equal(deviceName(`${name}/1.0`, 'en'), deviceName('Electron/1.0', 'en'))
})

for (const shape of ['tuff', 'recipe-room']) {
  test(`webhook agent accepts ${shape} and lists the canonical shape`, async () => {
    const owner = await makeOwner(),
      project = await makeProject(owner.ctx, owner.workspaceId, 'Compatibility')
    const headers = { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' }
    const made = await app.request('/api/agents', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'Legacy shape',
        reach: 'webhook',
        project_ids: [project],
        url: 'https://93.184.215.14/receiver',
        shape,
      }),
    })
    assert.equal(made.status, 201, await made.clone().text())
    const id = ((await made.json()) as { agent_id: string }).agent_id
    const list = await app.request('/api/agents', { headers })
    const agents = ((await list.json()) as { agents: { actor_id: string; webhook_shape?: string }[] }).agents
    assert.equal(agents.find((agent) => agent.actor_id === id)?.webhook_shape, 'recipe-room')
    const changed = await app.request(`/api/agents/${id}/reach`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ reach: 'webhook', url: 'https://93.184.215.14/receiver2', shape }),
    })
    assert.equal(changed.status, 200)
  })
}
