import { TAB } from '../../data/api.js'
import { runHeard } from '../../data/runs.js'
import { keepOpen } from '../../data/socket.js'
import { anyWorking, readWorking } from '../../data/working.js'
import { fileGone } from '../FileDetail.jsx'
import { taskChanged } from '../TaskCard.jsx'

/**
 * Somebody else's change arrives without a reload.
 *
 * The socket carries the fact and this refetches — one path into the data
 * rather than two that can disagree. It is per project, not per workspace:
 * a workspace-wide subscription wakes every device for every change in
 * every project.
 *
 * Heard by an open project, and by a task open over a conversation, which
 * may be of a project that is not (`app/taskOver.tsx`). Answers how to stop.
 */
export function hearProject(projectId: string, again: () => void, onFileGone?: (id: string) => void): () => void {
  let statusSoon: ReturnType<typeof setTimeout> | null = null
  const word = (ev: MessageEvent) => {
    /*
     * Somebody else's change, not the echo of your own.
     *
     * Every mutation publishes, so without this every action you take
     * comes back as a message and refetches the screen you are already
     * looking at — a round trip and a re-render for something that has
     * already happened, arriving just late enough to land under whatever
     * you clicked next.
     */
    try {
      const e = JSON.parse(String(ev.data)) as {
        kind?: string
        payload?: {
          actor_id?: string
          tab?: string | null
          object_type?: string | null
          object_id?: string | null
          task_id?: string
          run_id?: string
        }
      }
      /* A run on a task changed or said a step: that task's run block
         reads its runs again, and nothing else does — a runner says a
         step every few seconds. */
      if (e.kind === 'agent.run') {
        if (e.payload?.task_id && e.payload.run_id) runHeard(e.payload.task_id, e.payload.run_id)
        return
      }
      /* What an agent says it is doing changed: that short list is read
         again, and nothing else — the board's columns are not read for
         it. */
      if (e.kind === 'agent.status') {
        /* Once a second and a half after the last word, not once per word:
           an agent changing its line on every call would have every open
           window read once per call. */
        if (statusSoon) clearTimeout(statusSoon)
        statusSoon = setTimeout(() => {
          statusSoon = null
          void readWorking()
        }, 1500)
        return
      }
      /* Any task card on the screen for it reads again — this tab's own
         change too, which the screen below ignores as an echo but a card
         in a room has not seen. `TaskCard.tsx`. */
      if (e.payload?.object_type === 'task' && e.payload.object_id) taskChanged(e.payload.object_id)
      /* A document deleted from another window is said gone where it is
         open — this tab's own delete has already left it. */
      if (e.kind === 'file.delete' && e.payload?.object_id) {
        const gone = e.payload.object_id
        fileGone(gone)
        /* And every list here, the rows past the first page too, which
           reading the list again does not reach. */
        onFileGone?.(gone)
      }
      /*
       * The echo is this tab's, not this person's.
       *
       * It was compared by `actor_id`, and that filtered out every
       * change the same person made from anywhere — so a phone and a
       * desktop signed in as one account each ignored the other's
       * moves and drifted apart until one was reloaded. Measured: a
       * card carried to the top on the desktop stayed third on the
       * phone.
       *
       * An event that names a tab is an echo only for that tab. One
       * that names none is news: every request this tab makes through
       * `api` says its tab, so a change with none came from elsewhere —
       * a token, an MCP agent, a script. It fell back to the person
       * once, and that ignored every change made through the person's
       * own MCP token: an agent connected as them moved the open task
       * Todo → Done and the screen kept saying Todo until a reload. The
       * few uploads this tab sends past `api` cost one read, which is
       * the safe way to be wrong.
       */
      if (e.payload?.tab === TAB) return
    } catch {
      // Unreadable: treat it as news, which is the safe way to be wrong.
    }
    later()
  }
  /*
   * Read once for a flurry, not once for each of it.
   *
   * Every change somebody else made read the screen again at once, so
   * twenty-five cards moved together were twenty-five reads for every
   * window on the project — a hundred windows, five thousand requests.
   * One read a beat after the first word, spread over a little more so
   * the windows do not all ask in the same instant; the words after it
   * are answered by the same read.
   */
  let soon: ReturnType<typeof setTimeout> | null = null
  const later = () => {
    if (soon) return
    soon = setTimeout(
      () => {
        soon = null
        again()
        /* A task finished takes away what an agent said about it. */
        if (anyWorking()) void readWorking()
      },
      200 + Math.random() * 600,
    )
  }
  /* Opened again when it drops, and the screen read again when it is back
     — whatever changed meanwhile was said to nobody. `data/socket.ts`. */
  const socket = keepOpen(`/ws/projects/${projectId}?tab=${TAB}`, word, again)
  return () => {
    if (soon) clearTimeout(soon)
    if (statusSoon) clearTimeout(statusSoon)
    socket.stop()
  }
}
