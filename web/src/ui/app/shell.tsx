import { createContext, useState, useEffect, useRef } from 'react'
import { ToolbarSlot } from '../kit.jsx'
import { setPlace } from '../../data/title.js'
import { TASK_SIDE, type TaskIn } from '../../data/taskPeek.js'
import { pictureKey, wearPlaceMark } from '../../data/tabMark.js'
import type { Marked } from '../icons.jsx'
import type { WorkspaceLook } from '../WorkspaceMark.jsx'

/** How a task opened from a conversation stands over it, for the conversation itself; null with none. */
export const TaskOverContext = createContext<TaskIn | null>(null)
/**
 * Whether it covers it. Nobody is looking at a room under one: what arrives
 * there is not read, and is said as it is for a room that is not open.
 */
export const covers = (task: TaskIn | null): boolean => task !== null && task !== 'side'

/**
 * A conversation, under the task opened from it: it stands aside for one
 * beside it, down to `least` wide, so its line and its controls are not
 * under the panel; and is out of reach under one that covers it.
 */
export function UnderTask({ task, least, children }: { task: TaskIn | null; least: number; children: React.ReactNode }) {
  return (
    <div
      className="flex h-full min-h-0 flex-col"
      inert={covers(task)}
      style={task === 'side' ? { paddingRight: `max(0px, min(${TASK_SIDE}px, 100% - ${least}px))` } : undefined}
    >
      <TaskOverContext.Provider value={task}>{children}</TaskOverContext.Provider>
    </div>
  )
}

/**
 * A room opened from the column: a bar across the whole sheet for its name,
 * its people and its controls — the bar an open task has — and the room
 * under it. `docs/specs/room-people.md`. `task` is how one opened from it
 * stands over it.
 */
export function RoomBar({ children, task = null }: { children: React.ReactNode; task?: TaskIn | null }) {
  const [bar, setBar] = useState<HTMLElement | null>(null)
  return (
    <UnderTask task={task} least={320}>
      <div
        ref={setBar}
        data-room-bar
        className="flex min-h-12 shrink-0 items-center gap-1 border-b pr-[var(--gutter)] pl-[calc(var(--gutter)-8px)] max-md:px-2"
        style={{ borderColor: 'var(--line)' }}
      />
      {/* Slack's margins on a narrow window: the room runs nearly to the
          edges, because a sentence is the thing being read and every pixel
          of frame comes out of its line. Little under the line to write on:
          the typing slot below it is already twenty of air. */}
      <div className="min-h-0 flex-1 px-6 pb-1 max-md:px-2 max-md:pb-2">
        <ToolbarSlot value={bar}>{children}</ToolbarSlot>
      </div>
    </UnderTask>
  )
}

/* Its own component so its effect has a fixed place among the hooks: the
   shell computes the title after it knows who is signed in, which is after
   the returns that hooks may not follow. */
export function WindowTitle({ title }: { title: string }) {
  useEffect(() => setPlace(title), [title])
  return null
}

/** The theme the page is drawn in now, which the marks' colours follow. */
function useThemeName(): string {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light')
  useEffect(() => {
    const seen = new MutationObserver(() => setTheme(document.documentElement.dataset.theme ?? 'light'))
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => seen.disconnect()
  }, [])
  return theme
}

/*
 * The tab's icon: the open project's mark inside a project, and anywhere
 * else what the brand says — a branded workspace's mark, or Recipe Room's — which
 * `data/brand.ts` wears (`docs/specs/window-title.md`, "The icon";
 * `white-label.md`). The workspace's own mark on every tab would be the
 * Company plan's, given to all. Beside the title, and
 * for the same reason: one place that knows where the window is. Asked
 * again only when what the mark looks like changes, or the theme its
 * colours come from.
 */
export function TabMark({ project, workspace }: { project: Marked | null; workspace: WorkspaceLook }) {
  const theme = useThemeName()
  const latest = useRef({ project, workspace })
  latest.current = { project, workspace }
  const picture = (url: string | null | undefined) => (url ? pictureKey(url) : null)
  const look = project
    ? ['project', project.id, picture(project.icon_url), project.mark_icon, project.mark_tint]
    : ['workspace', workspace.id]
  const key = JSON.stringify([...look, theme])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is what the mark looks like; the rows behind it are new objects on every load
  useEffect(() => {
    const now = latest.current
    wearPlaceMark(now.project ? { project: now.project } : null)
  }, [key])
  useEffect(() => () => wearPlaceMark(null), [])
  return null
}
