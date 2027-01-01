/**
 * How a task opens: beside the work, in the middle over it, or as the whole
 * page. A person's own answer, kept on this device as the theme is — nothing
 * anybody else has to agree about. `docs/specs/task-peek.md`.
 */
export type TaskIn = 'side' | 'centre' | 'full'

/** How wide the one beside the work is — `FRAME.side` in `ui/TaskDetail.tsx`. */
export const TASK_SIDE = 620

const KEY = 'open-tasks-in'

/** What was chosen here, or null: beside the work where the window has room. */
export function readTaskIn(): TaskIn | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'side' || v === 'centre' || v === 'full' ? v : null
  } catch {
    return null
  }
}

/** How one opens here: a phone has room for the page alone, and a narrow window starts with it. */
export const taskInHere = (phone: boolean, wide: boolean): TaskIn => (phone ? 'full' : (readTaskIn() ?? (wide ? 'side' : 'full')))

export function writeTaskIn(to: TaskIn): void {
  try {
    localStorage.setItem(KEY, to)
  } catch {
    // Blocked storage: tasks keep opening as they did.
  }
}
