import { Fragment } from 'react'
import { Icon, type IconName } from '../glyphs.jsx'
import { ROW_CONTROL, ROW_WORD } from './lists.jsx'
import { Hairline } from './page.jsx'
import { Popover } from './popover.jsx'

type Question = {
  said: string
  value: string
  options: { id: string; label: string }[]
  onPick: (v: string) => void
  testId: string
}

/**
 * One question and its answer on the row under a head — "Sort: Manual" —
 * opening the same menu View does. `then` is a second question in the same
 * menu under a line: which way the order runs.
 */
export function RowPick({ icon, then, ...first }: Question & { icon: IconName; then?: Question }) {
  const says = `${first.said}: ${(first.options.find((o) => o.id === first.value) ?? first.options[0])?.label}`
  return (
    <Popover
      testId={first.testId}
      said={says}
      width={208}
      shape="bare"
      label={
        <span data-control data-value={first.value} className={ROW_CONTROL}>
          <Icon name={icon} size={14} />
          <span className={ROW_WORD}>{says}</span>
        </span>
      }
    >
      {(close) => (
        <div role="menu" data-menu aria-label={first.said} className="py-1">
          {[first, ...(then ? [then] : [])].map((q, i) => (
            <Fragment key={q.testId}>
              {i > 0 && (
                <div className="py-1">
                  <Hairline inset={0} />
                </div>
              )}
              {q.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={o.id === q.value}
                  data-row
                  data-pick={o.id}
                  onClick={() => {
                    close()
                    q.onPick(o.id)
                  }}
                  className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                  style={{ height: 'var(--row-h)' }}
                >
                  <span className="min-w-px flex-1 truncate">{o.label}</span>
                  {o.id === q.value && <Icon name="check" size={14} className="text-ink-2" />}
                </button>
              ))}
            </Fragment>
          ))}
        </div>
      )}
    </Popover>
  )
}
