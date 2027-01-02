import { MAKE } from '../../data/words.js'
import { NewButton } from '../New.jsx'
import { EmptyState, Fluid, Popover } from '../kit.jsx'
import { Dot } from '../kit/marks.jsx'
import { Icon } from '../glyphs.jsx'
import { TASKS as W } from '../../words/tasks.js'
import { EMPTY_TASKS } from './view.jsx'
import { ListBar } from './listBar.jsx'
import { ListTaker } from './listTaker.jsx'
import { Unread } from './unread.jsx'
import { type TasksProps } from '../Tasks.jsx'
import { type TaskData } from './useTaskData.js'
import { type ListShape } from './useListShape.js'
import { type RowRenderer } from './rowRenderer.jsx'
import { type TaskKeys } from './useTaskKeys.js'
import { type ColumnPanes } from './useColumnPanes.js'

/**
 * The tasks as a list.
 */
export function listView({
  canWrite,
  canMake,
  group,
  tasks,
  view,
  people,
  lists,
  load,
  more,
  unread,
  taskWhat,
  partsDrawn,
  bandParts,
  foldBandParts,
  shut,
  bands,
  setAt,
  row,
  fold,
  paneNode,
  paneReady,
  pane,
}: Pick<TasksProps, 'canWrite' | 'canMake' | 'group'> &
  Pick<TaskData, 'tasks' | 'view' | 'people' | 'lists' | 'load' | 'more' | 'unread' | 'taskWhat'> &
  Pick<ListShape, 'partsDrawn' | 'bandParts' | 'foldBandParts' | 'shut' | 'bands' | 'setAt'> &
  Pick<RowRenderer, 'row'> &
  Pick<TaskKeys, 'fold'> &
  Pick<ColumnPanes, 'paneNode' | 'paneReady' | 'pane'>): React.ReactNode {
  return (
    view === 'list' && (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex min-h-0 flex-1">
          {/*
            The highlight goes out with the pointer.
            
            Hovering moves the cursor, which is right — Down after the hand
            has been on a row carries on from that row. But it stayed lit
            once the hand left, so a list somebody had run the mouse across
            kept a bright row in the middle of it that nothing was pointing
            at any more. Leaving the list is leaving it.
          */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col" onPointerLeave={() => setAt(-1)}>
            {/* Empty means nothing in it, not nothing showing: a person who
                has folded every band away has not emptied the project, and a
                screen telling them so is a screen that has lost their work.
                
                The full state rather than a line of grey text, because this
                is the whole screen — a screen with one sentence in its top
                corner reads as something that failed to load. */}
            {tasks && bands.length === 0 && (
              <EmptyState
                art="board"
                title={EMPTY_TASKS.title}
                /* The same button as the one in the corner, not a second
                   way in: it opens the same dialog and lands the task in
                   the same place. */
                /* Its own name, not the corner button's: with both on the
                   screen a test asking for `create-new-task` finds two, and
                   two things answering to one name is the fault whichever
                   one it picks. */
                action={canWrite ? <NewButton label={MAKE.newTask} testId="empty-new-task" what={taskWhat()} onMade={load} /> : undefined}
              >
                {EMPTY_TASKS.body}
              </EmptyState>
            )}

            {/*
              One panel with hairlines in it, not a stack of loose rows.
              
              The rows were floating on the page and told apart by their hover
              state alone, which is a list that only has edges while the
              pointer is in it. The ground holds them together and the
              hairlines — inset to where the titles start — separate them.
            */}
            {/*
              Not until the tasks are known.
              
              The panel drew itself the moment the screen mounted — empty,
              with an "Add Task" row at the top of it — and the rows then
              pushed that row two hundred and seventy pixels down. The
              largest movement in the product, and the one a person means by
              "it jumps when it loads": something they could already reach
              for went somewhere else while they were reaching. That row is
              gone, and the rule it taught is not: nothing is drawn here
              until there is something to draw.
            */}
            {tasks && bands.length > 0 && (
              /*
               * The panel is what scrolls, not the space around it.
               *
               * It used to sit inside a scroller that filled the screen, so a
               * list longer than the window ran off the bottom of it — no
               * lower edge, no bottom corners, and the bar down the side
               * belonged to the page rather than to the panel it was
               * scrolling. A sheet of paper with a cut-off bottom.
               *
               * Scrolling itself, it ends where the work area ends, with its
               * corners on, and the bar is inside it against its own right
               * edge. `min-h-0` and no grow: it takes the height its rows
               * want up to the room there is, so four tasks are a short panel
               * and forty are a full one.
               */
              <div
                /* `relative`, so the bar floated beside the pane is
                   positioned against this and lands in the tool body's own
                   margin, rather than against whatever the next positioned
                   ancestor happens to be — which put it off the screen. */
                /* Down into the tool body's own foot (`pb-6`, the gutter on
                   a phone): rows run on to the panel's edge while there are
                   more below, which is how a list says it goes on, and the
                   room under the last one is the spacer at the end of the
                   scroll — there only when the end is reached. */
                className="relative -mx-[var(--gutter)] -mb-6 flex min-h-0 flex-1 lg:-mt-3 max-sm:-mb-[var(--gutter)]"
              >
                <div
                  ref={pane}
                  onWheelCapture={(e) => {
                    e.currentTarget.dataset.scrolledAt = String(performance.now())
                  }}
                  onScrollCapture={(e) => {
                    e.currentTarget.dataset.scrolledAt = String(performance.now())
                  }}
                  data-fluid
                  data-reads-down
                  data-own-bar
                  data-foot
                  className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
                >
                  {/*
                  One flat list, edge to edge: a heading for each group and
                  its rows under it, parted by lines across the pane. Each
                  group was a block with its rows on a sheet inside that, a
                  box four pixels inside another box.
                */}
                  <div data-sheet className="relative flex shrink-0 flex-col">
                    {bands.map((band, bi) => (
                      <div key={band.key} data-band-block className="relative flex flex-col">
                        {band.said !== null && (
                          <div
                            data-band
                            data-shut={shut(band.key) ? '' : undefined}
                            /* The row's own edges, so the plus on a heading and
                           the face on a row below it stop at one line. The
                           whole strip lights, because the whole strip is the
                           switch. */
                            className="relative flex h-10 items-center gap-1 pr-[var(--gutter)] transition-colors mouse:hover:bg-[var(--hover)]"
                            style={{ borderBottom: '1px solid var(--line)' }}
                            /* The cursor comes off the rows when the pointer
                           reaches a strip: one thing at a time is pointed at. */
                            onPointerEnter={() => setAt(-1)}
                            data-no-drag
                          >
                            {/*
                          The strip is the switch.
                          
                          An arrow small enough to be an arrow is too small to
                          be a target, and the heading beside it is the thing
                          the hand is already going for — so the button is
                          the strip, from the arrow to the plus, and carries
                          the padding that used to be on the strip itself. A
                          heading with a name-sized hit area in it is a
                          control you have to aim at.
                        */}
                            <button
                              data-band-fold
                              aria-expanded={!shut(band.key)}
                              onClick={() => fold(band.key, !shut(band.key))}
                              /* In the rows' own columns: the chevron over a
                             row's fold, the list's mark over the rings, the
                             name over the titles. */
                              className="flex h-full min-w-0 flex-1 items-center pl-[var(--gutter)] text-left text-sm font-semibold text-ink"
                              style={{ letterSpacing: 'var(--track-body)' }}
                            >
                              <span className="mr-2 flex size-4 shrink-0 items-center justify-center">
                                <Icon
                                  name="chevR"
                                  size={14}
                                  tone="quiet"
                                  style={{
                                    transform: shut(band.key) ? undefined : 'rotate(90deg)',
                                    transition: 'transform 140ms var(--ease-out)',
                                  }}
                                />
                              </span>
                              {group === 'list' && lists.some((l) => l.id === band.key) && (
                                <span className="mr-3 flex size-5 shrink-0 items-center justify-center">
                                  <Dot
                                    icon={lists.find((l) => l.id === band.key)!.icon}
                                    color={lists.find((l) => l.id === band.key)!.color}
                                  />
                                </span>
                              )}
                              <span className="truncate">{band.said}</span>
                              <span className="ml-2 font-medium tabular-nums text-ink-3">
                                {band.rows.length + (group === 'list' ? unread(band.key) : 0)}
                              </span>
                              {/* The agent that takes its new tasks. */}
                              {group === 'list' && <ListTaker list={lists.find((l) => l.id === band.key)} people={people} />}
                            </button>
                            {/*
                          The band's own menu: its parents' sub-tasks folded
                          or opened together, leaving every other band as it
                          was. Only where there is
                          something to fold, and offering the one answer that
                          would do something. It comes up with the pointer on
                          the strip and changes nothing but its opacity, so
                          the name and the count never move for it.
                        */}
                            {(() => {
                              const state = bandParts(band.rows)
                              if (state === null) return null
                              return (
                                <Popover
                                  shape="bare"
                                  width={232}
                                  align="right"
                                  sheet={false}
                                  testId={`band-menu-${bi}`}
                                  said={W.bandMenu(band.said ?? '')}
                                  label={
                                    <span
                                      data-control
                                      data-band-reveal
                                      className="flex size-6 items-center justify-center text-ink-3"
                                      style={{ borderRadius: 'var(--r-field)' }}
                                    >
                                      <Icon name="ellipsis" size={16} />
                                    </span>
                                  }
                                >
                                  {(close) => (
                                    <div role="menu" data-menu className="py-1">
                                      <button
                                        role="menuitem"
                                        data-row
                                        data-testid="band-subtasks"
                                        onClick={() => {
                                          close()
                                          foldBandParts(band.key, state === 'open')
                                        }}
                                        className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                                        style={{ height: 'var(--row-h)' }}
                                      >
                                        <Icon name={state === 'open' ? 'shrink' : 'grow'} size={16} />
                                        {state === 'open' ? W.collapseSubTasks : W.expandSubTasks}
                                      </button>
                                    </div>
                                  )}
                                </Popover>
                              )
                            })()}
                            {/*
                          Making one where it belongs. The band already says
                          which list, and whose, so the dialog opens with that
                          answered.
                        */}
                            {canMake && (
                              <NewButton
                                label={MAKE.addTask}
                                variant="bare"
                                testId={`add-in-band-${bi}`}
                                what={taskWhat(
                                  group === 'list' && band.key !== '~' ? band.key : undefined,
                                  group === 'who' && band.key !== '~' ? band.key : undefined,
                                )}
                                onMade={load}
                              />
                            )}
                          </div>
                        )}
                        {!shut(band.key) && band.rows.length > 0 && (
                          <div data-band-rows className="relative flex flex-col">
                            <Fluid what="[data-task]" also="[data-lit]" />
                            {band.rows.map((t, j) => (
                              <div key={t.id} className="contents">
                                {row(t, 0)}
                                {/* Its parts, under it and indented to it. Never rows
                              of their own, in any grouping or ordering: a part
                              that floats away from the task it belongs to is a
                              line nobody can read. */}
                                {/* Not while they are folded under it — the arrow at
                              the left of its row, or Collapse all in the
                              panel. */}
                                {partsDrawn(t).map((c) => row(c, 1))}
                              </div>
                            ))}
                            {/* The room the rest of the list will take, read
                              as it comes near. */}
                            {group === 'list' && unread(band.key) > 0 && (
                              <Unread
                                count={unread(band.key)}
                                of={paneNode}
                                what="[data-band-rows] > .contents > [data-task]"
                                guess={41}
                                onNear={() => void more(band.key)}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div aria-hidden data-list-end className="h-6 shrink-0 max-sm:h-[var(--gutter)]" />
                </div>
                {/*
                Outside the panel, and taking no width from it.

                Standing beside the pane as a flex child, this took twelve
                pixels plus its margin out of the row — so the sheet ended
                sixteen short of the toolbar above it, which is the same
                fault as the reserved gutter wearing different clothes. A
                test that measures the bar against the work's right edge
                caught it at exactly sixteen.

                Floated instead, in the twenty-four the tool body already
                pads with: the sheet runs the full width, the toolbar lines
                up with it, and the bar rides in the margin beside them
                both rather than between them.
              */}
                <ListBar of={paneNode} key={paneReady} over outside />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  )
}
