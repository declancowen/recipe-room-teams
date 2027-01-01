import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { sameOrigin } from './policy.js'

// These remain real network requests. In particular, never substitute the
// application shell for a missing API answer, upload, provider or file.
const networkPath = (path) =>
  /^\/(api|auth|ws|hooks|health|digest|mcp|\.well-known)(\/|$)/.test(path) ||
  (/^\/oauth(\/|$)/.test(path) && path !== '/oauth/authorize') ||
  /^\/b\/[^/]+\/mcp$/.test(path)

export function bundledDocument(value, origin) {
  if (!sameOrigin(value, origin)) return false
  const u = new URL(value)
  return (
    !networkPath(u.pathname) &&
    (!extname(u.pathname) || u.pathname === '/index.html') &&
    !/%(?:2f|5c|2e)/i.test(u.pathname) &&
    !u.pathname.includes('\\')
  )
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
}

function bundleHeaders(html, origin) {
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
    .join(' ')
  return {
    // Scripts can only come from the bundled assets directory. A network
    // endpoint on the same origin is not a source of executable code.
    'content-security-policy': [
      "default-src 'self'",
      `script-src ${origin}/assets/ ${hashes}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      "font-src 'self' data:",
      `connect-src 'self' ${origin.replace(/^http/, 'ws')} https://api.klipy.com`,
      "frame-src 'self' blob:",
      "worker-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join('; '),
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'cache-control': 'no-store',
  }
}

async function bundleHandler({ directory, origin, network }) {
  const base = resolve(directory)
  const html = await readFile(resolve(base, 'index.html'), 'utf8')
  const headers = bundleHeaders(html, origin)
  return async (request) => {
    const u = new URL(request.url)
    if (!sameOrigin(request.url, origin) || networkPath(u.pathname)) {
      // Chromium's own network stack keeps TLS validation, proxies, cookies,
      // streaming bodies and redirects. No rewrite, credential injection or CORS bypass.
      const response = await network(request)
      if (/text\/html|javascript|ecmascript/i.test(response.headers.get('content-type') ?? '')) {
        const guarded = new Headers(response.headers)
        guarded.set('content-security-policy', "sandbox; default-src 'none'; frame-ancestors 'none'")
        guarded.set('x-content-type-options', 'nosniff')
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers: guarded })
      }
      return response
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    if (u.pathname === '/sw.js' || /%(?:2f|5c|2e)/i.test(u.pathname)) return new Response(null, { status: 404 })
    if (bundledDocument(request.url, origin)) {
      return new Response(request.method === 'HEAD' ? null : html, { headers: { ...headers, 'content-type': types['.html'] } })
    }
    let path
    try {
      path = resolve(base, '.' + decodeURIComponent(u.pathname))
    } catch {
      return new Response(null, { status: 400 })
    }
    if (!path.startsWith(base + sep) || path.includes('\\')) return new Response(null, { status: 404 })
    try {
      if (!(await stat(path)).isFile() || extname(path) === '.html') return new Response(null, { status: 404 })
      const body = request.method === 'HEAD' ? null : await readFile(path)
      return new Response(body, { headers: { ...headers, 'content-type': types[extname(path)] ?? 'application/octet-stream' } })
    } catch {
      return new Response(null, { status: 404 })
    }
  }
}

export async function installBundle(session, options) {
  // A worker retained by the old wrapper could otherwise replace the signed
  // bundle with a remotely deployed build. Leave account data and drafts alone.
  await session.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
  const handler = await bundleHandler({ ...options, network: (req) => session.fetch(req, { bypassCustomProtocolHandlers: true }) })
  await session.protocol.handle(new URL(options.origin).protocol.slice(0, -1), handler)
}
