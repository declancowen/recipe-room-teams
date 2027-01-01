import { useContext, useRef, useState } from 'react'
import { api, Refused } from '../../data/api.js'
import { numbered } from '../../data/route.js'
import { TASK_DETAIL as W } from '../../words/taskDetail.js'
import { HEADS } from '../../data/words.js'
import { Dot, Popover, notALogin } from '../kit.jsx'
import { PersonDoorsContext } from '../PersonCard.jsx'
import { PART_ROW, Part } from './aside.jsx'
import { Icon } from '../glyphs.jsx'

/** One end of a relation, as `GET /api/tasks/:id` answers it. */
export type Related = {
  id: string
  number: number
  title: string
  project_id: string
  project_key: string
  project_slug?: string | null
  completed_at: string | null
  list_icon: string | null
  list_color?: string | null
}

type Found = { id: string; number: number; title: string; project_id: string; key: string }

const handle = (r: Related) => `${r.project_key}-${r.number}`

/**
 * What a task waits on, as one of its facts: the handles, and a press to
 * find one more — the palette's own search, across every project this
 * person can read. Drawn at once; the server refusing takes it away again
 * and opens the search on why.
 */
export function BlockerPick({
  taskId,
  blockedBy,
  canWrite,
  keyOf,
  onChange,
  empty = HEADS.none,
}: {
  taskId: string
  blockedBy: Related[]
  canWrite: boolean
  /** A project's key by its id, for the handles of what search finds. */
  keyOf: (projectId: string) => string | null
  /** What the screen now holds. */
  onChange: (next: Related[]) => void
  /** What it says with none — a chip's own name. */
  empty?: string
}) {
  const [open, setOpen] = useState(false)
  const [trouble, setTrouble] = useState<string | null>(null)

  async function add(f: Found) {
    setOpen(false)
    setTrouble(null)
    const before = blockedBy
    onChange([...before, { ...f, project_key: f.key, completed_at: null, list_icon: null }])
    try {
      const r = await api<{ blocker: Related }>(`/tasks/${taskId}/blocked-by`, { method: 'POST', body: JSON.stringify({ task_id: f.id }) })
      onChange([...before, r.blocker])
    } catch (e) {
      onChange(before)
      setTrouble(e instanceof Refused && e.status === 409 ? W.blockerLoop : W.blockerFailed)
      setOpen(true)
    }
  }

  const said = (
    <span className="max-w-[240px] truncate" style={{ color: blockedBy.length ? 'var(--ink)' : 'var(--ink-3)' }}>
      {blockedBy.map(handle).join(', ') || empty}
    </span>
  )
  if (!canWrite) return said
  return (
    <Popover
      shape="bare"
      width={320}
      testId="add-blocker"
      said={W.addBlocker}
      label={said}
      open={open}
      onOpenChange={(to) => {
        setOpen(to)
        if (!to) setTrouble(null)
      }}
    >
      {() => <Finder not={[taskId, ...blockedBy.map((b) => b.id)]} keyOf={keyOf} trouble={trouble} onPick={(f) => void add(f)} />}
    </Popover>
  )
}

function Finder({
  not,
  keyOf,
  trouble,
  onPick,
}: {
  /** The task itself and what it waits on already. */
  not: string[]
  keyOf: (projectId: string) => string | null
  trouble: string | null
  onPick: (f: Found) => void
}) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<Found[]>([])
  const [lit, setLit] = useState(0)
  const asked = useRef(0)

  const look = (q: string) => {
    const mine = ++asked.current
    if (q.trim().length < 1) return setFound([])
    void api<{ results: { type: string; id: string; number: number | null; title: string | null; project_id: string | null }[] }>(
      `/search?q=${encodeURIComponent(q.trim())}&type=task`,
    )
      .then((r) => {
        if (mine !== asked.current) return
        setFound(
          r.results
            .filter((x) => x.type === 'task' && x.number && x.project_id && !not.includes(x.id))
            .slice(0, 6)
            .map((x) => ({
              id: x.id,
              number: x.number!,
              title: x.title ?? '',
              project_id: x.project_id!,
              key: keyOf(x.project_id!) ?? '',
            })),
        )
        setLit(0)
      })
      .catch(() => {})
  }

  return (
    <form
      className="flex flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        const f = found[lit]
        if (f) onPick(f)
      }}
    >
      {/* Short of a phone sheet's own way out, in its top corner. */}
      <label className="flex h-10 min-w-px items-center gap-2 px-3 max-sm:mr-12 max-sm:h-14">
        <Icon name="search" size={14} className="text-ink-3" />
        <input
          {...notALogin}
          enterKeyHint="search"
          autoFocus
          data-testid="blocker-find"
          value={text}
          role="combobox"
          aria-expanded={found.length > 0}
          aria-label={W.findBlocker}
          placeholder={W.findBlocker}
          onChange={(e) => {
            setText(e.target.value)
            look(e.target.value)
          }}
          onKeyDown={(e) => {
            if (!found.length) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setLit((i) => Math.min(i + 1, found.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setLit((i) => Math.max(i - 1, 0))
            }
          }}
          className="h-full min-w-px flex-1 bg-transparent text-base text-ink outline-none placeholder:text-[var(--ink-3)]"
        />
      </label>
      {trouble && (
        <span role="alert" className="px-3 pb-3 text-sm text-danger">
          {trouble}
        </span>
      )}
      {found.length > 0 && (
        <div role="listbox" data-testid="blocker-found" data-menu className="flex flex-col border-t border-line py-1">
          {found.map((f, i) => (
            <button
              key={f.id}
              type="button"
              role="option"
              aria-selected={i === lit}
              onMouseEnter={() => setLit(i)}
              onClick={() => onPick(f)}
              className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
              style={{ height: 'var(--row-h)', background: i === lit ? 'var(--hover)' : 'transparent' }}
            >
              <span className="w-20 shrink-0 font-mono text-sm tabular-nums text-ink-3">
                {f.key}-{f.number}
              </span>
              <span className="min-w-px flex-1 truncate">{f.title}</span>
            </button>
          ))}
        </div>
      )}
      {text.trim().length > 0 && found.length === 0 && <span className="px-3 pb-3 text-sm text-ink-3">{W.noTaskFound}</span>}
    </form>
  )
}

/**
 * Blocked by and Blocks, a part each, and neither while there is nothing in
 * it. Blocks is read here and changed on the other task's screen, whose
 * edit it is.
 */
export function Blockers({
  taskId,
  blockedBy,
  blocks,
  canWrite,
  onChange,
}: {
  taskId: string
  blockedBy: Related[]
  blocks: Related[]
  canWrite: boolean
  onChange: (next: Related[]) => void
}) {
  async function remove(b: Related) {
    const before = blockedBy
    onChange(before.filter((x) => x.id !== b.id))
    try {
      await api(`/tasks/${taskId}/blocked-by/${b.id}`, { method: 'DELETE' })
    } catch {
      onChange(before)
    }
  }

  /* By the shell's door: over the conversation this task is over, or in its project. */
  const doors = useContext(PersonDoorsContext)
  const open = (r: Related) => {
    numbered([{ id: r.id, number: r.number }], r.project_id, 'task')
    doors?.openTask(r.project_id, r.id)
  }

  const row = (r: Related, removable: boolean) => (
    <div key={r.id} data-related={r.id} className={PART_ROW}>
      <Dot icon={r.list_icon} color={r.list_color} />
      <button
        type="button"
        data-open-related
        onClick={() => open(r)}
        className="flex min-w-px flex-1 items-center gap-3 text-left text-base"
        style={{ color: r.completed_at ? 'var(--ink-3)' : 'var(--ink)' }}
      >
        <span className="shrink-0 font-mono text-sm tabular-nums text-ink-3">{handle(r)}</span>
        <span className="min-w-px flex-1 truncate">{r.title}</span>
      </button>
      {removable && (
        <button
          type="button"
          data-remove-blocker
          aria-label={W.removeBlocker(handle(r))}
          onClick={() => void remove(r)}
          className="flex size-6 shrink-0 items-center justify-center rounded-[var(--r-row)] text-ink-3 mouse:hover:bg-[var(--hover)] mouse:hover:text-ink"
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  )

  if (blockedBy.length === 0 && blocks.length === 0) return null
  return (
    <div data-testid="blockers" className="flex shrink-0 flex-col gap-6">
      {blockedBy.length > 0 && (
        <Part title={W.blockedBy} count={String(blockedBy.length)}>
          <div>{blockedBy.map((b) => row(b, canWrite))}</div>
        </Part>
      )}
      {blocks.length > 0 && (
        <Part title={W.blocks} count={String(blocks.length)}>
          <div>{blocks.map((b) => row(b, false))}</div>
        </Part>
      )}
    </div>
  )
}
