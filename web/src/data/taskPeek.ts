/**
 * How a task opens: beside the work, in the middle over it, or as the whole
 * page. A person's own answer, kept on this device as the theme is — nothing
 * anybody else has to agree about. `docs/specs/task-peek.md`.
 */
export type TaskIn = 'side' | 'centre' | 'full'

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

export function writeTaskIn(to: TaskIn): void {
  try {
    localStorage.setItem(KEY, to)
  } catch {
    // Blocked storage: tasks keep opening as they did.
  }
}
