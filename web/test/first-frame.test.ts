import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/*
 * What an installed copy shows before the stylesheet arrives: the launch
 * image, the status bar, the splash and the icon. Each is written in a file
 * the theme cannot reach, so each kept the old colours when the theme moved,
 * and the app changed shade as it opened. Held to `theme.css` here.
 */
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const css = read('src/theme.css')
const page = read('index.html')
const icons = readFileSync(new URL('../../scripts/icons.mjs', import.meta.url), 'utf8')

/** A token's own colour in one theme, followed through the names it is given by; `phone` is where the sidebar is a drawer. */
function token(name: string, dark: boolean, phone = false): string {
  const block = (at: number) => {
    let deep = 0
    for (let i = css.indexOf('{', at); i < css.length; i++) {
      if (css[i] === '{') deep++
      if (css[i] === '}' && --deep === 0) return css.slice(at, i)
    }
    return ''
  }
  const light = [...css.matchAll(/^:root \{/gm)].map((m) => block(m.index)).join('\n')
  const own = dark ? block(css.indexOf("\n:root[data-theme='dark'] {")) : light
  const narrow = /@media \(max-width: 1023px\) \{([^}]*)\}/g
  const said = (from: string) => {
    const inPhone = phone ? [...from.matchAll(narrow)].map((m) => m[1]).join('\n') : ''
    const find = (s: string) => new RegExp(`^\\s*${name}: ([^;]+);`, 'm').exec(s)?.[1]
    return find(inPhone) ?? find(from.replace(narrow, ''))
  }
  const value = said(own) ?? said(light)
  assert.ok(value, `${name} is in theme.css`)
  const named = /^var\((--[\w-]+)\)$/.exec(value)
  return named ? token(named[1]!, dark, phone) : value
}

test('the page starts on the theme’s own ground, on a phone and on a desk', () => {
  const bar = /drawer \? \(dark \? '(#\w+)' : '(#\w+)'\) : dark \? '(#\w+)' : '(#\w+)'/.exec(page)
  const launch = /w < 1024 \? \(dark \? '(#\w+)' : '(#\w+)'\) : dark \? '(#\w+)' : '(#\w+)'/.exec(icons)
  const grounds = [token('--canvas', true, true), token('--canvas', false, true), token('--canvas', true), token('--canvas', false)]
  assert.deepEqual(bar?.slice(1), grounds, 'the status bar')
  assert.deepEqual(launch?.slice(1), grounds, 'the launch images')
  const [darkPhone, lightPhone, darkDesk, lightDesk] = grounds
  assert.match(page, new RegExp(`html\\[data-theme='dark'\\], html\\[data-theme='dark'\\] #splash \\{ background-color: ${darkPhone}; \\}`))
  assert.match(page, new RegExp(`html:not\\(\\[data-theme='dark'\\]\\) #splash \\{ background-color: ${lightPhone}; \\}`))
  assert.match(page, new RegExp(`html\\[data-theme='dark'\\] #splash \\{ background-color: ${darkDesk}; \\}`))
  assert.match(page, new RegExp(`html \\{ background: ${lightDesk}; \\}`))
  /* One colour for both themes, and an installed copy is a phone's first. */
  const manifest = JSON.parse(read('public/manifest.webmanifest')) as { background_color: string; theme_color: string }
  assert.deepEqual([manifest.background_color, manifest.theme_color], [lightPhone, lightPhone])
})

test('the mark is in the app’s accent, in both themes', () => {
  const pair = (dark: boolean) => [token('--accent', dark), token('--on-accent', dark)]
  const drawn = /light: \['(#\w+)', '(#\w+)'\], dark: \['(#\w+)', '(#\w+)'\]/.exec(icons)
  assert.deepEqual(drawn?.slice(1), [...pair(false), ...pair(true)])
  for (const file of ['public/icon.svg', 'public/icon-tab.svg', 'public/landing/mark.svg']) {
    const svg = read(file)
    for (const c of file.endsWith('mark.svg') ? [token('--accent', false), token('--accent', true)] : [...pair(false), ...pair(true)])
      assert.ok(svg.includes(c), `${file} has ${c}: run pnpm icons`)
  }
})
