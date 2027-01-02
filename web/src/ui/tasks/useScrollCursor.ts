import { useEffect, useRef } from 'react'

export function movingUnderPointer(row: HTMLElement): boolean {
  const pane = row.closest<HTMLElement>('[data-reads-down]')
  return performance.now() - Number(pane?.dataset.scrolledAt ?? -Infinity) < 160
}

/** A wheel moves rows under a stationary hand. Settle its cursor once, while
 * arrow-key scrolling keeps the cursor the keyboard chose. */
export function useScrollCursor(
  select: (index: number) => void,
  indexOf: Map<string, number>,
  selector: '[data-task-row]' | '[data-mine]',
) {
  const latest = useRef({ select, indexOf, selector })
  latest.current = { select, indexOf, selector }
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(pending.current), [])
  const settle = (pane: HTMLElement) => {
    clearTimeout(pending.current)
    pending.current = setTimeout(() => {
      pending.current = undefined
      if (!pane.isConnected || document.querySelector('[data-over]')) return
      const row = pane.querySelector<HTMLElement>(`${latest.current.selector}:hover`)
      const id = row?.dataset.taskRow ?? row?.dataset.mine
      latest.current.select(id ? (latest.current.indexOf.get(id) ?? -1) : -1)
    }, 160)
  }
  return {
    wheel: (pane: HTMLElement) => {
      pane.dataset.scrolledAt = String(performance.now())
      settle(pane)
    },
    scroll: (pane: HTMLElement) => {
      pane.dataset.scrolledAt = String(performance.now())
      if (pending.current !== undefined) settle(pane)
    },
  }
}
