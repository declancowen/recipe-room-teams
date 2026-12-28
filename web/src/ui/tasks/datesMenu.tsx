import { useEffect } from 'react'
import { TIMELINE } from '../../words/timeline.js'
import { Over, inWindow } from '../kit.jsx'
import { Glass } from '../Glass.jsx'
import { Icon, type IconName } from '../glyphs.jsx'
import { OpenInTab, placeIn } from '../WindowTabs.jsx'

/**
 * A task's right-click on the timeline and the calendar: its dates taken
 * off, in the board's menu's look, where the hand is.
 * Escape or a press
 * outside closes it.
 */
export function DatesMenu({
  at,
  onClear,
  onClose,
  label = TIMELINE.clearDates,
  testId = 'timeline-clear-dates',
  icon = 'close',
}: {
  at: { x: number; y: number; task: { id: string; title: string; event?: unknown } } | null
  onClear: () => void
  onClose: () => void
  /** Its one answer in other words — an event's Delete. */
  label?: string
  testId?: string
  icon?: IconName
}) {
  useEffect(() => {
    if (!at) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [at, onClose])
  if (!at) return null
  return (
    <>
      <Over onClose={onClose} />
      <div
        data-over
        data-timeline-menu
        role="menu"
        ref={(el) => {
          if (!el) return
          el.style.top = `${Math.max(8, Math.min(at.y, window.innerHeight - el.offsetHeight - 8))}px`
        }}
        className="fixed z-40"
        style={{ left: inWindow(at.x, 200), top: at.y, width: 200 }}
      >
        <Glass data-menu radius={10} className="overflow-hidden py-1">
          {!at.task.event && <OpenInTab to={placeIn('tasks', at.task.id)} name={at.task.title} onDone={onClose} />}
          <button
            type="button"
            role="menuitem"
            data-row
            data-testid={testId}
            onClick={() => {
              onClose()
              onClear()
            }}
            className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
            style={{ height: 'var(--row-h)' }}
          >
            <Icon name={icon} size={16} className="text-ink-2" />
            {label}
          </button>
        </Glass>
      </div>
    </>
  )
}
