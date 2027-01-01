import { AgentMessagesThing } from './agentMessages.jsx'
import { roomThing } from '../data/agentMessages.js'
import { useEffect, useLayoutEffect, useState } from 'react'
import { BAR, SAYS } from '../data/words.js'
import { CHAT as W } from '../words/chat.js'
import { Icon } from './glyphs.jsx'
import { Avatar, Badge, Find, Popover, Resizer, ToolHead, Toolbar } from './kit.jsx'
import { Made } from './kit/lists.jsx'
import { PersonFace } from './PersonCard.jsx'
import { RoomNotify, asChannelName } from './Channels.jsx'

import { roomCount, roomName, type Room as Conversation } from './Sidebar.jsx'
import { LABEL } from '../data/tools.js'
import { ThreadPane } from './chat/thread.jsx'
import { FirstAndMore, GHOST, Round } from './chat/roomPeople.jsx'
import { roomView } from './chat/roomView.jsx'
import { useRoomTools } from './chat/useRoomTools.jsx'
import { useRoomHistory } from './chat/useRoomHistory.js'
import { SharedPane, readShared, sharedReady } from './chat/sharedPane.jsx'
import { type SharedKind } from '../data/route.js'
import type { SharedInRoom } from '@tracker/shared-schema'
import { type Message } from './chat/lines.jsx'
import { ROOM_KEEPS, THREAD_MAX, THREAD_MIN, THREAD_W, setThreadWidth, threadDragging, useThreadWidth } from './chat/threadWidth.js'

/**
 * Chat around the work.
 *
 * A project has one channel by default; extra ones are made inside it and do
 * not live apart from it. A room for a few people is a different room on the
 * same project rather than the same room with a filter — a filter is
 * something somebody forgets, and the people left out never find out.
 */
export type ChatProps = {
  /**
   * A message to open the room at, from its address — found in search:
   * read back to it and lit, a reply in its thread.
   */
  at?: { id: string; thread: string | null } | undefined
  /** Who is reading, so the line counts what they have not said themselves. */
  meId?: string | undefined
  /** Inside a project: its rooms, with a switcher. */
  projectId?: string
  /** From the sidebar: one room, already chosen. */
  conversationId?: string
  /**
   * Every room this person is in, if the caller already has it.
   *
   * The sidebar fetches this list on every load of the app, and this screen
   * used to fetch it again — the same query, the slowest one in the product,
   * run twice to open one room. Given it, nothing is asked for.
   */
  all?: Conversation[] | undefined
  /* `channel.create` and `channel.delete` on this project. Both default to
     off: this screen is also reached from the sidebar, where there is no
     project to hold either, and a button that appears by default is a button
     somebody presses and is refused. */
  canMake?: boolean
  canDelete?: boolean
  /** `task.create` on this project, for Make a task on a message. */
  canMakeTask?: boolean
  /** `content.edit.said` here: deleting what somebody else said in a
      project's room — `docs/specs/message-edit.md`. */
  canDeleteSaid?: boolean
  /** A room renamed, its people changed or thrown away: the list that the
      sidebar draws is the caller's, so the caller asks again. */
  onRoomsChanged?: (() => Promise<void>) | undefined
  /** The room on screen was thrown away. */
  onRoomGone?: (() => void) | undefined
  /** The room of this project the address names — `/:ws/:project/messages/:room`. */
  open?: string | undefined
  /**
   * The room on the screen changed: pressed (a step in the history), or
   * settled on because the address named none (`settle`, which replaces it).
   * The address is what the sidebar lights its row from.
   */
  onRoom?: ((id: string, how?: 'settle') => void) | undefined
  /** On a phone, where the app's bar steps aside in a room: back to the
      rooms, from the room's own head. */
  onBack?: (() => void) | undefined
  /** Beside the work: what ends the room's
      head in place of its own controls — Open in Chat and Close. */
  ends?: React.ReactNode
  /** What was shared in the room, open beside it at this tab — from the
      address. */
  shared?: SharedKind | undefined
  /** Opened at a tab, or closed with null: a step in the address. Absent,
      the room has no way to it. */
  onShared?: ((kind: SharedKind | null, roomId: string) => void) | undefined
}

export function Chat({
  projectId,
  conversationId,
  all,
  meId,
  canMake = false,
  canDelete = false,
  canMakeTask = false,
  canDeleteSaid = false,
  onRoomsChanged,
  onRoomGone,
  open,
  onRoom,
  onBack,
  at,
  ends,
  shared: sharedAsked,
  onShared,
}: ChatProps) {
  const {
    setFetched,
    messages,
    setMessages,
    ready,
    listedSelf,
    thread,
    setThread,
    field,
    phone,
    members,
    few,
    setMembersBeat,
    bottom,
    sheet,
    back,
    setBack,
    fetching,
    atBottom,
    keep,
    mark,
    column,
    pinning,
    rooms,
    roomId,
    setRoomId,
    readsAsked,
    readDrawn,
    unreadHeld,
    heard,
    load,
    older,
    ahead,
    place,
    newer,
    toPresent,
    pin,
    beat,
    setBeat,
    typists,
    working,
    runs,
    sayTyping,
  } = useRoomHistory({ projectId, conversationId, all, meId, open, onRoom })
  const {
    room,
    alone,
    group,
    refreshRooms,
    newCount,
    firstNew,
    attach,
    send,
    delivery,
    head,
    shutThread,
    paneHead,
    openThread,
    words,
    setWords,
    asked,
    hits,
    hitsNext,
    moreHits,
    reach,
    jumpToDay,
    toRecent,
    frame,
    beside,
    react,
    markUnread,
    made,
    canPromote,
    promote,
    edit,
    remove,
    mayDeleteSaid,
    newChannel,
    people,
    settings,
  } = useRoomTools({
    projectId,
    conversationId,
    meId,
    onRoomsChanged,
    onRoomGone,
    at,
    canMake,
    canDelete,
    canMakeTask,
    canDeleteSaid,
    setFetched,
    messages,
    setMessages,
    ready,
    thread,
    setThread,
    field,
    members,
    few,
    setMembersBeat,
    sheet,
    back,
    setBack,
    fetching,
    atBottom,
    keep,
    mark,
    pinning,
    rooms,
    roomId,
    setRoomId,
    readsAsked,
    readDrawn,
    unreadHeld,
    heard,
    load,
    ahead,
    place,
    toPresent,
    pin,
    setBeat,
  })

  /* Match the history's native track without making the composer scroll
     or clipping the mention and task menus that open above its line. */
  useLayoutEffect(() => {
    const history = sheet.current
    const host = frame.current
    if (!room || !history || !host) return
    const measure = () => host.style.setProperty('--room-track', `${history.offsetWidth - history.clientWidth}px`)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(history)
    return () => watch.disconnect()
  }, [room, frame, sheet])

  /*
   * What was shared in the room, where a thread would stand — beside the
   * room, or over it where there is no beside. One of the two at a time: a
   * thread opened closes it, and it opened closes the thread.
   */
  const shared = sharedAsked && onShared && room && roomId && !ends ? sharedAsked : undefined
  /*
   * The panel on its way shut, beside the room: kept on the screen for the
   * fifth of a second it takes to slide away, as a thread is, and the room
   * widens once it has gone.
   *
   * Worked out while drawing, not in an effect after it: from an effect
   * there was one frame with neither the panel nor its leaving, the room
   * drawn wide and then narrow again — every picture in it laid out twice.
   */
  type Open = { kind: NonNullable<typeof shared>; room: string }
  const live: Open | null = shared && roomId ? { kind: shared, room: roomId } : null
  const [seenShared, setSeenShared] = useState<Open | null>(live)
  const [sharedLeaving, setSharedLeaving] = useState<Open | null>(null)
  if (seenShared?.kind !== live?.kind || seenShared?.room !== live?.room) {
    setSeenShared(live)
    if (live) setSharedLeaving(null)
    else if (seenShared && seenShared.room === roomId && !paneHead && matchMedia('(prefers-reduced-motion: no-preference)').matches)
      setSharedLeaving(seenShared)
  }
  useEffect(() => {
    if (!sharedLeaving) return
    const t = setTimeout(() => setSharedLeaving(null), 200)
    return () => clearTimeout(t)
  }, [sharedLeaving])
  const sharedShown = shared ?? (sharedLeaving && sharedLeaving.room === roomId ? sharedLeaving.kind : undefined)
  // biome-ignore lint/correctness/useExhaustiveDependencies: a thread opening is what closes it, nothing else
  useEffect(() => {
    if (thread && shared && roomId) onShared?.(null, roomId)
  }, [thread])
  // biome-ignore lint/correctness/useExhaustiveDependencies: it opening is what closes the thread, nothing else
  useEffect(() => {
    if (shared) setThread(null)
  }, [shared])
  /* A row pressed: the room opened at its message. Beside the room the
     list stays, to press the next one; over it, or for a reply, whose
     thread takes the place, it goes. */
  const fromShared = (it: SharedInRoom) => {
    if (!roomId) return
    if (!beside || it.parent_id) onShared?.(null, roomId)
    void reach({ id: it.message_id, parent_id: it.parent_id } as Message)
  }
  /* The way to it, among the room's controls — read ahead under the
     pointer, and the press waits for the first page, up to 400 ms, so it
     opens with its list. */
  const sharedButton = () =>
    onShared &&
    roomId &&
    !ends && (
      <button
        type="button"
        data-testid="open-shared"
        aria-label={W.shared}
        title={W.shared}
        aria-pressed={Boolean(shared)}
        onPointerEnter={() => void readShared(roomId, shared ?? 'media').catch(() => {})}
        onClick={() => (shared ? onShared(null, roomId) : void sharedReady(roomId, 'media').then(() => onShared('media', roomId)))}
        className={GHOST}
      >
        <Icon name="image" size={16} />
      </button>
    )

  /*
   * The room's head, one for every way in — `docs/specs/room-people.md`.
   *
   * The room is the title: `# launch` or the person, then who is in it, and
   * its controls at the end. From the sidebar it stands on the bar across
   * the sheet; inside a project on the tool's own row, with New chat last.
   */
  const inProject = !conversationId
  /* A channel's `#` and name; a group's name is all of its people, and on a
     phone that is the first of them and how many more. Inside a project the
     name is the channel's alone: the project is the screen it is on. */
  const channel = room ? (room.channel ?? Boolean(room.project_id)) : false
  const name = room && (
    <>
      {channel && <Icon name="hash" size={16} className="shrink-0 text-ink-3" />}
      <span
        data-room-title
        className={`min-w-px ${group && phone ? 'flex' : 'truncate'} text-lg font-semibold text-ink`}
        style={{ letterSpacing: 'var(--track-title)' }}
      >
        {group && phone ? (
          <FirstAndMore names={(room.others ?? '').split(', ')} />
        ) : inProject ? (
          asChannelName(room.name ?? 'main')
        ) : (
          roomName(room)
        )}
      </span>
    </>
  )
  /*
   * With more than one channel the name is the way to the others: pressed,
   * it lists them, each with what is waiting in it, and beside the name is
   * what is waiting in the rest of them — the Chat tab counts every channel
   * of the project, and this is where that number is explained. The one
   * being read is zero whatever the last fetch said, as in the sidebar.
   */
  const waiting = (r: Conversation) => (r.id === roomId ? 0 : roomCount(r).count)
  const face = 'flex h-7 max-w-full min-w-px items-center gap-1 rounded-[var(--r-row)] px-2 max-sm:h-9'
  const Title = inProject ? 'h2' : 'h1'
  const titled = room && (
    /* The name keeps its room: the words after the faces go first. */
    <Title className="flex min-w-px items-center [&>*]:min-w-px [&>*]:shrink">
      {inProject && rooms.length > 1 ? (
        <Popover
          shape="bare"
          inline
          width={240}
          sheet={false}
          testId="room-switch"
          label={
            <span data-control className={`${face} transition-colors mouse:hover:bg-[var(--hover)] in-aria-expanded:bg-track`}>
              {name}
              <Icon name="chevron" size={12} className="shrink-0 text-ink-3" />
              <Badge count={rooms.reduce((n, r) => n + waiting(r), 0)} />
            </span>
          }
        >
          {(close) => (
            <div role="menu" data-menu aria-label={LABEL.messages} className="max-h-[50dvh] overflow-y-auto py-1">
              {rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={r.id === roomId}
                  data-row
                  data-room={asChannelName(r.name ?? 'main')}
                  onClick={() => {
                    close()
                    setRoomId(r.id)
                    setThread(null)
                  }}
                  className="flex w-full items-center gap-2 px-3 text-left text-base text-ink"
                  style={{ height: 'var(--row-h)' }}
                >
                  <Icon name="hash" size={14} className="shrink-0 text-ink-3" />
                  <span className="min-w-px flex-1 truncate">{asChannelName(r.name ?? 'main')}</span>
                  <Badge count={waiting(r)} />
                  {r.id === roomId && <Icon name="check" size={14} className="shrink-0 text-ink-2" />}
                </button>
              ))}
            </div>
          )}
        </Popover>
      ) : alone && conversationId ? (
        <PersonFace actorId={room.other_id ?? ''} name={room.others ?? ''} meId={meId}>
          <span data-dm-head className={`${face} gap-2 transition-colors mouse:hover:bg-[var(--hover)]`}>
            <Avatar
              name={room.others ?? 'Direct'}
              id={room.other_id ?? ''}
              url={members.find((x) => x.actor_id === room.other_id)?.avatar_url ?? null}
              size={22}
              {...(room.other_presence ? { presence: room.other_presence } : {})}
            />
            <span className="truncate text-lg font-semibold text-ink" style={{ letterSpacing: 'var(--track-title)' }}>
              {room.others}
            </span>
          </span>
        </PersonFace>
      ) : (
        <span className={face}>{name}</span>
      )}
    </Title>
  )
  /* Find, what was shared, how loud it is, and its settings: one quiet
     group, and the field opens leftwards, so none of the others moves.
     A project's channels end with the way to another one. */
  const controls = (
    <span data-room-controls className="ml-auto flex shrink-0 items-center gap-0.5 pl-2">
      {room &&
        (ends ?? (
          <>
            <Find value={words} onChange={setWords} label={inProject ? W.findInChannel : W.findInConversation} testId="find-room" quiet />
            {sharedButton()}
            <RoomNotify room={room} onChanged={refreshRooms} />
            {!alone && settings}
          </>
        ))}
      {newChannel && (
        <>
          {!phone && <span aria-hidden className="mx-2 h-5 w-px bg-line" />}
          <Made>{newChannel}</Made>
        </>
      )}
    </span>
  )
  /* A thread or what was shared over the room on a narrow window: the
     room's head goes with the room. */
  const covered = Boolean(head || shared) && !beside
  /* Inside a project the controls stay on the tool row when a phone
     puts the name and people on a second row. Keep the controls mounted
     across rotation so a half-written channel keeps its name and people. */
  const split = inProject && phone
  const headRow = (
    <div data-room-head={split ? undefined : ''} className={split ? 'contents' : 'flex min-w-px flex-1 items-center'}>
      {!split && titled}
      {!phone && people}
      {(!split || !covered) && controls}
    </div>
  )

  return (
    <AgentMessagesThing.Provider value={roomId ? roomThing(roomId) : null}>
      {/* On a phone the row under the project's name is the tab menu and the
          room's controls, and its name and people are a row under it. */}
      {inProject && <ToolHead title={LABEL.messages ?? ''}>{headRow}</ToolHead>}
      {split && (
        <div
          className={`-mx-[var(--gutter)] flex h-11 shrink-0 items-center border-b border-line px-[calc(var(--gutter)-8px)] ${covered ? 'hidden' : ''}`}
        >
          <div data-room-head className="flex min-w-px flex-1 items-center">
            {titled}
            <span aria-hidden className="flex-1" />
            {people}
          </div>
        </div>
      )}
      {/* The frame owns the available room, including any thread beside it.
          Its messages and composer keep their reading width in its centre. */}
      <div data-chat-frame ref={frame} className={`flex w-full ${inProject ? 'min-h-0 flex-1' : 'h-full'}`}>
        {/* The room. Kept, not unmounted, while a thread is over it on a narrow
        screen — coming back is to where it was read to. */}
        <div className={`min-w-px flex-1 flex-col ${covered ? 'hidden' : 'flex'}`}>
          {conversationId && room && (
            <Toolbar>
              {onBack && (
                <button
                  type="button"
                  aria-label={W.back}
                  data-testid="room-back"
                  onClick={onBack}
                  className="flex shrink-0 transition-transform active:scale-[0.94]"
                >
                  <Round icon="chevL" />
                </button>
              )}
              {headRow}
            </Toolbar>
          )}

          {/*
          Who is in the room, said out loud, on its own line under the head
          when the room was opened from the sidebar on a phone: the head
          there has the width for the name alone.

          It was never said anywhere: a channel for four people out of nine
          looked exactly like one for all nine, and the only way to find out
          was to say something in it and see who answered. Its height is
          reserved and filled when the names arrive.
        */}
          {conversationId && room && !alone && phone && <div className="flex h-11 shrink-0 items-center">{people}</div>}

          {(all ? true : listedSelf) && !room && <p className="text-base text-ink-2">{SAYS.noChannelHere}</p>}

          {roomView({
            meId,
            messages,
            ready,
            thread,
            field,
            members,
            bottom,
            sheet,
            atBottom,
            column,
            pinning,
            roomId,
            load,
            older,
            ahead,
            newer,
            toPresent,
            room,
            newCount,
            firstNew,
            attach,
            send,
            delivery,
            openThread,
            asked,
            hits,
            hitsNext,
            moreHits,
            reach,
            jumpToDay,
            toRecent,
            react,
            markUnread,
            made,
            canPromote,
            promote,
            edit,
            remove,
            mayDeleteSaid,
            typists,
            working,
            runs,
            sayTyping,
          })}
        </div>
        {sharedShown && !paneHead && room && roomId && (
          <Beside on={beside} shutting={!shared} frame={frame}>
            <SharedPane
              key={roomId}
              roomId={roomId}
              roomName={(room.channel ?? Boolean(room.project_id)) ? `#${roomName(room)}` : roomName(room)}
              kind={sharedShown}
              beside={beside}
              onKind={(k) => onShared?.(k, roomId)}
              onClose={() => onShared?.(null, roomId)}
              onReach={fromShared}
            />
          </Beside>
        )}
        {paneHead && room && roomId && (
          <Beside on={beside} shutting={!head} frame={frame}>
            <ThreadPane
              roomId={roomId}
              head={paneHead}
              roomName={room.name ?? room.others ?? ''}
              meId={meId}
              people={members}
              projectId={room.project_id ?? null}
              beat={beat}
              beside={beside}
              onClose={shutThread}
              onSent={() => void load()}
              onReact={react}
              onUnread={markUnread}
              onPromote={canPromote ? promote : undefined}
              made={made}
              mayDelete={mayDeleteSaid}
              onEdit={edit}
              onDelete={remove}
              typists={typists}
              working={working}
              runs={runs}
              onTyping={() => sayTyping(paneHead.id)}
              alsoTo={(room.channel ?? Boolean(room.project_id)) ? `#${roomName(room)}` : roomName(room)}
              atButton={!alone}
              otherId={alone ? (room.other_id ?? null) : null}
              onAlso={{
                put: (m) => setMessages((had) => [...had, m].sort((a, b) => a.created_at.localeCompare(b.created_at))),
                drop: (id) => setMessages((had) => had.filter((m) => m.id !== id)),
              }}
            />
          </Beside>
        )}
      </div>
    </AgentMessagesThing.Provider>
  )
}

/*
 * The thread, or what was shared, beside the room: laid out at its width
 * at once, sliding a little in from the right and fading up as the room
 * stays anchored, and back out the way it came — transform and
 * opacity only, so nothing in the room is laid out more than once. Over
 * the room on a narrow window it is simply there. `docs/specs/chat-threads.md`.
 */
function Beside({
  on,
  shutting,
  frame,
  children,
}: {
  on: boolean
  shutting: boolean
  /** The room and the thread together, whose room is measured to say how wide the thread may go. */
  frame: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}) {
  const width = useThreadWidth()
  if (!on) return shutting ? null : <>{children}</>
  /* As wide as the reader drags it, while the room beside keeps its line:
     past that the thread would go over the room under the hand. */
  const widest = () => {
    const host = frame.current?.parentElement
    if (!host) return THREAD_MAX
    const pad = getComputedStyle(host)
    return host.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - ROOM_KEEPS
  }
  return (
    /* The gap is a child and not padding: a box with padding cannot fold
       below its padding, so the pane stopped twenty-four pixels short of
       nothing and the room jumped that much when it went. */
    <div data-thread-shutting={shutting || undefined} className="thread-beside flex shrink-0 overflow-hidden">
      <div aria-hidden className="w-6 shrink-0" />
      <div className="thread-pane relative flex shrink-0">
        {/* On the thread's left edge, half over the gap: the thread grows
            into the room, so a drag left widens it. Double-click puts it
            back to 360. */}
        <Resizer
          side="left"
          label={BAR.threadWidth}
          width={width}
          onChange={(n) => setThreadWidth(Math.min(n, widest()))}
          onReset={() => setThreadWidth(THREAD_W)}
          onGrab={() => threadDragging(true)}
          onDone={() => threadDragging(false)}
          min={THREAD_MIN}
          max={THREAD_MAX}
        />
        {children}
      </div>
    </div>
  )
}
