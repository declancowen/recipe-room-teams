export function appURL({ packaged, configured, development }) {
  const value = packaged ? configured : development || 'http://localhost:5180'
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('Set desktop/config.json "url" to your deployed HTTPS app address before packaging.')
  }
  if (url.username || url.password || (packaged ? url.protocol !== 'https:' : !['http:', 'https:'].includes(url.protocol))) {
    throw new Error('The app URL must use HTTPS in packaged builds (HTTP is allowed in development), with no embedded credentials.')
  }
  return url.href
}

export function sameOrigin(value, origin) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && url.origin === origin && !url.username && !url.password
  } catch {
    return false
  }
}

// A file stays in the authenticated Chromium session. It may be displayed in
// an unprivileged child frame, or downloaded without navigating the app page.
export function fileLink(value, origin) {
  return sameOrigin(value, origin) && new URL(value).pathname.startsWith('/api/blob/')
}

export function externalURL(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

// Legacy links still open externally. Current pages use the narrow auth IPC
// so the native process can bind the start to its verifier and receive it.
export function browserSignIn(value, origin) {
  return sameOrigin(value, origin) && /^\/auth\/oauth\/(google|apple|github|oidc)\/start\/?$/.test(new URL(value).pathname)
}

// A shared document, board or feedback page is for people outside the workspace.
// It has no tabs or sidebar, so in the app window there is no way back from it.
export function publicPage(value, origin) {
  return sameOrigin(value, origin) && /^\/[dfs]\/[^/]/.test(new URL(value).pathname)
}

// General app links have a separate scheme and cannot become sign-in returns.
export function recipeLink(value, origin) {
  try {
    const u = new URL(value)
    if (u.protocol !== 'recipe-room:' || u.hostname !== 'open' || u.username || u.password || u.port || u.hash) return null
    if ([...u.searchParams.keys()].length || !u.pathname.startsWith('/') || u.pathname.startsWith('//')) return null
    const target = new URL(u.pathname, origin)
    if (
      !sameOrigin(target.href, origin) ||
      /^\/(api|auth|ws|oauth|hooks|mcp|health|digest|\.well-known|assets)(\/|$)/.test(target.pathname)
    )
      return null
    if (/%(?:2f|5c|2e)/i.test(target.pathname) || target.pathname.includes('\\') || /\.[^/]+$/.test(target.pathname)) return null
    return target.pathname
  } catch {
    return null
  }
}

export function chromeColors(value) {
  return value &&
    typeof value === 'object' &&
    typeof value.color === 'string' &&
    typeof value.ink === 'string' &&
    /^#[\da-f]{6}$/i.test(value.color) &&
    /^#[\da-f]{6}$/i.test(value.ink) &&
    (value.themeSource === undefined || ['system', 'light', 'dark'].includes(value.themeSource))
    ? { color: value.color, ink: value.ink, themeSource: value.themeSource ?? 'system' }
    : null
}

export function visibleBounds(saved, areas) {
  const valid = saved && ['x', 'y', 'width', 'height'].every((key) => Number.isSafeInteger(saved[key]))
  const overlap = (area) =>
    valid
      ? Math.max(0, Math.min(saved.x + saved.width, area.x + area.width) - Math.max(saved.x, area.x)) *
        Math.max(0, Math.min(saved.y + saved.height, area.y + area.height) - Math.max(saved.y, area.y))
      : 0
  const area = areas.reduce((best, next) => (overlap(next) > overlap(best) ? next : best))
  const width = Math.min(area.width, Math.max(1024, valid ? saved.width : 1280))
  const height = Math.min(area.height, Math.max(640, valid ? saved.height : 800))
  return {
    width,
    height,
    x: valid ? Math.min(Math.max(saved.x, area.x), area.x + area.width - width) : area.x + Math.round((area.width - width) / 2),
    y: valid ? Math.min(Math.max(saved.y, area.y), area.y + area.height - height) : area.y + Math.round((area.height - height) / 2),
  }
}

// Query and fragment values highlight/filter the same screen. They do not
// turn an already visible task or conversation into a background screen.
export function sameScreen(a, b, origin) {
  if (!sameOrigin(a, origin) || !sameOrigin(b, origin)) return false
  const path = (value) => new URL(value).pathname.replace(/\/$/, '') || '/'
  return path(a) === path(b)
}
