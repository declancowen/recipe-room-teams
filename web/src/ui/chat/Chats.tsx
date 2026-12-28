import { useRef, useState } from 'react'
import { SAYS } from '../../data/words.js'
import { api } from '../../data/api.js'
import { APP } from '../../words/app.js'
import { CHATS as W } from '../../words/chats.js'
import { CreateButton } from '../Create.jsx'
import { Icon } from '../glyphs.jsx'
import { RecordTable } from '../RecordTable.jsx'
import { Avatar, EmptyState, PageHead, ROW_CONTROL, Segments } from '../kit.jsx'
import { levelOf, roomCount, roomName, type Room } from '../Sidebar.jsx'
import { SCHEDULED as WS } from '../../words/scheduled.js'
import { useScheduled } from '../../data/scheduled.js'
import { ScheduledRow, unsentWhy } from './scheduledRows.jsx'

/** Whether the list shows only rooms with something new — on this device. */
const ONLY_KEY = 'tracker:chats-unread-only'

/**
 * Every room this person is in — project channels, channels outside every
 * project, direct and group conversations — on a page of its own at
 * `/:ws/chat`, the way the Projects screen is every project. Its heading in
 * the column is the way here, as Projects' is; on a phone it is the Chat
 * tab. At its foot, in a section of their own, the direct conversations
 * whose other people have left: kept to be read, opened read-only as they
 * always were, and no longer places in the list. `docs/specs/sidebar.md`,
 * "The Chats page".
 *
 * Drawn from the rooms the app already holds, so it opens whole: there is
 * nothing here the column did not already have.
 */
export function Chats({
  rooms,
  left,
  loaded,
  onOpen,
  onNear,
  onNew,
}: {
  /** The rooms the column lists, those put away under "more" included. */
  rooms: Room[]
  /** The direct conversations with people who left. */
  left: Room[]
  loaded: boolean
  onOpen: (id: string) => void
  /** The pointer on a row: its room read ahead, as the column's are. */
  onNear?: ((id: string) => void) | undefined
  onNew: () => void
}) {
  const scheduled = useScheduled()
  /*
   * Only the rooms with something new in them.
   * Kept on this device. Which rooms is decided when the list opens or the
   * filter is turned on, and a room read meanwhile stays where it is until
   * the list is opened again: a row going from under the pointer is the
   * list moving under it. A room that becomes unread joins it, though not
   * while the pointer is on the list.
   */
  const [only, setOnlyNow] = useState(() => {
    try {
      return localStorage.getItem(ONLY_KEY) === '1'
    } catch {
      return false
    }
  })
  const kept = useRef(new Set<string>())
  const hovering = useRef(false)
  const [, setLeft] = useState(0)
  const setOnly = (to: boolean) => {
    kept.current = new Set()
    setOnlyNow(to)
    try {
      localStorage.setItem(ONLY_KEY, to ? '1' : '0')
    } catch {
      /* Storage refused: the filter lasts as long as the page. */
    }
  }
  /*
   * Read on the screen before the server has it: each room's count as it
   * stood when Mark all as read was pressed, drawn as nothing until the
   * room's count is something else — the server's nought, or a message
   * arriving after.
   */
  const [cleared, setCleared] = useState(new Map<string, string>())
  const countKey = (r: Room) => `${r.unread ?? 0}|${r.mentions ?? 0}`
  const unread = (r: Room) => Number(r.unread ?? 0) > 0 && cleared.get(r.id) !== countKey(r)
  if (only && !hovering.current) for (const r of rooms) if (unread(r)) kept.current.add(r.id)
  const shown = only ? rooms.filter((r) => kept.current.has(r.id)) : rooms
  const waiting = rooms.filter(unread)
  const readAll = () => {
    if (waiting.length === 0) return
    setCleared((had) => new Map([...had, ...waiting.map((r) => [r.id, countKey(r)] as const)]))
    void api('/conversations/read', { method: 'POST', body: JSON.stringify({ ids: waiting.slice(0, 500).map((r) => r.id) }) }).catch(() =>
      setCleared(new Map()),
    )
  }
  const all = rooms.length + left.length
  return (
    <div data-foot className="h-full overflow-y-auto px-[var(--gutter)] pb-[var(--gutter)] sm:[scrollbar-gutter:stable]!">
      <div data-chats-page className="mx-auto flex min-h-full w-full max-w-[1160px] flex-col gap-4">
        <PageHead
          title={W.head}
          under={
            <span className="truncate">
              {loaded ? [W.nChats(all), ...(waiting.length > 0 ? [W.nUnread(waiting.length)] : [])].join(' · ') : '\u00a0'}
            </span>
          }
          action={<CreateButton label={W.start} testId="chat-list-new" onClick={onNew} />}
        />
        <div className="flex min-h-8 items-center gap-2">
          <Segments
            items={[
              { key: 'all', label: APP.allNotes, testId: 'chats-all' },
              { key: 'unread', label: W.unread, testId: 'chats-unread-only', attrs: { 'aria-pressed': String(only) } },
            ]}
            value={only ? 'unread' : 'all'}
            onPick={(k) => setOnly(k === 'unread')}
          />
          {waiting.length > 0 && (
            <button type="button" data-testid="chats-read-all" onClick={readAll} className={`${ROW_CONTROL} ml-auto`}>
              <Icon name="check" size={14} />
              {W.markAllRead}
            </button>
          )}
        </div>
        {/* What you scheduled, everywhere.
            Only when there is one; where one that could not go waits. */}
        {scheduled.length > 0 && (
          <section data-scheduled-chats className="flex shrink-0 flex-col gap-2">
            <GroupHead said={WS.heading} count={scheduled.length} />
            <RecordTable>
              {scheduled.map((s) => {
                const r = [...rooms, ...left].find((x) => x.id === s.conversation_id)
                return (
                  <div key={s.id} className="px-1 py-1">
                    <ScheduledRow
                      s={s}
                      projectId={r?.project_id ?? null}
                      people={[]}
                      where={r ? roomName(r) : WS.goneRoom}
                      {...(r ? { onOpen: () => onOpen(r.id) } : {})}
                    />
                    {s.unsent && <p className="pr-4 pb-2 pl-9 text-sm text-ink-3">{unsentWhy(s)}</p>}
                  </div>
                )
              })}
            </RecordTable>
          </section>
        )}
        {loaded && all === 0 && <EmptyState art="talk" title={SAYS.noConversations} />}
        {loaded && only && rooms.length > 0 && shown.length === 0 && <EmptyState art="talk" title={W.noUnread} />}
        {shown.length > 0 && (
          <div
            onPointerEnter={() => (hovering.current = true)}
            onPointerLeave={() => {
              hovering.current = false
              setLeft((n) => n + 1)
            }}
          >
            <RecordTable>
              {shown.map((r) => (
                <ChatRow key={r.id} r={r} onOpen={onOpen} onNear={onNear} read={cleared.get(r.id) === countKey(r)} />
              ))}
            </RecordTable>
          </div>
        )}
        {!only && left.length > 0 && (
          <section data-left-chats className="mt-2 flex shrink-0 flex-col gap-2">
            <GroupHead said={W.left} count={left.length} about={W.leftAbout} />
            <RecordTable>
              {left.map((r) => (
                <ChatRow key={r.id} r={r} onOpen={onOpen} onNear={onNear} gone />
              ))}
            </RecordTable>
          </section>
        )}
      </div>
    </div>
  )
}

/** A part of the list: its name, how many, and what it is where the name does not say. */
function GroupHead({ said, count, about }: { said: string; count: number; about?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        {said}
        <span className="font-medium tabular-nums text-ink-3">{count}</span>
      </h2>
      {about && <p className="text-sm text-ink-3">{about}</p>}
    </div>
  )
}

/** One room: its face, its name, and what is waiting in it. */
function ChatRow({
  r,
  onOpen,
  onNear,
  gone = false,
  read = false,
}: {
  r: Room
  onOpen: (id: string) => void
  onNear?: ((id: string) => void) | undefined
  gone?: boolean
  /** Marked read here, before the server's count says so. */
  read?: boolean
}) {
  const n = read ? { count: 0, quiet: 0, fresh: false, urgent: false } : roomCount(r)
  const channel = r.channel ?? Boolean(r.project_id)
  return (
    <button
      data-row
      {...(gone ? { 'data-left-row': roomName(r) } : { 'data-chat-row': roomName(r) })}
      onClick={() => onOpen(r.id)}
      onPointerEnter={onNear ? () => onNear(r.id) : undefined}
      className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left"
    >
      {channel ? (
        <span className="flex size-[26px] shrink-0 items-center justify-center text-ink-3">
          <Icon name="hash" size={16} />
        </span>
      ) : (
        /* Quieter for somebody who has gone, as an archived project's mark
           is on the Projects screen; and no presence, since they are not
           anywhere. */
        <span className={`flex shrink-0 ${gone ? 'opacity-60' : ''}`}>
          <Avatar
            name={r.others ?? W.direct}
            size={26}
            {...(r.other_id ? { id: r.other_id } : {})}
            url={r.other_avatar_url ?? null}
            {...(!gone && r.other_presence ? { presence: r.other_presence } : {})}
          />
        </span>
      )}
      <span
        className={`min-w-px flex-1 truncate text-base ${n.fresh && !gone ? 'font-semibold' : 'font-medium'}`}
        style={{ color: gone || levelOf(r) === 'none' ? 'var(--ink-2)' : 'var(--ink)' }}
      >
        {roomName(r)}
      </span>
      {/* A turned-down room's unread, grey and lighter, as the column draws
          it. Nothing on a room with people
          who left: nothing in it asks anything of anybody. */}
      {!gone && (n.count > 0 || n.quiet > 0) && (
        <span
          data-room-count
          data-quiet={n.count === 0 || undefined}
          className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-2 text-xs tabular-nums ${n.count > 0 ? 'font-semibold' : 'font-medium'}`}
          style={{
            background: n.urgent ? 'var(--danger)' : 'var(--track)',
            color: n.urgent ? 'var(--on-danger)' : n.count > 0 ? 'var(--ink-2)' : 'var(--ink-3)',
          }}
        >
          {n.count || n.quiet}
        </span>
      )}
    </button>
  )
}
