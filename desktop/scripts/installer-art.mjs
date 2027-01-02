// Draws the DMG window's background, at 1x and 2x, around the icon positions in
// package.json's build.dmg. The app, the Applications link and both names are
// Finder's own: nothing here paints them. Run: npm run installer-art
// Uses the repository's own mark and font; no network.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const { dmg } = JSON.parse(readFileSync(file('../package.json'), 'utf8')).build
const mark = readFileSync(file('../../web/public/brand/chat-bubble-bottom-center.svg'), 'utf8').match(/<path[^>]*\bd="([^"]+)"/)?.[1]
if (!mark) throw Error('Expected the official chat-bubble-bottom-center source.')
const font = readFileSync(file('../../web/public/fonts/geist-latin-wght-normal.woff2')).toString('base64')

// electron-builder opens the window at this image's 1x size and ignores dmg.window
// when there is a background. Finder's title bar (~32pt) and the path bar some
// people keep on (~28pt) can both come out of that height, so the bottom stays empty.
const width = 640
const height = 408
const hidden = 60
const card = { width: 184, height: 200, above: 80 } // `above`: card top to icon centre, which leaves the label its room
const cards = dmg.contents.map(({ x, y }) => ({ left: x - card.width / 2, top: y - card.above }))
const [app, applications] = cards
const gap = applications.left - app.left - card.width
if (app.top !== applications.top || app.left !== width - applications.left - card.width) throw Error('Keep the two icons level and centred.')
if (app.left < 24 || gap < 80 || app.top + card.height > height - hidden) throw Error('The icons in build.dmg do not fit the window.')

// Light-theme tokens from web/src/theme.css. Finder writes the names in black.
const html = `<!doctype html><style>
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font});font-weight:100 900}
*{box-sizing:border-box}
body{margin:0;width:${width}px;height:${height}px;position:relative;overflow:hidden;
  background:radial-gradient(70% 90% at 50% 0,#fff 0,rgb(255 255 255/0) 100%),linear-gradient(#f7f6f3,#dedbd3)}
.brand{position:absolute;left:0;right:0;top:${app.top / 2 - 11}px;display:flex;justify-content:center;align-items:center;gap:8px;
  font:600 19px/28px Geist;letter-spacing:-.012em;color:#302d28}
.card{position:absolute;width:${card.width}px;height:${card.height}px;border-radius:20px;background:rgb(255 255 255/.72);
  box-shadow:0 0 0 1px rgb(48 45 40/.08),0 1px 2px rgb(28 25 20/.04),0 12px 32px -12px rgb(28 25 20/.14)}
svg{display:block;fill:none;stroke:#302d28;stroke-linecap:round;stroke-linejoin:round}
.arrow{position:absolute;left:${app.left + card.width}px;top:${dmg.contents[0].y - 12}px}
</style>
<div class="brand"><svg width="26" height="26" viewBox="0 0 24 24" stroke-width="1.5"><path d="${mark}"/></svg>Recipe Room</div>
${cards.map(({ left, top }) => `<div class="card" style="left:${left}px;top:${top}px"></div>`).join('\n')}
<svg class="arrow" width="${gap}" height="24" stroke-width="2"><path d="M20 12H${gap - 20}m-9-9 9 9-9 9"/></svg>`

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  for (const scale of [1, 2]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
    await page.setContent(html)
    if (!(await page.evaluate(() => document.fonts.load('600 19px Geist').then((faces) => faces.length)))) throw Error('Geist did not load.')
    await page.screenshot({ path: file(`../assets/installer${scale === 2 ? '@2x' : ''}.png`) })
  }
} finally {
  await browser.close()
}
