import { type IconName, Icon } from '../glyphs.jsx'

/** A head's control alone, for one that brings its own button: a mark and a
    ground under the pointer. A thumb's size on a phone. */
export function RoundFace({ icon, on, lit = false }: { icon: IconName; on: boolean; lit?: boolean }) {
  return (
    <span
      data-control
      className={`relative flex size-7 items-center justify-center rounded-[var(--r-row)] max-sm:size-9 ${on ? 'bg-[var(--hover)]' : ''} ${lit ? 'text-accent' : on ? 'text-ink' : 'text-ink-2'}`}
    >
      <Icon name={icon} size={16} />
    </span>
  )
}

/** A control on the head of an open thing. */
export function Round({
  icon,
  label,
  testId,
  on,
  onPress,
}: {
  icon: IconName
  label: string
  testId: string
  on: boolean
  onPress: () => void
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onPress}
      className="flex shrink-0"
    >
      <RoundFace icon={icon} on={on} />
    </button>
  )
}

/** A row of a part — a sub-task, a blocker: flat, a line under it. */
export const PART_ROW = 'group flex min-h-9 items-center gap-3 border-b border-line'

/** A part of an open task: what it is, how much of it there is, and what it holds. */
export function Part({
  title,
  count,
  after,
  testId,
  children,
}: {
  title: string
  count?: string | undefined
  /** Beside the name — a bar of how far along it is. */
  after?: React.ReactNode
  testId?: string
  children: React.ReactNode
}) {
  return (
    <section data-testid={testId} className="flex shrink-0 flex-col gap-2">
      <div className="flex h-7 items-center gap-2">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {count && <span className="text-sm tabular-nums text-ink-3">{count}</span>}
        {after}
      </div>
      {children}
    </section>
  )
}

/**
 * One fact under the title: what it is, and the control that answers it.
 *
 * The whole chip is the control, as in the list's bar for many at once: a
 * press anywhere on it is a press on the control inside, so the menu opens
 * from where it always does, and the word beside a twenty-pixel glyph is no
 * longer dead space a hand reaches for first.
 */
export function Fact({
  icon,
  label,
  testId,
  chip = false,
  unset = false,
  lead = false,
  snug = false,
  after,
  keep = false,
  grow = false,
  children,
}: {
  icon: IconName
  label: string
  testId?: string
  /** One chip in a wrapping row, as on a phone — no label column. */
  chip?: boolean
  /** Nothing here yet: an outline to fill, quieter than what is said. */
  unset?: boolean
  /** The chip wears the fact's mark, for a control that has none of its
      own: a date, a sprint. */
  lead?: boolean
  /** The chip holds a pill of its own — one label — so its two sides are
      the same: the extra on the right is for a word, and here the word is
      in the inner pill. */
  snug?: boolean
  /** Beside the fact, outside its pressable ground: a button of its own,
      on a ground of its own, so pressing it is never pressing the fact. */
  after?: React.ReactNode
  /** The value keeps its width and what is after it gives way — Status
      beside a "Waiting on" mark, in half the screen's width. */
  keep?: boolean
  /** The value may take more lines than one and the fact grows down for
      them — labels, three long ones wider than the column, which ran over
      Priority beside it (issue #34). */
  grow?: boolean
  children: React.ReactNode
}) {
  if (chip)
    return (
      <>
        <span
          data-testid={testId}
          data-fact={label}
          title={label}
          onClick={pressInside}
          className={`flex h-8 max-w-full min-w-px cursor-default items-center gap-2 rounded-[var(--r-row)] ${snug ? 'px-2' : 'pr-3 pl-2'} text-base text-ink ${unset ? 'outline -outline-offset-1 outline-line' : 'bg-track'}`}
        >
          {lead && <Icon name={icon} size={14} className="text-ink-3" style={{ flexShrink: 0 }} />}
          {children}
        </span>
        {after}
      </>
    )
  /*
   * A label longer than its column wraps, and the value stays beside its
   * first line — by decision, for this column only: a word
   * with no shorter form (Armenian's Առաջնահերթություն, Priority, is 145
   * pixels against the 90 beside the mark) is given a second line rather
   * than worded shorter or run into its value. The second line runs under
   * the mark, the whole 112, and the word breaks where its language's words
   * allow it (a soft hyphen), or anywhere as a last resort. A label that
   * fits is one line of 20 between 6 above and 6 below, and the value is
   * centred in those 32.
   */
  return (
    <div className="flex min-h-8 min-w-px items-start">
      <span data-fact-label className="w-28 shrink-0 py-1.5 text-sm leading-5 text-ink-3 [hyphens:manual] [overflow-wrap:anywhere]">
        <span className="mr-2 inline-flex h-5 items-center align-top">
          <Icon name={icon} size={14} />
        </span>
        {label}
      </span>
      <div className={`flex ${grow ? 'min-h-8' : 'h-8'} min-w-px flex-1 items-center gap-2`}>
        <span
          data-testid={testId}
          onClick={pressInside}
          className={`flex ${grow ? 'min-h-7 py-1' : 'h-7'} min-w-px cursor-default items-center gap-2 rounded-[var(--r-row)] px-2 text-sm transition-colors mouse:hover:bg-[var(--hover)] text-ink [&>button]:text-sm ${keep ? 'max-w-full shrink-0' : ''}`}
        >
          {children}
        </span>
        {after}
      </div>
    </div>
  )
}

function pressInside(e: React.MouseEvent<HTMLElement>): void {
  /* Not a press that came out of the control's own menu, or one on the
     control itself, which answers by itself. */
  if ((e.target as Element).closest('[role="menu"], [data-over], button, select, input')) return
  const control = e.currentTarget.querySelector<HTMLElement>('button, select')
  control?.click()
}
