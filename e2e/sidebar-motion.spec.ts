import { test, expect, type Page } from '@playwright/test'
import { login, openProject } from './helpers.js'

/**
 * The sidebar between open and shut — `docs/specs/collapsed-sidebar.md`,
 * "Shutting moves".
 *
 * Asked of the travel itself and not of the frames a machine happened to
 * draw: the column's own transitions are taken to a moment and the column
 * is measured there, all in the task of the press, so no frame, no timer
 * and no other worker comes between. What the column is when it has
 * stopped is measured after, as it is left on the screen.
 */

type Row = { id: string; x: number; y: number; w: number; h: number; glyph: number; name: number; laid: number; shown: number }
type Shot = { width: number; rows: Row[]; headings: number[] }

declare global {
  interface Window {
    sideways: { shot: () => Shot; press: () => Promise<void>; to: (ms: number) => Shot; go: () => void }
  }
}

async function ready(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.addInitScript(() => {
    localStorage.setItem('tools-width-shut', '1')
    const column = () => document.querySelector<HTMLElement>('[data-side-column]')!
    /* How much of it reaches the eye: its own opacity and that of what it is in. */
    const seen = (el: Element) => {
      let o = 1
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = getComputedStyle(e)
        if (c.display === 'none' || c.visibility === 'hidden') return 0
        o *= Number(c.opacity)
      }
      return o
    }
    window.sideways = {
      shot: () => {
        const names = (r: Element) => r.querySelector('[data-name], .truncate')!
        const rows = column().querySelectorAll('[data-testid^="nav-"][data-row], [data-project], [data-room], [data-side-tool]')
        return {
          width: column().getBoundingClientRect().width,
          headings: [...column().querySelectorAll('[data-testid="nav-projects-all"], [data-testid="nav-chats"]')].map(seen),
          rows: [...rows].map((r) => {
            const b = r.getBoundingClientRect()
            const g = r.firstElementChild!.getBoundingClientRect()
            const n = names(r)
            const cut = n.parentElement!.getBoundingClientRect()
            return {
              id: r.getAttribute('data-order') ?? r.getAttribute('data-testid')!,
              x: b.left,
              y: b.top,
              w: b.width,
              h: b.height,
              glyph: g.left + g.width / 2,
              name: seen(n),
              laid: n.getBoundingClientRect().width,
              shown: Math.min(cut.right, n.getBoundingClientRect().right),
            }
          }),
        }
      },
      press: async () => {
        const b = document.querySelector('[data-testid="tabs-sidebar"]')!
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
        await Promise.resolve()
      },
      to: (ms) => {
        for (const a of column().getAnimations()) {
          a.pause()
          a.currentTime = ms
        }
        return window.sideways.shot()
      },
      go: () => {
        for (const a of column().getAnimations()) a.play()
      },
    }
  })
  await login(page)
  await openProject(page, 'Website')
  /* Arrived at by its address: pressed open, its tools unroll under it. */
  await page.reload()
  await expect(page.getByTestId('side-tool-tasks')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('aside [data-room]').first()).toBeVisible()
  /* The list fades in as the page arrives, which is not this. */
  await expect.poll(() => page.evaluate(() => window.sideways.shot().rows.every((r) => r.name === 1))).toBe(true)
}

/** Stopped, whichever way it went. */
async function stopped(page: Page): Promise<Shot> {
  await expect(page.locator('[data-side-column]')).not.toHaveAttribute('data-moving', '')
  return page.evaluate(() => window.sideways.shot())
}

/** Every place a row can be, and the widest any of them is from one to the other. */
function apart(a: Shot, b: Shot): number {
  expect(b.rows.map((r) => r.id)).toEqual(a.rows.map((r) => r.id))
  return Math.max(
    Math.abs(a.width - b.width),
    ...a.rows.flatMap((r, i) => (['x', 'y', 'w', 'h', 'glyph'] as const).map((k) => Math.abs(r[k] - b.rows[i]![k]))),
  )
}

/** What holds at any moment of it. */
function whole(s: Shot) {
  for (const r of s.rows) {
    // The row is inside the column, and its name inside the row.
    expect(r.x + r.w).toBeLessThanOrEqual(s.width)
    if (r.name > 0) expect(r.shown).toBeLessThanOrEqual(r.x + r.w)
    // Nothing is written on a column with no room to read it.
    if (s.width < 90) expect(r.name).toBe(0)
  }
  if (s.width < 90) for (const h of s.headings) expect(h).toBe(0)
}

for (const width of [1440, 1024]) {
  test(`the names go and come with the column's edge, and nothing is left to jump when it stops, at ${width}`, async ({ page }) => {
    await ready(page, width)
    const wide = await stopped(page)
    for (const r of wide.rows) expect(r.name, r.id).toBe(1)

    for (const way of ['shut', 'open'] as const) {
      const from = await stopped(page)
      const path = await page.evaluate(async () => {
        await window.sideways.press()
        const shots: Shot[] = []
        for (let ms = 0; ms <= 200; ms += 10) shots.push(window.sideways.to(ms))
        window.sideways.go()
        return shots
      })
      const to = await stopped(page)
      expect(to.width).toBe(way === 'shut' ? 52 : wide.width)

      // It starts where the column stood and ends where it stays.
      expect(apart(from, path[0]!)).toBeLessThan(0.5)
      expect(apart(path[path.length - 1]!, to)).toBeLessThan(0.5)

      const total = Math.abs(to.width - from.width)
      for (let i = 0; i < path.length; i++) {
        const s = path[i]!
        whole(s)
        if (!i) continue
        const was = path[i - 1]!
        const step = Math.abs(s.width - was.width)
        // One direction, and no row takes a longer step than the edge does:
        // what moves less than the column does so on the column's own line.
        expect(way === 'shut' ? was.width - s.width : s.width - was.width).toBeGreaterThanOrEqual(0)
        expect(apart(was, s)).toBeLessThanOrEqual(step + 0.5)
        for (const [k, r] of s.rows.entries()) {
          const part = step / total
          expect(Math.abs(r.x - was.rows[k]!.x)).toBeLessThanOrEqual(Math.abs(to.rows[k]!.x - from.rows[k]!.x) * part + 0.5)
          expect(Math.abs(r.y - was.rows[k]!.y)).toBeLessThanOrEqual(Math.abs(to.rows[k]!.y - from.rows[k]!.y) * part + 0.5)
          // The name fades one way only, and is not laid out again on the way.
          expect(way === 'shut' ? was.rows[k]!.name - r.name : r.name - was.rows[k]!.name).toBeGreaterThanOrEqual(0)
          if (r.name > 0.1) expect(Math.abs(r.laid - wide.rows[k]!.laid)).toBeLessThan(1)
        }
      }
      // It is a travel, and the names are seen part way through theirs.
      expect(path.filter((s) => s.width > 60 && s.width < wide.width - 10).length).toBeGreaterThan(3)
      expect(path.some((s) => s.rows[0]!.name > 0.1 && s.rows[0]!.name < 0.9)).toBe(true)
    }
    // Back where it was, to the pixel.
    expect(apart(wide, await stopped(page))).toBeLessThan(0.01)
  })
}

test('pressed again on its way, the column turns round from where it is', async ({ page }) => {
  await ready(page, 1440)
  const wide = await stopped(page)
  const turns = await page.evaluate(async () => {
    const out: { before: Shot; after: Shot; later: Shot }[] = []
    await window.sideways.press()
    for (const ms of [40, 30, 60, 20, 50]) {
      const before = window.sideways.to(ms)
      await window.sideways.press()
      out.push({ before, after: window.sideways.to(0), later: window.sideways.to(15) })
    }
    window.sideways.go()
    return out
  })
  for (const [i, t] of turns.entries()) {
    expect(t.before.width).toBeGreaterThan(52)
    expect(t.before.width).toBeLessThan(wide.width)
    // The press itself moves nothing, rows and names alike.
    expect(apart(t.before, t.after)).toBeLessThan(0.5)
    for (const [k, r] of t.after.rows.entries()) expect(Math.abs(r.name - t.before.rows[k]!.name)).toBeLessThan(0.02)
    whole(t.after)
    whole(t.later)
    // And then it goes the other way.
    if (i % 2) expect(t.later.width).toBeLessThan(t.after.width)
    else expect(t.later.width).toBeGreaterThan(t.after.width)
  }
  // Six presses leave it as it began, with the tools still under the project.
  expect(apart(wide, await stopped(page))).toBeLessThan(0.01)
  await expect(page.getByTestId('side-tool-tasks')).toBeVisible()

  // Pressed by hand as fast as a hand does, it ends on the last press.
  for (let i = 0; i < 7; i++) await page.getByTestId('tabs-sidebar').click()
  expect((await stopped(page)).width).toBe(52)
})

test('dragged open by a hand that goes on moving, the column follows it and is not held at the rail', async ({ page }) => {
  await page.clock.install()
  await ready(page, 1440)
  await page.getByTestId('tabs-sidebar').click()
  expect((await stopped(page)).width).toBe(52)
  /* A move is drawn in a task after its own, so this one takes several: the
     page's clock is held, and the travel is not said to be over between them. */
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const path = await page.evaluate(async () => {
    const column = document.querySelector('[data-side-column]')!
    const edge = column.querySelector<HTMLElement>('[data-resizer]')!
    edge.setPointerCapture = () => {}
    const hand = async (type: string, x: number) => {
      edge.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: 300 }))
      for (let i = 0; i < 3; i++) {
        await new Promise((done) => {
          const next = new MessageChannel()
          next.port1.onmessage = done
          next.port2.postMessage(0)
        })
      }
    }
    const tabs = () => document.querySelector('[data-testid="tabs-sidebar"]')!.parentElement!
    await hand('pointerdown', 52)
    await hand('pointermove', 192)
    const out: { shot: Shot; tab: number; ran: number[] }[] = []
    for (let i = 1; i <= 10; i++) {
      window.sideways.to(i * 18)
      for (const a of tabs().getAnimations()) {
        a.pause()
        a.currentTime = i * 18
      }
      await hand('pointermove', 192 + i * 10)
      out.push({
        shot: window.sideways.shot(),
        tab: tabs().getBoundingClientRect().right,
        /* A travel begun again by the move would have run for nothing. */
        ran: [...column.getAnimations(), ...tabs().getAnimations()].map((a) => Number(a.currentTime)),
      })
    }
    window.sideways.go()
    for (const a of tabs().getAnimations()) a.play()
    await hand('pointerup', 292)
    return out
  })
  await page.clock.resume()
  for (const [i, p] of path.entries()) {
    expect(p.ran.length).toBeGreaterThan(1)
    for (const ran of p.ran) expect(ran).toBe((i + 1) * 18)
    whole(p.shot)
    if (i) expect(p.shot.width).toBeGreaterThan(path[i - 1]!.shot.width)
    // The tabs begin where the column ends, all the way.
    if (p.shot.width > 140) expect(Math.abs(p.tab - p.shot.width)).toBeLessThan(1)
  }
  // Under the hand by the end of it, and there when it lets go.
  expect(292 - path[path.length - 1]!.shot.width).toBeLessThan(1)
  expect((await stopped(page)).width).toBe(292)
})

test('shut, no name or heading is left to press, every glyph is, and it is shut again after a reload', async ({ page }) => {
  await ready(page, 1440)
  /* Out of reach from the press on, while it can still be seen going. */
  const going = await page.evaluate(async () => {
    await window.sideways.press()
    window.sideways.to(20)
    const out = ['nav-projects-all', 'nav-chats', 'start-dm', 'tools-tuck'].map((id) => {
      const el = document.querySelector<HTMLElement>(`aside [data-testid="${id}"]`)!
      el.focus()
      return { id, focused: document.activeElement === el, seen: el.checkVisibility() }
    })
    window.sideways.go()
    return out
  })
  for (const g of going) expect(g, g.id).toEqual({ id: g.id, focused: false, seen: true })

  const inside = async () => {
    await stopped(page)
    return page.evaluate(() => {
      const rail = document.querySelector('[data-side-column]')!.getBoundingClientRect()
      return [...document.querySelectorAll<HTMLElement>('[data-side-column] button')]
        .filter((b) => b.checkVisibility() && !b.closest('[inert]'))
        .map((b) => {
          const r = b.getBoundingClientRect()
          return {
            said: b.title || b.getAttribute('aria-label') || '',
            in: r.left >= rail.left && r.right <= rail.right,
            w: r.width,
            h: r.height,
          }
        })
    })
  }
  const tiles = await inside()
  expect(tiles.length).toBeGreaterThan(8)
  for (const t of tiles) expect(t).toEqual({ said: expect.stringMatching(/\S/), in: true, w: 32, h: 32 })

  await page.reload()
  await expect(page.getByTestId('side-tool-tasks')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-side-column]')).toHaveAttribute('data-shut', '')
  expect(await inside()).toEqual(tiles)
})

test('a key, and somebody who asked for less motion, get the other state at once', async ({ page }) => {
  await ready(page, 1440)
  const wide = await stopped(page)
  await page.getByTestId('tabs-sidebar').focus()
  for (const width of [52, wide.width]) {
    await page.keyboard.press('Enter')
    const s = await page.evaluate(() => ({
      ...window.sideways.shot(),
      running: document.querySelector('[data-side-column]')!.getAnimations().length,
    }))
    expect(s.running).toBe(0)
    expect(s.width).toBe(width)
    whole(s)
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [52, wide.width]) {
    /* One millisecond, and nothing left for when the column is said to have stopped. */
    const s = await page.evaluate(async () => {
      await window.sideways.press()
      const lasts = document
        .querySelector('[data-side-column]')!
        .getAnimations()
        .map((a) => a.effect!.getTiming().duration)
      return { ...window.sideways.to(1), lasts }
    })
    for (const ms of s.lasts) expect(ms).toBeLessThanOrEqual(1)
    expect(s.width).toBe(width)
    whole(s)
    await page.evaluate(() => window.sideways.go())
    expect(apart(s, await stopped(page))).toBeLessThan(0.5)
  }
})
