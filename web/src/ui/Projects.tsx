import { useCallback, useEffect, useState } from 'react'
import { recall, remember } from '../data/memory.js'
import { HEADS, MAKE, SAYS, shortDay } from '../data/words.js'
import { PROJECTS_SAID as W } from '../words/projects.js'
import { APP } from '../words/app.js'
import { REPORTS } from '../words/reports.js'
import type { ProjectInList, Report, ReportProject } from '@tracker/shared-schema'
import { api, everyPage } from '../data/api.js'
import { REPORTS_DASHBOARD, ahead, known } from '../data/ahead.js'
import { NewButton } from './New.jsx'
import { EmptyState, PageHead, Popover, Segments } from './kit.jsx'
import { RecordTable } from './RecordTable.jsx'
import { Icon, type IconName, ProjectMark, markOf } from './icons.jsx'
import { LeaveDialog } from './LeaveProject.jsx'
import { PROJECT_SAID } from '../words/project.js'
import { BOARD_SHARING } from '../words/publicBoard.js'
import { tabTo } from './WindowTabs.jsx'

/* From the contract — `shared-schema/src/responses.ts`. Three screens each
   kept their own Project, differing only in what they left out. */
type Project = ProjectInList
type Deleted = { id: string; name: string; deleted_at: string }

/** "19 Oct". */
const day = (s: string | null | undefined) => (s ? shortDay(new Date(s)) : '')

/* A row's actions, in place of its facts while the pointer is on it: kept
   in the layout but invisible, they pushed the facts away from the edge
   they belong at. */
function Acts({ children }: { children: React.ReactNode }) {
  return <span className="ml-auto hidden shrink-0 items-center gap-1 on-group-hover:flex group-focus-within:flex">{children}</span>
}

/*
 * What is put away — the archive and the bin — read beside each other and
 * kept. They were read one after the other when the screen opened, so the
 * fold under the list grew in two round trips after the list: a few
 * milliseconds on a laptop, a row popping in on the deployment. Read on the
 * door while the pointer is on it now, and the screen waits for it (up to
 * 400 ms) on a first visit.
 */
type PutAway = { archived: Project[]; deleted: Deleted[] }
const PUT_AWAY = 'projects:put-away'
let readingPutAway: Promise<PutAway> | null = null
export function readPutAway(canManage: boolean): Promise<PutAway> {
  readingPutAway ??= Promise.all([
    everyPage<Project>('/projects?archived=true', 'projects') as Promise<{ projects: Project[] }>,
    canManage ? api<{ projects: Deleted[] }>('/projects/deleted') : Promise.resolve({ projects: [] as Deleted[] }),
  ])
    .then(([a, d]) => remember<PutAway>(PUT_AWAY, { archived: a.projects, deleted: d.projects }))
    .finally(() => {
      readingPutAway = null
    })
  return readingPutAway
}

/** How long a project in the bin has before it is cleared out for good. */
function left(deletedAt: string): string {
  const days = 30 - Math.floor((Date.now() - Date.parse(deletedAt)) / 86_400_000)
  if (days <= 0) return W.lessThanADay
  return W.daysLeft(days)
}

/**
 * Every project, including the ones that are out of the way —
 * `docs/specs/projects-index.md`.
 *
 * The sidebar was the only list there was, and a sidebar is a place for the
 * handful you are working in this week — not an index. Archived and deleted
 * projects had nowhere at all: deleting said it was reversible and nothing
 * could reverse it, which is a promise the product was not keeping.
 */
export function Projects({
  projects,
  loaded,
  canManage,
  canReports,
  onOpen,
  onCreate,
  onChanged,
  meId,
  owner,
}: {
  /** Who is looking, for taking themselves off a project. */
  meId: string
  /** The workspace's owner, who still sees a project after leaving it. */
  owner: boolean
  projects: Project[]
  /** Whether the list has arrived. Empty and not-yet-known are different. */
  loaded: boolean
  canManage: boolean
  /** Whether how far each has got may be read: the figures are Reports'. */
  canReports: boolean
  onOpen: (id: string) => void
  /** Called after one was made, to bring the new list in. */
  onCreate: () => Promise<void>
  onChanged: () => Promise<void>
}) {
  const [archived, setArchived] = useState<Project[]>(() => recall<PutAway>(PUT_AWAY)?.archived ?? [])
  const [deleted, setDeleted] = useState<Deleted[]>(() => recall<PutAway>(PUT_AWAY)?.deleted ?? [])
  /* Whether the fold under the list may be drawn: known, read, or 400 ms. */
  const [whole, setWhole] = useState(() => recall<PutAway>(PUT_AWAY) !== null)
  useEffect(() => {
    if (whole) return
    const t = setTimeout(() => setWhole(true), 400)
    return () => clearTimeout(t)
  }, [whole])
  /* The archive and the bin are pages of their own behind the tabs: they are
     for tidying up, and there only when they hold something. */
  const [tab, setTab] = useState<'live' | 'archived' | 'bin'>('live')
  const held = { live: 1, archived: archived.length, bin: deleted.length }
  const on = held[tab] > 0 ? tab : 'live'
  const [figures, setFigures] = useState<readonly ReportProject[]>(() =>
    canReports ? (known<Report>(REPORTS_DASHBOARD)?.dashboard?.projects ?? []) : [],
  )
  /* The one row whose Delete for good has been pressed once: the second
     press does it, anything else lets it go. `projects-index.md`. */
  const [arming, setArming] = useState<string | null>(null)
  /* The project being left, while its window asks. */
  const [leaving, setLeaving] = useState<Project | null>(null)
  useEffect(() => {
    if (!arming) return
    const t = setTimeout(() => setArming(null), 4000)
    return () => clearTimeout(t)
  }, [arming])

  const load = useCallback(async () => {
    const [r] = await Promise.all([
      readPutAway(canManage),
      canReports &&
        ahead<Report>(REPORTS_DASHBOARD)
          .then((d) => setFigures(d.dashboard?.projects ?? []))
          .catch(() => {}),
    ]).finally(() => setWhole(true))
    setArchived(r.archived)
    setDeleted(r.deleted)
  }, [canManage, canReports])
  useEffect(() => void load().catch(() => {}), [load])

  /* One act on a row, then both lists asked again — the app's and this
     screen's own. */
  const act =
    (path: string, method: 'POST' | 'DELETE' = 'POST') =>
    async () => {
      await api(path, { method })
      await onChanged()
      await load()
    }

  /* An action on a row, in the lists' own shape — grey, sentence case,
     with the pointer on it. */
  const action = (testId: string, said: React.ReactNode, run: () => Promise<void>, tone?: 'danger') => (
    <button
      data-testid={testId}
      onClick={(e) => {
        e.stopPropagation()
        void run()
      }}
      className="h-7 rounded-[var(--r-row)] px-2 text-sm transition-colors mouse:hover:bg-[var(--hover)]"
      style={{ color: tone === 'danger' ? 'var(--danger)' : 'var(--ink-3)' }}
    >
      {said}
    </button>
  )

  return (
    <div className="flex h-full flex-col">
      <div data-foot className="min-h-0 flex-1 overflow-y-auto px-[var(--gutter)] pb-10">
        <div data-surface-content className="flex w-full flex-col gap-4">
          <PageHead
            title={HEADS.projects}
            under={loaded && projects.length > 0 && APP.nProjects(projects.length)}
            action={canManage && <NewButton label={MAKE.newProject} what={{ kind: 'project' }} onMade={onCreate} />}
          >
            {whole && (archived.length > 0 || deleted.length > 0) && (
              <Segments
                line
                iconSize={16}
                className="grow [&>button:first-child]:-ml-2"
                items={[
                  { key: 'live' as const, label: HEADS.projects, icon: 'folder' as const, testId: 'projects-live' },
                  ...(archived.length > 0
                    ? [
                        {
                          key: 'archived' as const,
                          label: `${HEADS.archived} · ${archived.length}`,
                          icon: 'history' as const,
                          testId: 'projects-archived',
                        },
                      ]
                    : []),
                  ...(deleted.length > 0
                    ? [{ key: 'bin' as const, label: `${HEADS.bin} · ${deleted.length}`, icon: 'trash' as const, testId: 'projects-bin' }]
                    : []),
                ]}
                value={on}
                onPick={setTab}
              />
            )}
          </PageHead>
          {on === 'live' && loaded && projects.length === 0 && (
            <EmptyState
              art="crate"
              title={W.noProjectsYet}
              action={
                canManage ? (
                  <NewButton label={MAKE.newProject} testId="empty-new-project" what={{ kind: 'project' }} onMade={onCreate} />
                ) : undefined
              }
            >
              {W.whatAProjectIs}
            </EmptyState>
          )}

          {on === 'live' && whole && projects.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(290px,100%),1fr))] gap-3">
              {projects.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  figures={figures.find((f) => f.id === p.id)}
                  onOpen={() => onOpen(p.id)}
                  acts={[
                    ...(canManage
                      ? [
                          { testId: 'archive-row', icon: 'folder' as const, said: W.archive, run: act(`/projects/${p.id}/archive`) },
                          { testId: 'bin-row', icon: 'trash' as const, said: W.moveToBin, run: act(`/projects/${p.id}`, 'DELETE') },
                        ]
                      : []),
                    /* Leaving lives here and nowhere else — behind the card's
                       own ⋯, then the window that says what it does. */
                    ...(p.can?.includes('project.leave')
                      ? [{ testId: 'leave-project', icon: 'close' as const, said: PROJECT_SAID.leaveProject, run: () => setLeaving(p) }]
                      : []),
                  ]}
                />
              ))}
            </div>
          )}

          {on === 'archived' && (
            <RecordTable>
              {archived.map((p) => (
                /* Pressed, it opens as it was — `projects-index.md`. */
                <div
                  key={p.id}
                  data-row
                  data-archived-row
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpen(p.id)}
                  onKeyDown={(e) => e.key === 'Enter' && onOpen(p.id)}
                  className="group flex min-h-[52px] cursor-pointer items-center gap-3 px-4"
                >
                  <span className="flex opacity-60">
                    <ProjectMark {...markOf(p)} size={24} />
                  </span>
                  <span className="min-w-px flex-1 truncate text-base text-ink-2">{p.name}</span>
                  <span className="ml-auto shrink-0 text-sm group-focus-within:hidden on-group-hover:hidden text-ink-3">
                    {p.archived_at ? W.archivedOn(day(p.archived_at)) : ''}
                  </span>
                  {canManage && (
                    <Acts>
                      {action('put-back', W.unarchive, act(`/projects/${p.id}/unarchive`))}
                      {action('bin-archived', W.moveToBin, act(`/projects/${p.id}`, 'DELETE'), 'danger')}
                    </Acts>
                  )}
                </div>
              ))}
            </RecordTable>
          )}

          {on === 'bin' && (
            <section className="flex flex-col gap-3">
              <p className="text-sm text-ink-2">{SAYS.clearedOutAfterThirty}</p>
              <RecordTable>
                {deleted.map((p) => (
                  <div
                    key={p.id}
                    data-deleted-row
                    onMouseLeave={() => arming === p.id && setArming(null)}
                    className="group flex min-h-[52px] items-center gap-3 px-4"
                  >
                    <span className="min-w-px flex-1 truncate text-base text-ink-3">{p.name}</span>
                    <span className="ml-auto shrink-0 text-sm tabular-nums group-focus-within:hidden on-group-hover:hidden text-ink-3">
                      {W.deletedOn(day(p.deleted_at), left(p.deleted_at))}
                    </span>
                    <Acts>
                      {action('restore', W.restore, act(`/projects/${p.id}/restore`))}
                      {/* Twice, because it is the one act here that cannot
                            be taken back. Both words are laid in one cell, so
                            the first press does not move the button under the
                            pointer that has to press it again. */}
                      {action(
                        'delete-forever',
                        <span className="grid">
                          <span style={{ gridArea: '1 / 1', visibility: arming === p.id ? 'hidden' : 'visible' }}>
                            {W.deletePermanently}
                          </span>
                          <span style={{ gridArea: '1 / 1', visibility: arming === p.id ? 'visible' : 'hidden' }}>{W.pressAgain}</span>
                        </span>,
                        async () => {
                          if (arming !== p.id) return setArming(p.id)
                          setArming(null)
                          await act(`/projects/${p.id}/forever`, 'DELETE')()
                        },
                        'danger',
                      )}
                    </Acts>
                  </div>
                ))}
              </RecordTable>
            </section>
          )}
        </div>
      </div>
      {leaving && (
        <LeaveDialog
          project={leaving}
          meId={meId}
          owner={owner}
          onClose={() => setLeaving(null)}
          onLeft={() => {
            setLeaving(null)
            void onChanged()
          }}
        />
      )}
    </div>
  )
}

type Act = { testId: string; icon: IconName; said: string; run: () => void }

/**
 * A project as a card: its mark and name, what it is, how far it has got and
 * what is late. The whole card opens it; what can be done to it is behind
 * its ⋯.
 */
function ProjectCard({
  project: p,
  figures,
  onOpen,
  acts,
}: {
  project: Project
  figures: ReportProject | undefined
  onOpen: () => void
  acts: Act[]
}) {
  const done = figures?.total ? Math.round((figures.done / figures.total) * 100) : 0
  return (
    <div
      data-project-row
      {...tabTo({ view: 'projects', projectId: p.id }, p.name)}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className="flex min-w-0 cursor-pointer flex-col gap-3 rounded-[var(--r-card)] bg-panel p-3.5 text-left transition-[outline-color] mouse:hover:outline-line-strong"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <ProjectMark {...markOf(p)} size={28} />
        <span className="min-w-px truncate text-base font-semibold text-ink">{p.name}</span>
        {/* Its board on the web: said where it is listed, so nobody shares
            one and forgets. */}
        {p.public_board && (
          <span data-project-public title={BOARD_SHARING.shared} className="inline-flex shrink-0 text-accent">
            <Icon name="globe" size={14} />
          </span>
        )}
        <span className="flex-1" />
        {acts.length > 0 && (
          /* The card opens on a press; this press is the menu's. */
          <span className="-mr-1 flex shrink-0" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <Popover
              shape="bare"
              width={200}
              align="right"
              testId="project-row-menu"
              said={W.more}
              label={
                <span data-control className="flex size-7 items-center justify-center rounded-[var(--r-row)] text-ink-3">
                  <Icon name="ellipsis" size={16} />
                </span>
              }
            >
              {(close) => (
                <div data-menu className="py-1">
                  {acts.map((a) => (
                    <button
                      key={a.testId}
                      data-row
                      data-testid={a.testId}
                      onClick={() => {
                        close()
                        a.run()
                      }}
                      className={`flex w-full items-center gap-3 px-3 text-left text-base ${a.testId === 'archive-row' ? 'text-ink' : 'text-danger'}`}
                      style={{ height: 'var(--row-h)' }}
                    >
                      <Icon name={a.icon} size={16} />
                      {a.said}
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          </span>
        )}
      </div>
      {/* Two lines kept whether or not they are filled, so the cards of a row
          line up; a phone has one card to a row. */}
      <p className="line-clamp-2 min-h-[2.9em] max-sm:min-h-0 max-sm:empty:hidden text-sm leading-[1.45] text-ink-2">{p.description}</p>
      {figures && (
        <div className="flex items-center gap-2.5 text-xs tabular-nums text-ink">
          <span aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-track">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${done}%` }} />
          </span>
          {done}%
        </div>
      )}
      <div className="flex h-4 items-center gap-2.5 text-xs tabular-nums text-ink-3">
        <span className="font-mono">{p.key}</span>
        {figures && (
          <span className="flex items-center gap-1.5">
            <Icon name="tasks" size={13} />
            {figures.done}/{figures.total}
          </span>
        )}
        {!!figures?.late && <span className="text-due">{REPORTS.late(figures.late)}</span>}
      </div>
    </div>
  )
}
