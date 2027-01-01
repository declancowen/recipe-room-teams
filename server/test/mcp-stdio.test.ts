import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

test('stdio MCP needs only the Recipe Room origin and token to call REST', async () => {
  const calls: { path: string | undefined; authorized: boolean; versioned: boolean }[] = []
  const api = createServer((req, res) => {
    calls.push({
      path: req.url,
      authorized: req.headers.authorization === 'Bearer test-stdio-token',
      versioned: req.headers['x-api-version'] === '1',
    })
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(req.url === '/api/me' ? { workspace: { slug: 'room' } } : { projects: [] }))
  })
  api.listen(0, '127.0.0.1')
  await once(api, 'listening')
  const client = new Client({ name: 'test', version: '1.0.0' })
  try {
    const address = api.address()
    assert.ok(address && typeof address !== 'string')
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', 'src/mcp/main.ts'],
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { RECIPE_ROOM_TOKEN: 'test-stdio-token', RECIPE_ROOM_URL: `http://127.0.0.1:${address.port}///` },
    })
    await client.connect(transport)
    const result = await client.callTool({ name: 'list_projects', arguments: {} })
    assert.ok(!result.isError)
    assert.deepEqual(calls, [
      { path: '/api/projects?limit=100', authorized: true, versioned: true },
      { path: '/api/me', authorized: true, versioned: true },
    ])
  } finally {
    await client.close()
    api.close()
  }
})
