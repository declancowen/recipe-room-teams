import { PROJECT_SAID as W } from '../../words/project.js'
import { type IconName, ProjectMark, markOf } from '../icons.jsx'
import { Badge, Popover } from '../kit.jsx'
import { Icon } from '../glyphs.jsx'
import { TOOL_ICON, LABEL, tabs, toolsOf } from '../../data/tools.js'
import { type ProjectProps } from '../Project.jsx'
import { type ProjectFrame } from './useProjectFrame.js'
import { toolPress } from './toolsNav.jsx'
import { roomCount } from '../Sidebar.jsx'

/**
 * The head over the open tool: the project's name, its tools as tabs, and
 * the row the open one asks its questions on.
 */
export function projectHead({
  project,
  canReadActivity,
  rooms,
  can,
  canSettings,
  onNavigate,
  setSlot,
  wide,
  phone,
  shown,
  objectHead,
  waiting,
  warmRooms,
  tabsAction,
}: Pick<ProjectProps, 'project' | 'canReadActivity' | 'rooms' | 'can'> &
  Pick<ProjectFrame, 'canSettings' | 'onNavigate' | 'setSlot' | 'wide' | 'phone' | 'shown' | 'objectHead' | 'waiting' | 'warmRooms'> & {
    tabsAction?: React.ReactNode
  }): React.ReactNode {
  /* Over an open task the head is padded the same on every side — eight —
     and runs the sheet's width with a line under it. */
  const across = objectHead
  /* The project's home first when it is on — it has no number key of
     its own in the menu. */
  const menu = [...(project.home === true ? ['home'] : []), ...tabs(toolsOf(project), canReadActivity, canSettings)]
  const press = toolPress({ project, can, shown, warmRooms, onNavigate })
  const urgent = rooms.some((r) => r.project_id === project.id && roomCount(r).urgent)
  return (
    <>
      {/* The sidebar's own tools in the sidebar's order. Not over an open
          task or document, which has the head to itself. */}
      {wide && !objectHead && (
        <div data-project-title className="shrink-0">
          <div className="flex items-center gap-3 px-[var(--gutter)] pt-4 pb-2">
            <ProjectMark {...markOf(project)} size={32} />
            <h1 className="min-w-px flex-1 truncate text-title font-semibold text-ink" style={{ letterSpacing: 'var(--track-display)' }}>
              {project.name}
            </h1>
          </div>
          <div className="flex h-10 min-w-px items-center pr-[var(--gutter)]" style={{ boxShadow: 'inset 0 -1px 0 var(--line)' }}>
            <nav
              data-project-tabs
              aria-label={W.switchTab}
              /* Ten less at the side: a tab's glyph stands on the name's edge, not its padding. */
              className="flex min-w-px flex-1 self-stretch gap-1 overflow-x-auto pl-[calc(var(--gutter)-10px)] [scrollbar-width:none]"
            >
              {menu.map((t) => {
                const on = t === shown
                return (
                  <button
                    key={t}
                    type="button"
                    data-testid={`tab-${t}`}
                    aria-current={on ? 'page' : undefined}
                    {...press(t)}
                    className={`relative flex min-h-10 shrink-0 items-center gap-2 px-2.5 text-base font-medium whitespace-nowrap transition-colors ${on ? 'text-ink' : 'text-ink-2 mouse:hover:text-ink'}`}
                  >
                    <Icon name={(TOOL_ICON[t] ?? 'doc') as IconName} size={16} />
                    {LABEL[t]}
                    <Badge count={waiting[t] ?? 0} urgent={t === 'messages' && urgent} />
                    {on && <span aria-hidden data-tab-line className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-ink" />}
                  </button>
                )
              })}
            </nav>
            {tabsAction && <div className="ml-3 flex shrink-0 -translate-y-1 items-center">{tabsAction}</div>}
          </div>
        </div>
      )}
      {!(wide && !objectHead && shown === 'posts') && (
        <div
          data-project-head
          className={`flex shrink-0 items-center ${across ? 'border-b p-2' : wide ? '' : 'gap-2 px-[var(--gutter)] pt-3'}`}
          style={across ? { borderColor: 'var(--line)' } : undefined}
        >
          {/*
            On a phone the tabs are a menu at the head of this bar.

            They were a strip of their own under a strip with the project's
            name, under the top bar — three bands of chrome before any work,
            on the screen with the least room for it. The name went up into
            the top bar, and the tabs became this: the tab that is open,
            named, and the rest behind it.
          */}
          {/* Not over an open task: its way back is the round button, and a
              menu of tabs beside it was a second way out of one screen. */}
          {!wide && !objectHead && (
            <Popover
              testId="tool-menu"
              said={W.switchTab}
              width={240}
              shape="bare"
              /* The height and the rounding of the controls beside it — the
                 view switch and the view button are thirty-six and round, and
                 this stood at twenty-eight with square-ish corners, the odd
                 one in a row of three. */
              label={
                <span
                  data-control
                  className="flex h-9 items-center gap-2 rounded-[var(--r-row)] pr-3 pl-3 text-md font-medium text-ink bg-track"
                >
                  <Icon name={(TOOL_ICON[shown] ?? 'doc') as IconName} size={16} className="text-ink-2" />
                  {LABEL[shown]}
                  <Icon name="updown" size={12} className="text-ink-3" />
                </span>
              }
            >
              {(close) => (
                <div className="py-1">
                  {/* Whose tabs these are — and the room a phone's sheet
                      keeps at its top for its own way out. */}
                  <div className="flex h-8 items-center gap-2 px-3 pb-1 text-sm text-ink-3">
                    <ProjectMark {...markOf(project)} size={16} />
                    <span className="min-w-px truncate">{project.name}</span>
                  </div>
                  {/* On a phone, tiles two to a row: a thumb's target, not
                      a mouse's row. */}
                  {phone ? (
                    <div className="grid grid-cols-2 gap-2 px-3 pt-1 pb-3">
                      {menu.map((t) => (
                        <button
                          key={t}
                          data-tool={t}
                          data-testid={`tool-${t}`}
                          aria-current={t === shown ? 'page' : undefined}
                          onClick={() => {
                            close()
                            onNavigate({ tool: t, objectId: null })
                          }}
                          className="flex h-20 flex-col items-start justify-between rounded-[var(--r-card)] p-4 text-left text-md font-medium transition-transform active:scale-[0.97]"
                          style={{
                            background: t === shown ? 'var(--accent-soft)' : 'var(--hover)',
                            color: t === shown ? 'var(--accent)' : 'var(--ink)',
                          }}
                        >
                          <Icon
                            name={(TOOL_ICON[t] ?? 'doc') as IconName}
                            size={20}
                            style={{ color: t === shown ? 'var(--accent)' : 'var(--ink-2)' }}
                          />
                          <span className="w-full truncate">{LABEL[t]}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    menu.map((t) => (
                      <button
                        key={t}
                        data-row
                        data-tool={t}
                        data-testid={`tool-${t}`}
                        onClick={() => {
                          close()
                          onNavigate({ tool: t, objectId: null })
                        }}
                        className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                        style={{ height: 'var(--row-h)' }}
                      >
                        <Icon name={(TOOL_ICON[t] ?? 'doc') as IconName} size={16} className="text-ink-2" />
                        <span className="min-w-px flex-1 truncate">{LABEL[t]}</span>
                        {t === shown && <Icon name="tasks" size={14} className="text-ink-2" />}
                      </button>
                    ))
                  )}
                </div>
              )}
            </Popover>
          )}
          <div
            ref={setSlot}
            data-tool-bar
            className="flex w-full min-w-px items-center justify-end gap-3"
            /* A tool's own row is as tall as what it says — `ToolHead`. */
            style={wide && !across ? undefined : { height: 36 }}
          />
        </div>
      )}
    </>
  )
}
