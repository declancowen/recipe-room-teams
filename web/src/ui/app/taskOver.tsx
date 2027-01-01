import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../data/api.js'
import { recall, remember } from '../../data/memory.js'
import { closeTaskOver, openTaskOver, projectOfTaskOver, useTaskOver, type Route } from '../../data/route.js'
import { taskInHere, type TaskIn } from '../../data/taskPeek.js'
import { offerUndo } from '../../data/undo.js'
import { TASKS } from '../../words/tasks.js'
import { type Label, type Placed } from '../kit.jsx'
import { hearProject } from '../project/hearProject.js'
import { taskChanged, useTaskCardState } from '../TaskCard.jsx'
import { TaskDetail } from '../TaskDetail.jsx'
import { type Person } from '../taskDetail/model.js'
import { type AppState } from './useAppState.js'

type Project = AppState['projects'][number]

/**
 * The task open over the conversation on the screen, and how it is drawn:
 * as the device opens tasks, until the person picks another of the three
 * for this one. Nothing while no task is, or while its project is not one
 * this person has. `docs/specs/task-peek.md`, "Over a conversation".
 */
export function useOpenTask(projects: Project[], phone: boolean, wide: boolean) {
  const id = useTaskOver()
  /* A link that arrived with a task says no project; its card does. */
  const said = id ? projectOfTaskOver(id) : undefined
  const { card, pending } = useTaskCardState(id && !said ? id : null)
  const projectId = said ?? (card?.id === id ? card?.project_id : undefined)
  const project = projects.find((p) => p.id === projectId)
  const [picked, setPicked] = useState<{ id: string; how: TaskIn } | null>(null)
  useEffect(() => {
    setPicked((was) => (was?.id === id ? was : null))
  }, [id])
  const how = !phone && picked?.id === id ? picked.how : taskInHere(phone, wide)
  const open = id && project ? { id, project, how, setHow: (to: TaskIn) => setPicked({ id, how: to }) } : null
  /* A room can arrive before the task's card. Keep its read mark, focus and sound
     consistent with the requested view until the card answers. */
  return { open, how: open || pending ? how : null }
}
type OpenTask = NonNullable<ReturnType<typeof useOpenTask>['open']>

/** One of the project's short lists: from memory at once, and read again with what the project says. */
function useShort<T>(projectId: string, what: 'members' | 'lists' | 'labels', beat: number) {
  const key = `${what}:${projectId}`
  const [rows, setRows] = useState<T[]>(() => recall<T[]>(key) ?? [])
  const read = useCallback(
    () =>
      api<Record<string, T[]>>(`/projects/${projectId}/${what}`)
        .then((r) => setRows(remember(key, r[what] ?? [])))
        .catch(() => {}),
    [projectId, what, key],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: the beat is the trigger
  useEffect(() => void read(), [read, beat])
  return [rows, read] as const
}

/**
 * A task opened from a conversation, over it: the task's own screen, with
 * the conversation still there behind it. No list is behind this one, so
 * what it changes is told to the cards that name it instead.
 */
export function TaskOver({
  at: { id, project, how, setHow },
  me,
  revision,
  navigate,
}: {
  at: OpenTask
  me: NonNullable<AppState['me']>
  revision: number
  navigate: (to: Route) => void
}) {
  const [beat, setBeat] = useState(0)
  useEffect(() => hearProject(project.id, () => setBeat((b) => b + 1)), [project.id])
  const [people] = useShort<Person>(project.id, 'members', beat)
  const [lists] = useShort<Placed>(project.id, 'lists', beat)
  const [labels, readLabels] = useShort<Label>(project.id, 'labels', beat)

  /* The keyboard goes back to the card that was pressed, unless somebody
     has gone on to something else. */
  const from = useRef(document.activeElement)
  useEffect(
    () => () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && from.current instanceof HTMLElement) from.current.focus({ preventScroll: true })
      })
    },
    [],
  )

  const can = project.can ?? me.can
  return (
    <TaskDetail
      taskId={id}
      how={how}
      onHow={setHow}
      projectId={project.id}
      projectKey={project.key}
      people={people}
      lists={lists}
      allLabels={labels}
      onMakeLabel={async (name, color) => {
        const made = await api<Label>(`/projects/${project.id}/labels`, {
          method: 'POST',
          body: JSON.stringify({ name, ...(color ? { color } : {}) }),
        }).catch(() => null)
        if (made) await readLabels()
        return made
      }}
      revision={revision + beat}
      meId={me.actor.id}
      canWrite={me.can.includes('content.create')}
      canReadActivity={me.can.includes('activity.read')}
      canEditAny={can.includes('content.edit.said')}
      canApprove={can.includes('approval.answer')}
      canMerge={can.includes('pull.merge')}
      canMake={can.includes('task.create')}
      canDelete={can.includes('task.delete')}
      canRemind={can.includes('task.remind')}
      canVote={can.includes('task.vote')}
      onAllActivity={() => navigate({ view: 'projects', projectId: project.id, tool: 'activity' })}
      onOpen={(to) => openTaskOver(project.id, to)}
      onClose={closeTaskOver}
      onDelete={(gone, title) => {
        const going = api(`/tasks/${gone}`, { method: 'DELETE' })
        const again = () => taskChanged(gone)
        void going.then(again, () => {})
        offerUndo(TASKS.deletedOne(title), going, () => api(`/tasks/${gone}/restore`, { method: 'POST' }), again)
      }}
      behind={{
        write: (to, _change, send) => send().finally(() => taskChanged(to)),
        lay: () => {},
        settle: () => {},
        takeOff: () => () => {},
      }}
    />
  )
}
