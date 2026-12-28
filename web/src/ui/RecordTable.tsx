import { Panel } from './kit.jsx'

const GRID = 'grid grid-cols-[var(--cols)] items-center gap-4 px-4 max-sm:grid-cols-1'

/** One record: its cells stand in the table's columns. */
export const RECORD = `${GRID} min-h-[52px] w-full py-2 text-left`
/** A fact in its column. A phone has the first column only. */
export const CELL = 'min-w-px truncate text-sm text-ink-2 max-sm:hidden'

/**
 * A table of records: people, agents, tokens, the audit log. A card inside
 * the page's gutters, what each column says over the rows and a line between
 * two of them. A list of tasks runs edge to edge instead.
 */
export function RecordTable({
  heads,
  cols = `minmax(0,1.6fr) repeat(${(heads?.length ?? 1) - 1},minmax(0,1fr))`,
  children,
}: {
  heads?: string[]
  /** The columns' widths, where the first is not simply the widest. */
  cols?: string
  children: React.ReactNode
}) {
  return (
    <Panel className="shrink-0">
      <div className="flex flex-col divide-y divide-line" style={{ '--cols': cols } as React.CSSProperties}>
        {heads && (
          <div aria-hidden data-table-head className={`${GRID} h-9 text-xs font-medium text-ink-2 max-sm:hidden`}>
            {heads.map((said) => (
              <span key={said} className="min-w-px truncate">
                {said}
              </span>
            ))}
          </div>
        )}
        {children}
      </div>
    </Panel>
  )
}
