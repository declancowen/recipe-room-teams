import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ACTS, FACTS, MORE, PLACES } from '../../data/words.js'
import { TASKS as W } from '../../words/tasks.js'
import { CALENDAR } from '../../words/calendar.js'
import { DOCS } from '../../words/docs.js'
import { KIT } from '../../words/kit.js'
import {
  type Label,
  type Placed,
  usePhone,
  useWide,
  Choice,
  Toggle,
  Hairline,
  Popover,
  ROW_CONTROL,
  ROW_WORD,
  RowPick,
  Avatar,
  Over,
  inWindow,
  Fluid,
  findField,
  tintNumber,
} from '../kit.jsx'
import { Dot } from '../kit/marks.jsx'
import { Icon } from '../glyphs.jsx'
import { Glass } from '../Glass.jsx'
import { daysAfter } from '../../data/calendar.js'
import { onASharedBoard } from '../../data/sharedBoard.js'

/* ------------------------------------------------------------- the view */

/** What a row can carry beside its title. */
/**
 * Whether a date is close enough to be worth a column on a phone.
 *
 * Overdue, or inside a week. Further off than that and it is a fact about
 * the task rather than something about today.
 */
export function soon(due: string | null, today: string): boolean {
  if (!due) return false
  return due <= daysAfter(today, 7)
}

/*
 * What a project with no tasks says.
 *
 * Beside the screen rather than in `words.ts`, which is where `MyTasks`
 * keeps its four — these are a paragraph about one screen rather than a
 * label reused across the product. The one cost is that they are not
 * translated, which is true of every empty state here and is its own
 * backlog line rather than something to fix in passing.
 */
export const EMPTY_TASKS = {
  title: W.noTasks,
  body: W.noTasksBody,
}

export type Shows = {
  id: boolean
  due: boolean
  who: boolean
  /** Which stretch of dates it is in. */
  cycle: boolean
  /** When it was written and when it last moved. */
  dates: boolean
  /** How long it has sat where it is — the `5d` on a card. */
  age: boolean
  priority: boolean
  labels: boolean
  /** The task's first picture at the head of its card — the board only. */
  pictures: boolean
  /** The start of its description, under the title. */
  excerpt: boolean
  /** A line under the title while an agent's runner works on the task. */
  agentRun: boolean
  /** The calendar's faint next repeat of a repeating task. */
  repeats: boolean
}
/* The handle is on by default: it is the row's name in a sentence, and a
   name nobody can see is one nobody learns to use. It can be turned off
   like the rest, because in a project where nobody says "STU-41" it is a
   column of noise. */
const SHOWS_DEFAULT: Shows = {
  id: true,
  /*
   * Off until somebody asks, like the cycle beside it.
   *
   * Most tasks have no due date, so the column was mostly blank and the
   * rows it did mark were not marked by it — a date is read off the row
   * when somebody is looking for one, and the rest of the time it is a
   * column of nothing between the title and the face.
   */
  due: false,
  who: true,
  /* Off until somebody asks: a project that does not use cycles should not
     grow a column of nothing. */
  cycle: false,
  /* Off, and only on the board at all. Two dates on forty cards is four
     lines of grey under titles somebody is scanning. */
  dates: false,
  /*
   * On, because how long a card has sat still is what a board is read
   * for — a column where nothing has moved in three weeks is the thing
   * worth noticing, and it is invisible without this.
   *
   * It can be turned off like the rest: on a board that moves every day
   * it is the same small number on every card.
   */
  age: true,
  /* On, because the column is also the way a priority is set from a list and
     a switch nobody finds is a feature nobody has. */
  priority: true,
  labels: true,
  /* Off until somebody asks, and on the board alone: a board of pictures
     is a board of fewer cards, and a row has no room for one. */
  pictures: false,
  /* Off until somebody asks: a line of grey under every title is a
     list half as long on the screen. */
  excerpt: false,
  /* On, on both: a line only while an agent works on the task, which is
     the moment somebody wants to know what it is doing, and nothing the
     rest of the time. */
  agentRun: true,
  repeats: true,
}
/**
 * And what a board starts with, which is not what a list starts with.
 *
 * The two were given one set of defaults because they show the same rows,
 * and they do not read the same way. A list is scanned down a column of
 * titles, where a mostly-empty date column is noise; a card is a small
 * block with room under the title, where a due date is one of the few
 * facts worth putting there. So the board turns `due` on.
 *
 * And it turns `age` off. It was on everywhere on the argument that a
 * column where nothing has moved in three weeks is what a board is read
 * for — true of a board somebody is auditing, and not of the one they
 * work in, where it is the same small number on every card. It is one
 * switch away for the week when that is the question.
 *
 * Everything else is the list's answer: the handle, the assignee, the
 * priority and the labels on; the cycle and the two service dates off.
 */
const SHOWS_BOARD: Shows = { ...SHOWS_DEFAULT, due: true, age: false }
/* A timeline row: its number and who has it, both on. */
const SHOWS_TIMELINE: Shows = { ...SHOWS_BOARD, id: true, who: true }
/* A task on the calendar: who has it, and not its number — a day is a
   seventh of the width. */
export const SHOWS_CALENDAR: Shows = { ...SHOWS_BOARD, id: false, who: true }

const SHOWS_KEY = 'tasks-shows'
export const showsKey = (view: 'list' | 'board' | 'timeline' | 'calendar') => `${SHOWS_KEY}:${view}`
export const FOLDS_KEY = 'tasks-folds'
export const SHUT_KEY = 'board-shut'
export const OPEN_KEY = 'board-open'

/**
 * Which columns somebody has narrowed, per project.
 *
 * A board of seven lists is seven columns competing for the width, and most
 * of the time two of them are the work and the rest are where things came
 * from or went. Narrowed, a column keeps its name and its count and gives
 * the room to the ones being read — the answer to "how many are in Done"
 * without Done taking a seventh of the screen.
 *
 * On this machine and per project, beside the bands and the panel: which
 * columns somebody is not looking at today is not a thing a team has one
 * answer to, and a link somebody sends should not arrive narrowed.
 */
export function readShut(key: string = SHUT_KEY): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown
    return new Set(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Which bands somebody has shut. Nothing, until they shut one. */
export function readFolds(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(FOLDS_KEY) ?? '[]') as unknown
    return new Set(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    // Private window, blocked storage: everything open is a fine answer.
    return new Set()
  }
}

export const PARTS_KEY = 'tasks-parts'

/**
 * Which tasks have their sub-tasks folded away, in one project.
 *
 * `folded` is the answer the View menu gives for the whole list — Expand
 * all or Collapse all — `turned` the bands whose own menu said the other
 * thing since, by `group:key`, and `flipped` the parents somebody has
 * turned away from their band's answer by their own arrow. Each press
 * clears what it covers: the View menu empties both, a band's menu the
 * arrows in that band — a menu asked to make every row one way, and a row
 * it left as it was, is a menu that did half of what it said.
 *
 * On this machine and per project, beside the folded bands: how much of a
 * list somebody wants to read is how they like it drawn, and a link should
 * not arrive with somebody else's parents shut.
 */
export type PartsFold = { folded: boolean; turned: ReadonlySet<string>; flipped: ReadonlySet<string> }

type KeptFold = { folded?: boolean; bands?: string[]; flipped?: string[] }

const allPartsFolds = (): Record<string, KeptFold> => {
  try {
    const raw = JSON.parse(localStorage.getItem(PARTS_KEY) ?? '{}') as unknown
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, KeptFold>) : {}
  } catch {
    return {}
  }
}

const strings = (xs: unknown): Set<string> => new Set(Array.isArray(xs) ? xs.filter((x): x is string => typeof x === 'string') : [])

export function readPartsFold(projectId: string): PartsFold {
  const kept = allPartsFolds()[projectId]
  return { folded: kept?.folded === true, turned: strings(kept?.bands), flipped: strings(kept?.flipped) }
}

/** Kept only when it is not the default, so a project put back is forgotten. */
export function keepPartsFold(projectId: string, fold: PartsFold): void {
  try {
    const all = allPartsFolds()
    if (!fold.folded && fold.turned.size === 0 && fold.flipped.size === 0) delete all[projectId]
    else
      all[projectId] = {
        ...(fold.folded ? { folded: true } : {}),
        ...(fold.turned.size ? { bands: [...fold.turned] } : {}),
        ...(fold.flipped.size ? { flipped: [...fold.flipped] } : {}),
      }
    localStorage.setItem(PARTS_KEY, JSON.stringify(all))
  } catch {
    // Nothing to do and nothing to say: the rows still moved.
  }
}

/**
 * Which fields are drawn, per view.
 *
 * A row and a card are not the same object at two sizes. A row is a strip
 * of columns that line up down a list, and a card is a block somebody
 * scans and drags; what is worth a column on one is four lines of grey on
 * the other — which is why Dates is offered on the board alone. One stored
 * answer meant turning a column on in the list and finding it on every
 * card, and turning it back off where it was wanted.
 *
 * The grouping and the ordering stay shared, because those are in the
 * address and a board and a list are two views of one set of rows. This is
 * not: it is kept on this machine, like how wide somebody's sidebar is.
 */
export function readShows(view: 'list' | 'board' | 'timeline' | 'calendar'): Shows {
  const base = view === 'board' ? SHOWS_BOARD : view === 'timeline' ? SHOWS_TIMELINE : view === 'calendar' ? SHOWS_CALENDAR : SHOWS_DEFAULT
  if (view === 'timeline' || view === 'calendar') {
    try {
      return { ...base, ...(JSON.parse(localStorage.getItem(showsKey(view)) ?? 'null') as Partial<Shows> | null) }
    } catch {
      return base
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(showsKey(view)) ?? 'null') as Partial<Shows> | null
    if (saved) return { ...base, ...saved }
    /* What the one shared answer was, for somebody who had set it before
       the two were told apart. Read once and written back under both
       names by the first change to either. */
    const old = JSON.parse(localStorage.getItem(SHOWS_KEY) ?? '{}') as Partial<Shows>
    return { ...base, ...old }
  } catch {
    // Private window, blocked storage: the default is a fine answer.
    return base
  }
}

/**
 * How the list is being looked at, in one place.
 *
 * It was four controls along the top of the work — a segmented switch, a
 * sort popup, a row of list chips and a count — on a screen the design wants
 * dense.
 *
 * The button says what is on, so a list that is filtered says so without
 * being opened: somebody who left it on "mine" yesterday and cannot find a
 * task today is looking at a product that lied to them quietly.
 */
/**
 * The same menu on both views, carrying only what means something on each.
 *
 * A board is already grouped — its columns are the grouping — and its cards
 * are put where somebody put them, so grouping, ordering and direction have
 * no answer there. Offering them anyway is the fault the project's handbook names about
 * `?view=`: a control that means nothing where it lands is a control that
 * comes back when somebody presses back. So the board is shown the four
 * questions it can answer, and the list keeps all seven.
 *
 * The hidden three are not reset on the way in. They belong to the tasks tab
 * and are waiting in the address for the list, which is where switching to
 * the board and back should leave them.
 */
type ViewProps = {
  /** Which drawing is on the screen. The people view is the board with
      assignees for columns, so it is offered what the board is. */
  on: 'list' | 'board' | 'people' | 'labels' | 'timeline' | 'calendar'
  group: string
  sort: string
  dir: string
  who: string
  /** Which labels narrow it, by id, comma-separated; empty is any. */
  labels: string
  /** The calendar's statuses — which lists' tasks it shows, by id,
      comma-separated; empty is every list. */
  status?: string
  /** The project's people, for "whose" beyond mine. */
  people: { actor_id: string; name: string; avatar_url?: string | null | undefined }[]
  /** Whose "mine" is. */
  meId?: string | undefined
  /** The project's labels, to narrow by. */
  allLabels: Label[]
  /** The lists this project has, for narrowing to one of them. */
  lists: Placed[]
  /** Which one is on, or null for every one of them. */
  list: string | null
  shows: Shows
  onShows: (s: Shows) => void
  onPick: (to: Record<string, string | null>) => void
  /** The calendar shows events alone: what narrows or draws a task is not offered. */
  eventsOnly?: boolean
  /** Whether the list's sub-tasks are drawn under their parents — given on
      the list, and only while some task has them. */
  subtasks?: { value: 'shown' | 'folded'; onPick: (to: 'shown' | 'folded') => void } | undefined
}

/**
 * What a drawing is grouped and ordered by, and what it may be.
 *
 * Asked on the row under the tool's name where there is one, and in the menu
 * where there is not — one list of answers, so neither can offer one the
 * other has lost.
 */
function questions({ on, group }: Pick<ViewProps, 'on' | 'group'>, desk: boolean) {
  /* A board shared to the web is read without sprints or votes. */
  const unread = onASharedBoard() ? new Set(['cycle', 'votes']) : null
  const answered = <T extends { id: string }>(options: T[]): T[] => (unread ? options.filter((o) => !unread.has(o.id)) : options)
  if (on === 'calendar') return { groups: null, sorts: null }
  if (on === 'timeline')
    return {
      groups: null,
      sorts: [
        { id: 'manual', label: W.manual },
        { id: 'due', label: W.dueDate },
        { id: 'start', label: W.startDate },
      ],
    }
  const list = on === 'list'
  /* The project's lists in their order, inside a band or a column of
     something else. Not offered where the bands or columns are the lists:
     it would be the manual order under another name, and the address keeps
     it for the grouping where it means something (`drawnSort`). The sprints
     the same, grouped by sprint. */
  const byStatus = list ? group !== 'list' : desk && (group === 'who' || group === 'label')
  return {
    groups: list
      ? {
          testId: 'view-group',
          said: W.grouping,
          value: group,
          options: answered([
            { id: 'list', label: W.status },
            { id: 'who', label: FACTS.assignee },
            { id: 'priority', label: FACTS.priority },
            { id: 'label', label: W.label },
            { id: 'due', label: W.dueDate },
            { id: 'cycle', label: FACTS.cycle },
          ]),
        }
      : desk
        ? {
            /* What the columns are: the lists, the members or the labels.
               The same answer as the list's grouping, so going between them
               keeps it. */
            testId: 'view-columns',
            said: W.columns,
            value: group === 'who' || group === 'label' ? group : 'list',
            options: [
              { id: 'list', label: W.columnsLists },
              { id: 'who', label: W.columnsMembers },
              { id: 'label', label: W.columnsLabels },
            ],
          }
        : null,
    sorts: answered([
      { id: 'manual', label: W.manual },
      ...(byStatus ? [{ id: 'status', label: W.status }] : []),
      { id: 'priority', label: FACTS.priority },
      { id: 'title', label: W.title },
      { id: 'due', label: W.dueDate },
      ...(list && group === 'cycle' ? [] : [{ id: 'cycle', label: FACTS.cycle }]),
      { id: 'recent', label: W.lastUpdated },
      { id: 'created', label: W.createdOrder },
      /* Most votes first. */
      { id: 'votes', label: W.votesWord },
    ]),
  }
}

/** The same questions on the row under the tool's name: "Sort: Manual". */
export function ViewRow({ on, group, sort, dir, onPick }: Pick<ViewProps, 'on' | 'group' | 'sort' | 'dir' | 'onPick'>) {
  const { groups, sorts } = questions({ on, group }, true)
  return (
    <>
      {groups && <RowPick icon="group" {...groups} onPick={(v) => onPick({ group: v })} />}
      {sorts && (
        <RowPick
          icon="sort"
          said={W.ordering}
          testId="view-sort"
          value={sort}
          options={sorts}
          onPick={(v) => onPick({ sort: v })}
          then={{
            said: W.direction,
            testId: 'view-dir',
            value: dir,
            options: [
              { id: 'asc', label: W.firstToLast },
              { id: 'desc', label: W.lastToFirst },
            ],
            onPick: (v) => onPick({ dir: v }),
          }}
        />
      )}
    </>
  )
}

/** How many questions narrow the tasks shown, of those this surface asks. */
function filtersOn({
  on,
  who,
  labels,
  status,
  list,
  eventsOnly,
}: Pick<ViewProps, 'on' | 'who' | 'labels' | 'status' | 'list' | 'eventsOnly'>): number {
  const tasks = !(on === 'calendar' && eventsOnly)
  return [who !== 'all', tasks && !!labels, tasks && on === 'calendar' && !!status, on === 'list' && list !== null].filter(Boolean).length
}

/**
 * The answers themselves, drawn once for the two places they are shown.
 *
 * In two menus where there is room for two buttons — `filter`, which tasks
 * are shown, and `view`, how they are drawn — and in one where there is not:
 * one body, so neither can offer a control the other has lost.
 */
function ViewAnswers({
  part,
  on,
  group,
  sort,
  dir,
  who,
  labels,
  status = '',
  people,
  meId,
  allLabels,
  lists,
  list,
  shows,
  onShows,
  onPick,
  eventsOnly = false,
  subtasks,
}: ViewProps & { part: 'both' | 'filter' | 'view' }) {
  const filters = part !== 'view'
  const draws = part !== 'filter'
  const statusPicked = new Set(status.split(',').filter(Boolean))
  const picked = new Set(labels ? labels.split(',').filter(Boolean) : [])
  /*
   * A board shared to the web is read without sprints, votes, pictures or
   * the start of a description, so it is not offered what those answer.
   */
  const unread = onASharedBoard() ? new Set<string>(['cycle', 'votes', 'pictures', 'excerpt', 'agentRun']) : null
  const arranging = on === 'list'
  /* The timeline is offered whose, which labels and an order inside its
     bands — no columns and no switches for what a card shows: its rows are
     its lists and a bar is a bar. */
  const timeline = on === 'timeline'
  /* The calendar: whose and which labels, and what a task shows — no
     order, since a day's tasks stand in the order of their first day. */
  const calendar = on === 'calendar'
  /*
   * A phone's list draws the tick, the title and the face, so that is
   * what it offers. Every other switch under "What a row shows" would
   * turn nothing on or off there, which is the fault the Dates switch
   * had — a control that means nothing where it lands. The board keeps
   * them all, because a card draws them at any width.
   */
  const phone = usePhone()
  /* The board's columns can be its members on a desk only. */
  const desk = useWide()
  const { groups, sorts } = questions({ on, group }, desk)
  const byMembers = group === 'who'
  /* Or its labels. */
  const byLabels = group === 'label'
  const bare = phone && arranging
  /*
   * Reset is only there when there is something to undo.
   *
   * A button that puts things back is an answer to a question somebody
   * has asked, and on a panel nobody has touched it answers nothing — it
   * sits at the foot of eight controls all already saying what they say,
   * offering to change none of them. Worse, it reads as a thing that
   * might do something, so it has to be considered and dismissed every
   * time the panel is opened.
   *
   * The same comparison the dot on the button makes, against the
   * defaults of this surface rather than the list's.
   */
  const base = arranging ? SHOWS_DEFAULT : SHOWS_BOARD
  const unfiltered = filtersOn({ on, who, labels, status, list, eventsOnly }) === 0
  const plain =
    (timeline ? sort === 'manual' && dir === 'asc' : true) &&
    (arranging || timeline || calendar || (!byMembers && !byLabels)) &&
    (timeline
      ? shows.id && shows.who
      : calendar
        ? !shows.id && shows.who
        : (Object.keys(base) as (keyof Shows)[]).every((k) => shows[k] === base[k])) &&
    (!arranging || (group === 'list' && sort === 'manual' && dir === 'asc')) &&
    (!arranging || subtasks?.value !== 'folded')
  const untouched = (!filters || unfiltered) && (!draws || plain)
  return (
    <>
      {filters && arranging && lists.length > 0 && (
        /*
         * Which list, where the rest of "what am I looking at" lives.
         *
         * It was a row of pills across the top — Everything, Backlog, Todo,
         * In Progress, Done — which put one answer about the view on the
         * bar and the other five in here. A project with six lists made
         * that row the widest thing on the screen, and it still said the
         * same kind of thing as Grouping and Whose.
         */
        <Choice
          said={ACTS.list}
          testId="view-which-list"
          value={list ?? 'all'}
          onPick={(v) => onPick({ list: v === 'all' ? null : v })}
          options={[{ id: 'all', label: W.allLists }, ...lists.map((l) => ({ id: l.id, label: l.name }))]}
        />
      )}
      {!desk && groups && <Choice {...groups} onPick={(v) => onPick({ group: v })} />}
      {!desk && sorts && (
        <>
          <Choice said={W.ordering} testId="view-sort" value={sort} onPick={(v) => onPick({ sort: v })} options={sorts} />
          <Choice
            said={W.direction}
            testId="view-dir"
            value={dir}
            onPick={(v) => onPick({ dir: v })}
            options={[
              { id: 'asc', label: W.firstToLast },
              { id: 'desc', label: W.lastToFirst },
            ]}
          />
        </>
      )}
      {draws && arranging && (
        <>
          {/*
            Every parent's sub-tasks, one way or the other — and a press on
            the answer already chosen still does it, because what it puts
            back is the rows somebody turned the other way by their own
            arrow. Only while some task has sub-tasks: in a project with
            none it would answer nothing.
          */}
          {subtasks && (
            <Choice
              said={W.subTasks}
              testId="view-subtasks"
              value={subtasks.value}
              onPick={(v) => subtasks.onPick(v)}
              options={[
                { id: 'shown', label: W.expandAll, testId: 'subtasks-shown' },
                { id: 'folded', label: W.collapseAll, testId: 'subtasks-folded' },
              ]}
            />
          )}
        </>
      )}
      {/* Whose, by name. It was everyone or mine,
          which narrows a list to one person only if that person is you. */}
      {filters && (
        <WhoFilter
          value={who}
          people={people}
          meId={meId}
          onPick={(v) => onPick({ who: v })}
          /* For events, whose is who is on it. */
          {...(calendar && eventsOnly ? { label: CALENDAR.people } : {})}
        />
      )}
      {/* The calendar's statuses: which lists' tasks it shows, any of
          those picked; none picked is every list — the labels' own
          chips, each with its list's mark. */}
      {filters && calendar && !eventsOnly && lists.length > 0 && (
        <div className="flex flex-col gap-2 px-4 pt-3 pb-1">
          <span className="text-base text-ink-2">{CALENDAR.status}</span>
          <div className="flex flex-wrap gap-2" data-testid="view-status">
            {lists.map((l) => {
              const on = statusPicked.has(l.id)
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={on}
                  data-view-status={l.name}
                  onClick={() => {
                    const next = new Set(statusPicked)
                    if (on) next.delete(l.id)
                    else next.add(l.id)
                    onPick({ status: [...next].join(',') })
                  }}
                  className="flex h-7 items-center gap-2 rounded-[var(--r-row)] pr-3 pl-2 text-sm font-medium"
                  style={{
                    background: on ? 'var(--track-on)' : 'transparent',
                    boxShadow: on ? 'var(--control-shadow)' : 'inset 0 0 0 1px var(--line)',
                    color: on ? 'var(--ink)' : 'var(--ink-2)',
                  }}
                >
                  <span className="flex size-4 items-center justify-center [&_svg]:size-4">
                    <Dot icon={l.icon} color={l.color} />
                  </span>
                  {l.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {filters && allLabels.length > 0 && !(calendar && eventsOnly) && (
        <div className="flex flex-col gap-2 px-4 pt-3 pb-1">
          <span className="text-base text-ink-2">{FACTS.labels}</span>
          {/* Any of those picked; none picked is every task. */}
          <div className="flex flex-wrap gap-2" data-testid="view-labels">
            {allLabels.map((l) => {
              const on = picked.has(l.id)
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={on}
                  data-view-label={l.name}
                  onClick={() => {
                    const next = new Set(picked)
                    if (on) next.delete(l.id)
                    else next.add(l.id)
                    onPick({ labels: [...next].join(',') })
                  }}
                  className="flex h-7 items-center gap-2 rounded-[var(--r-row)] px-3 text-sm font-medium"
                  style={{
                    background: on ? 'var(--track-on)' : 'transparent',
                    boxShadow: on ? 'var(--control-shadow)' : 'inset 0 0 0 1px var(--line)',
                    color: on ? 'var(--ink)' : 'var(--ink-2)',
                  }}
                >
                  <span className="size-2 rounded-full" style={{ background: `var(--tint-${tintNumber(l)})` }} />
                  {l.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {draws && !(calendar && eventsOnly) && (
        <div className="px-4 pt-3 pb-1 text-base text-ink-3">
          {/* On this machine, not in the address: which columns somebody
            likes is not a thing a team has an answer to, and a link
            should not rearrange the rows of whoever opens it. */}
          {calendar ? CALENDAR.showOnTask : arranging || timeline ? W.showOnRow : W.showOnCard}
        </div>
      )}
      {/* Two by two, across the width like the answers above. Three fitted
          on one line and four do not — "Due date" folds in half at a
          quarter of 280 pixels — and a row of switches at their own sizes
          leaves a ragged second line under a column of controls that all
          end in the same place. */}
      {/* Events alone end on the person filter: the twelve it lacks, so the
          panel closes sixteen under its last control, the inset of its
          sides, as it does under the switches. */}
      {(!draws || (calendar && eventsOnly)) && <div aria-hidden data-panel-foot className="h-3 shrink-0" />}
      <div
        className="grid grid-cols-2 gap-2 px-4 pt-1 pb-4"
        data-shows-grid
        style={!draws || (calendar && eventsOnly) ? { display: 'none' } : undefined}
      >
        {(timeline || calendar
          ? /* A timeline row's name: its number and who has it — the rest
               of a card has nowhere to go on a row of the scale. */
            ([
              ['id', W.taskNumber],
              ['who', FACTS.assignee],
              /* The calendar's faint next repeats, off for whoever finds
                 them noise — the author's ask. */
              ...(calendar ? ([['repeats', CALENDAR.repeats]] as const) : []),
            ] as const)
          : ([
              ...((bare ? [] : [['priority', FACTS.priority]]) as ['priority', string][]),
              /* Not on the board of labels, for the same reason as the
               Assignee switch on the board of members: the column is the
               label it would hide, and a card there shows its other
               labels whatever this says. */
              ...((bare || (!arranging && desk && byLabels) ? [] : [['labels', FACTS.labels]]) as ['labels', string][]),
              ...((bare ? [] : [['id', W.number]]) as ['id', string][]),
              ...((bare ? [] : [['due', W.dueDate]]) as ['due', string][]),
              /* Not on the board of members: its columns are the assignees,
               and a card there shows whoever else has it whatever this
               says — the one thing the column cannot. A switch that
               turns nothing off is a control that means nothing where it
               lands. */
              ...((!arranging && desk && byMembers ? [] : [['who', FACTS.assignee]]) as ['who', string][]),
              ...((bare ? [] : [['cycle', FACTS.cycle]]) as ['cycle', string][]),
              /*
               * When it was made and when it last moved — on the board only,
               * because that is the only place it has ever drawn.
               *
               * A row has no line for it: the switch sat under "What a row
               * shows" and turned nothing on or off, which is a control that
               * means nothing where it lands — the fault the project's handbook names
               * about `?view=`, in a panel instead of an address. A person
               * pressing it on a list learns the panel lies.
               */
              ...(arranging ? [] : [['dates', W.dates] as const]),
              /* Board-only, like Dates: a row has no line for how long a
               task has sat in its list, and a switch that turns nothing
               on or off is a control that means nothing where it lands. */
              ...(arranging ? [] : [['age', W.ageSwitch] as const]),
              /* Board-only for the same reason: a row has no room for a
               picture. */
              ...(arranging ? [] : [['pictures', W.images] as const]),
              /* On both: a card has room under its title for two lines of
               it, and a row for one. */
              ['excerpt', W.description] as const,
              /* On both: a card and a row each have room for one line under
               the title. */
              ['agentRun', W.agentAtWork] as const,
            ] as const)
        )
          .filter(([key]: readonly [keyof Shows, string]) => !unread?.has(key))
          .map(([key, said]: readonly [keyof Shows, string]) => (
            <Toggle key={key} testId={`shows-${key}`} on={shows[key]} onChange={(on) => onShows({ ...shows, [key]: on })} wide>
              {said}
            </Toggle>
          ))}
      </div>
      {/*
        The one line in the panel, and it is here rather than between the
        questions.

        There were three: after Direction, after Whose, and this. The first
        two were drawing boundaries that the headings already draw — every
        question in this panel arrives under its own word in `--ink-3`, with
        space above it, so a rule between two of them says a second time
        what the heading said, and a column of controls separated into
        sections reads as more parts than it has.

        This one is not that. Below it is a button that does something, not
        another thing to answer, and the gap between asking and acting is
        the one boundary in the panel worth drawing.
      */}
      {/* And the line goes with it: a rule drawn between the questions and
          nothing is a boundary around an absence. */}
      {!untouched && <Hairline inset={14} />}
      {!untouched && (
        <button
          data-testid={draws ? 'view-reset' : 'filter-clear'}
          onClick={() => {
            /* Only what this surface offered. Reset on the board putting
             the list's grouping back is a button undoing something the
             person cannot see: its members go back to lists, and only that. */
            onPick({
              ...(filters ? { who: 'all', labels: '', ...(arranging ? { list: null } : calendar ? { status: '' } : {}) } : {}),
              ...(draws && (arranging || byMembers || byLabels) && !timeline && !calendar ? { group: 'list' } : {}),
              ...(draws && (arranging || timeline) ? { sort: 'manual', dir: 'asc' } : {}),
            })
            if (!draws) return
            /* The defaults of the surface being reset, not the list's: a
             board put back to the list's answer would lose its due date
             and grow an age nobody asked for. */
            onShows(arranging ? SHOWS_DEFAULT : timeline ? SHOWS_TIMELINE : calendar ? SHOWS_CALENDAR : SHOWS_BOARD)
            if (arranging && subtasks?.value === 'folded') subtasks.onPick('shown')
          }}
          className="w-full px-4 py-3 text-left text-base text-ink-2"
        >
          {draws ? MORE.reset : KIT.clear}
        </button>
      )}
    </>
  )
}

/**
 * The buttons the answers live behind, on the row under the tool's name:
 * View, how they are drawn, and Filter, which tasks are shown, after the
 * row's own questions (`children`). A narrow bar has one, its glyph alone,
 * for both.
 *
 * Filter says how many questions narrow it, and View wears a dot when an
 * answer is off its default, so either can be read without opening anything.
 */
export function View({ children, ...props }: ViewProps & { children?: React.ReactNode }) {
  const { on, group, sort, dir, shows } = props
  const arranging = on === 'list'
  /*
   * Every answer this surface offered, not four of the five.
   *
   * The List filter was left out, so narrowing to one list — the answer
   * that takes the most rows off the screen — was the one change the mark
   * did not report. A dot that says "something is narrowing this" while
   * four fifths of a project is hidden is worse than no dot: it is read as
   * "nothing is", which is the thing somebody checks it for.
   *
   * `arranging` guards the four it shares with Reset, because the board is
   * not offered them and a mark for an answer somebody cannot see is the
   * same fault from the other side.
   *
   * And the columns, which the panel asks about under its own heading and
   * Reset puts back with the rest. They were the one group of answers the
   * mark did not watch, so turning four of them off left a clean button
   * over a list drawn quite differently from the one anybody else opens.
   * Per view, because the two keep their own answers now.
   */
  /* Against this surface's own defaults. Compared with the list's, a
     board showing exactly what a board starts with would wear the mark
     from the first time it was opened. */
  const drawnFrom = arranging ? SHOWS_DEFAULT : SHOWS_BOARD
  const drawnPlain = (Object.keys(drawnFrom) as (keyof Shows)[]).every((k) => shows[k] === drawnFrom[k])
  /* Members for columns is off the board's default, where it can be chosen. */
  const desk = useWide()
  const plain =
    (on === 'timeline' ? sort === 'manual' && dir === 'asc' : on === 'calendar' ? !shows.id && shows.who : drawnPlain) &&
    (arranging || !desk || (group !== 'who' && group !== 'label')) &&
    (!arranging || (group === 'list' && sort === 'manual' && dir === 'asc')) &&
    /* Sub-tasks collapsed is a list drawn shorter than anybody else's. */
    (!arranging || props.subtasks?.value !== 'folded')
  const filters = filtersOn(props)
  /* Events alone are drawn one way: nothing there for View to ask. */
  const drawn = !(on === 'calendar' && props.eventsOnly)

  const dot = (!plain || (!desk && filters > 0)) && (
    <span
      data-view-changed
      aria-hidden
      className={desk ? 'size-1.5 rounded-full bg-accent' : 'absolute top-0.5 right-0.5 size-2 rounded-full bg-accent'}
      /* On the glyph alone, a ring in the ground behind it holds the dot off
         the button's edge. */
      style={desk ? undefined : { boxShadow: '0 0 0 2px var(--canvas)' }}
    />
  )
  const look = (
    <Popover
      testId="view-menu"
      said={ACTS.view}
      width={300}
      align={desk ? 'left' : 'right'}
      shape="bare"
      label={
        desk ? (
          <span data-control className={ROW_CONTROL}>
            <Icon name="sliders" size={14} />
            <span className={ROW_WORD}>{ACTS.view}</span>
            {dot}
          </span>
        ) : (
          <span data-control className="relative flex size-9 items-center justify-center rounded-[var(--r-row)] bg-track text-ink-2">
            <Icon name="sliders" size={16} />
            {dot}
          </span>
        )
      }
    >
      {() => (
        <div data-testid="view-panel">
          <ViewAnswers {...props} part={desk ? 'view' : 'both'} />
        </div>
      )}
    </Popover>
  )
  if (!desk) return look
  return (
    <>
      {drawn && look}
      {children}
      <Popover
        testId="filter-menu"
        said={DOCS.filters}
        width={300}
        align="left"
        shape="bare"
        label={
          /* On, it is drawn as the Files tool's own filter is. */
          <span
            data-control
            data-chip-set={filters > 0 || undefined}
            className={`${ROW_CONTROL} ${filters ? 'bg-accent-soft !text-accent' : ''}`}
          >
            <Icon name="filter" size={14} />
            <span className={ROW_WORD}>{DOCS.filter}</span>
            {filters > 0 && <span className="tabular-nums">{`· ${filters}`}</span>}
          </span>
        }
      >
        {() => (
          <div data-testid="filter-panel">
            <ViewAnswers {...props} part="filter" />
          </div>
        )}
      </Popover>
    </>
  )
}

/**
 * Whose tasks, picked the way a person is picked everywhere else — the
 * assignee's own menu, glass, a field to narrow, a face per row, the digits
 * — with the three answers that are not a person at its head.
 *
 * It was a native select of names, the one place in the product a person
 * was a line of text with no face and no way to find them by typing.
 */
function WhoFilter({
  value,
  people,
  meId,
  onPick,
  label = W.assignedTo,
}: {
  value: string
  people: { actor_id: string; name: string; avatar_url?: string | null | undefined }[]
  meId?: string | undefined
  onPick: (v: string) => void
  /** What it is called where it is not whom a task is assigned to. */
  label?: string
}) {
  const [at, setAt] = useState<{ x: number; y: number; r: number } | null>(null)
  const [typed, setTyped] = useState('')
  const box = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!at) setTyped('')
  }, [at])
  type Row = { id: string; label: string; face?: (typeof people)[number] }
  const me = people.find((p) => p.actor_id === meId)
  /* Nobody is "me" on a board shared to the web. */
  const fixed: Row[] = [
    { id: 'all', label: W.everyone },
    ...(onASharedBoard() ? [] : [{ id: 'mine', label: W.mine, ...(me ? { face: me } : {}) }]),
    { id: 'none', label: W.noOne },
  ]
  /* You are "Mine", at the head: not a second time among the names. */
  const named: Row[] = people.filter((p) => p.actor_id !== meId).map((p) => ({ id: p.actor_id, label: p.name, face: p }))
  const term = typed.trim().toLowerCase()
  /* Typing finds people — you among them, as "Mine". */
  const mine = fixed.find((r) => r.id === 'mine')
  const rows = term
    ? [...(me && mine && me.name.toLowerCase().includes(term) ? [mine] : []), ...named.filter((r) => r.label.toLowerCase().includes(term))]
    : [...fixed, ...named]
  const now = [...fixed, ...named].find((r) => r.id === value) ?? (value === meId && mine ? mine : fixed[0]!)
  const pick = (id: string) => {
    setAt(null)
    onPick(id)
  }

  useEffect(() => {
    if (!at) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setAt(null)
      if (typed) return
      const n = Number(e.key)
      if (!Number.isInteger(n) || n < 1 || n > Math.min(rows.length, 9)) return
      e.preventDefault()
      pick(rows[n - 1]!.id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const glyph = (r: Row) =>
    r.face ? (
      <Avatar id={r.face.actor_id} name={r.face.name} url={r.face.avatar_url ?? null} size={20} />
    ) : r.id === 'none' ? (
      <span className="size-5" />
    ) : (
      <span className="flex size-5 items-center justify-center text-ink-3">
        <Icon name="people" size={16} />
      </span>
    )

  return (
    <div className="flex flex-col gap-2 px-4 pt-3 pb-1">
      <span className="text-base text-ink-2">{label}</span>
      <button
        ref={box}
        data-testid="view-who"
        data-who-filter={value}
        aria-haspopup="menu"
        aria-expanded={at !== null}
        onClick={() => {
          if (at) return setAt(null)
          const b = box.current?.getBoundingClientRect()
          if (b) setAt({ x: b.left, y: b.bottom, r: b.right })
        }}
        className="flex h-8 w-full items-center gap-2 rounded-[var(--r-row)] px-2 text-base bg-track text-ink"
      >
        {glyph(now)}
        <span className="min-w-px flex-1 truncate text-left">{now.label}</span>
        <Icon name="chevron" size={10} className="text-ink-3" />
      </button>
      {at &&
        createPortal(
          <div className="relative z-[60]">
            <Over onClose={() => setAt(null)} />
            <div
              data-over
              data-who-menu
              role="menu"
              className="fixed z-40"
              style={{
                left: inWindow(at.x, 240, at.r),
                top: at.y + 6 + Math.min(rows.length, 7) * 36 + 48 > window.innerHeight ? undefined : at.y + 6,
                bottom: at.y + 6 + Math.min(rows.length, 7) * 36 + 48 > window.innerHeight ? window.innerHeight - at.y + 46 : undefined,
                width: 240,
              }}
            >
              <Glass radius={10} className="overflow-hidden py-1">
                <input
                  {...findField}
                  data-testid="view-who-find"
                  autoFocus
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setAt(null)
                    if (e.key === 'Enter' && rows.length === 1) {
                      e.preventDefault()
                      pick(rows[0]!.id)
                    }
                  }}
                  placeholder={PLACES.findSomebody}
                  className="w-full bg-transparent px-3 py-2 text-base outline-none text-ink"
                />
                <Hairline inset={0} />
                <div className="relative max-h-[252px] overflow-y-auto py-1" data-fluid data-menu data-reads-down>
                  <Fluid />
                  {rows.map((r, i) => (
                    <button
                      key={r.id}
                      role="menuitem"
                      data-row
                      data-who-option={r.id}
                      onClick={() => pick(r.id)}
                      className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                      style={{ height: 'var(--row-h)' }}
                    >
                      {glyph(r)}
                      <span className="min-w-px flex-1 truncate">{r.label}</span>
                      {r.id === value && <Icon name="check" size={14} className="text-ink-2" />}
                      {!typed && i < 9 && <span className="shrink-0 text-sm text-ink-3">{i + 1}</span>}
                    </button>
                  ))}
                  {rows.length === 0 && <div className="px-3 py-2 text-base text-ink-3">{W.noOneByThatName}</div>}
                </div>
              </Glass>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
