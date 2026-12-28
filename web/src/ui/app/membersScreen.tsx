import { doorsAway, membersDoor, staffAway } from '../../data/doors.js'
import { TOP_BAR } from '../../words/topBar.js'
import { FACTS, HEADS, PLACES, shortDay } from '../../data/words.js'
import { APP as W } from '../../words/app.js'
import { api } from '../../data/api.js'
import { useState } from 'react'
import { linkOf } from '../InviteDialog.jsx'
import { type Invitation, type Project } from './model.js'
import { reachOf, since, NoAgents, AgentPage } from '../Agents.jsx'
import { readAgentWork } from '../AgentWeek.jsx'
import { AGENTS } from '../../words/agents.js'
import { readPerson, warmPerson } from '../Stats.jsx'
import { CreateButton } from '../Create.jsx'
import { tabTo } from '../WindowTabs.jsx'
import { CHAT } from '../../words/chat.js'
import { CELL, RECORD, RecordTable } from '../RecordTable.jsx'
import { Avatar, Empty, PageHead, Segments, findField, writtenDay } from '../kit.jsx'
import { Icon } from '../glyphs.jsx'
import { Person } from './person.jsx'
import { type AppState } from './useAppState.js'
import { type AppLoad } from './useAppLoad.js'
import { type ShellParts } from './shellParts.jsx'

/**
 * People & Agents: the people and the agents in a tab each, found by name,
 * and the one picked on a page of their own.
 */
export function membersScreen({
  me,
  projects,
  people,
  navigate,
  beneath,
  view,
  agents,
  loadAgents,
  membersWhole,
  findPeople,
  setFindPeople,
  setAdding,
  setInvites,
  loadInvites,
  load,
  startDirect,
  canMembers,
  mayConnect,
  mayInvite,
  agentsHeld,
  agentOpen,
  onAgents,
  open_,
}: Pick<
  AppState,
  | 'projects'
  | 'people'
  | 'navigate'
  | 'beneath'
  | 'view'
  | 'agents'
  | 'loadAgents'
  | 'membersWhole'
  | 'findPeople'
  | 'setFindPeople'
  | 'setAdding'
  | 'setInvites'
  | 'loadInvites'
> & { me: NonNullable<AppState['me']> } & Pick<AppLoad, 'load'> &
  Pick<
    ShellParts,
    'startDirect' | 'canMembers' | 'mayConnect' | 'mayInvite' | 'agentsHeld' | 'agentOpen' | 'onAgents' | 'open_'
  >): React.ReactNode {
  if (view !== 'members' || !membersDoor(me.can)) return null
  /* One person or one agent, on a page of their own with the way back to the
     list they are in. */
  if (beneath.view === 'members' && beneath.actorId)
    return (
      <section data-foot className="h-full overflow-y-auto px-[var(--gutter)] pt-5 pb-8">
        {onAgents ? (
          agentOpen && (
            <AgentPage
              key={agentOpen.actor_id}
              agent={agentOpen}
              projects={projects}
              canStaff={me.can.includes('project.member.add')}
              onBack={() => navigate({ view: 'members', agents: true })}
              onGone={() => {
                navigate({ view: 'members', agents: true })
                void loadAgents()
                void load()
              }}
              /* Its face is in every list of people, and its places
                 in the project's own members: both asked again. */
              onChanged={async () => {
                await Promise.all([loadAgents(), load()])
              }}
              onAgain={loadAgents}
              onProject={(projectId) => navigate({ view: 'projects', projectId, tool: 'tasks' })}
              onOpen={(projectId, taskId) => navigate({ view: 'projects', projectId, tool: 'tasks', objectId: taskId })}
              onOpenIn={(projectId, tool, objectId) => navigate({ view: 'projects', projectId, tool, objectId })}
              onMessage={(actorId) => void startDirect(actorId, true)}
              /* Its tab is in the address: a press is a new entry,
                 so back returns to the tab before. */
              tab={beneath.tab}
              onTab={(tab) => navigate({ view: 'members', actorId: agentOpen.actor_id, ...(tab === 'overview' ? {} : { tab }) })}
            />
          )
        ) : (
          <div className="mx-auto w-full max-w-[1160px]">
            <Person
              who={people.find((p) => p.actor_id === beneath.actorId) ?? null}
              meId={me.actor.id}
              can={me.can}
              openLinks={open_.filter((i) => i.email === null).length}
              onChanged={async () => {
                await Promise.all([load(), loadInvites()])
                navigate({ view: 'members' })
              }}
              onReload={load}
              onBack={() => navigate({ view: 'members' })}
              onMessage={(actorId) => void startDirect(actorId)}
              onOpen={(projectId, taskId) => navigate({ view: 'projects', projectId, tool: 'tasks', objectId: taskId })}
              onProject={(projectId) => navigate({ view: 'projects', projectId, tool: 'tasks' })}
              allProjects={projects}
              staffAway={staffAway(me, `/${me.workspace.slug}/members/${beneath.actorId}`)}
            />
          </div>
        )}
      </section>
    )

  const q = findPeople.trim().toLowerCase()
  /* Invited and not in yet: nearly a member, so with the people. */
  const out = canMembers ? open_.filter((i) => !q || (i.email ?? W.anyoneWithTheLinkFound).toLowerCase().includes(q)) : []
  const everybody = canMembers ? people.filter((p) => !p.agent) : []
  const humans = everybody.filter((p) => !q || p.name.toLowerCase().includes(q))
  /* Agents in a tab beside the people, not among them: in that list an agent
     would have empty fields and the wrong buttons. */
  const bots = (agents ?? []).filter((a) => !q || a.name.toLowerCase().includes(q))
  const mayAdd = { people: mayInvite, agents: Boolean(mayConnect || agentsHeld) }
  const both = canMembers && (mayAdd.agents || (agents?.length ?? 0) > 0)
  const asked = canMembers && !(both && beneath.view === 'members' && beneath.agents) ? 'people' : 'agents'
  /* What a search found is shown whichever tab it is in. */
  const found = { people: humans.length + out.length, agents: bots.length }
  const other = asked === 'people' ? 'agents' : 'people'
  const tab = q && both && !found[asked] && found[other] ? other : asked
  const add = mayAdd[tab] ? tab : mayAdd.people ? 'people' : mayAdd.agents ? 'agents' : null
  const away = !add && doorsAway(me).invite
  return (
    <div data-foot className="h-full overflow-y-auto px-[var(--gutter)] pb-[var(--gutter)] sm:[scrollbar-gutter:stable]!">
      <div data-members-column className="mx-auto flex w-full max-w-[1160px] flex-col gap-4">
        <PageHead
          title={PLACES.members}
          under={
            <span className="truncate">
              {membersWhole
                ? [...(canMembers ? [CHAT.people(everybody.length)] : []), ...(agents?.length ? [W.nAgents(agents.length)] : [])].join(
                    ' · ',
                  ) || '\u00a0'
                : '\u00a0'}
            </span>
          }
          action={
            add ? (
              /* One window for both, opened at the tab this one asks for. */
              <CreateButton
                testId="members-add"
                label={add === 'people' ? W.invitePeople : AGENTS.connect}
                onClick={() => setAdding(add)}
              />
            ) : (
              /* On a workspace's own domain, which keeps inviting shut: a link
               to this screen at usetuff.com, with the arrow that says it
               leaves. */
              away && (
                <a
                  data-control
                  data-testid="members-add-away"
                  href={away}
                  target="_blank"
                  rel="noreferrer"
                  title={TOP_BAR.opensAt(new URL(away).host)}
                  aria-label={`${W.invitePeople} — ${TOP_BAR.opensAt(new URL(away).host)}`}
                  className="flex h-8 shrink-0 items-center gap-2 rounded-[var(--r-row)] bg-track px-3 text-sm font-medium text-ink"
                >
                  {W.invitePeople}
                  <Icon name="away" size={14} className="text-ink-2" />
                </a>
              )
            )
          }
        >
          {both && (
            <Segments
              line
              iconSize={16}
              className="grow [&>button:first-child]:-ml-2"
              items={[
                { key: 'people' as const, label: W.groupPeople, icon: 'people', testId: 'members-tab-people' },
                { key: 'agents' as const, label: W.groupAgents, icon: 'spark', testId: 'members-tab-agents' },
              ]}
              value={tab}
              onPick={(t) => {
                setFindPeople('')
                navigate({ view: 'members', ...(t === 'agents' ? { agents: true as const } : {}) })
              }}
            />
          )}
        </PageHead>
        {/* Found by name — a workspace is not a short list. */}
        <label className="flex h-8 w-60 max-sm:w-full items-center gap-2 rounded-[var(--r-row)] bg-track px-2.5 text-ink-3">
          <Icon name="search" size={14} />
          <input
            {...findField}
            data-testid="find-members"
            value={findPeople}
            onChange={(e) => setFindPeople(e.target.value)}
            placeholder={PLACES.findSomebody}
            className="h-full min-w-px flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-[var(--ink-3)]"
          />
        </label>
        {/* Drawn whole: the people, the invitations and the agents together —
          `useWhole`. */}
        {!membersWhole ? null : q && !found[tab] ? (
          <Empty>{W.noOneByThatName}</Empty>
        ) : tab === 'agents' ? (
          bots.length ? (
            <RecordTable heads={[AGENTS.name, AGENTS.reachedHead, W.colConnectedBy, W.colActive]}>
              {bots.map((a) => (
                <button
                  key={a.actor_id}
                  data-agent={a.actor_id}
                  data-row
                  onClick={() => navigate({ view: 'members', actorId: a.actor_id })}
                  {...tabTo({ view: 'members', actorId: a.actor_id }, a.name)}
                  /* Read ahead under the pointer, so its page opens whole. */
                  onPointerEnter={() => {
                    void readPerson(a.actor_id).catch(() => {})
                    void readAgentWork(a.actor_id, 'week').catch(() => {})
                  }}
                  className={RECORD}
                >
                  <Named name={a.name} under={a.description} phone={reachOf(a)}>
                    <Avatar name={a.name} id={a.actor_id} url={a.avatar_url ?? null} size={26} on="var(--panel)" />
                  </Named>
                  <span className={CELL}>{reachOf(a)}</span>
                  <span className={CELL}>{a.created_by_name}</span>
                  <span className={CELL}>{a.active_at ? since(a.active_at) : AGENTS.neverActive}</span>
                </button>
              ))}
            </RecordTable>
          ) : (
            agents && <NoAgents canConnect={mayAdd.agents} onConnect={() => setAdding('agents')} />
          )
        ) : (
          <>
            <RecordTable heads={[AGENTS.name, FACTS.role, W.colJoined]}>
              {humans.map((p) => {
                const said = p.role === 'owner' ? W.owner : p.role !== 'member' ? W.role(p.role) : p.client ? W.client : W.member
                const joined = p.joined_at ? writtenDay(p.joined_at.slice(0, 10)) : ''
                return (
                  <button
                    key={p.actor_id}
                    data-person
                    data-row
                    data-actor={p.actor_id}
                    onClick={() => navigate({ view: 'members', actorId: p.actor_id })}
                    {...tabTo({ view: 'members', actorId: p.actor_id }, p.name)}
                    /* Read ahead under the pointer, so the page opens whole —
                       and the first few before anybody points (`warmPerson`). */
                    ref={(el) => {
                      if (el) warmPerson(p.actor_id)
                    }}
                    onPointerEnter={() => void readPerson(p.actor_id).catch(() => {})}
                    className={RECORD}
                  >
                    <Named name={p.name} under={p.title} phone={[said, joined].filter(Boolean).join(' · ')}>
                      <Avatar
                        name={p.name}
                        id={p.actor_id}
                        url={p.avatar_url}
                        size={26}
                        on="var(--panel)"
                        {...(p.presence ? { presence: p.presence } : {})}
                      />
                    </Named>
                    <span className={CELL}>{said}</span>
                    <span className={CELL}>{joined}</span>
                  </button>
                )
              })}
            </RecordTable>
            {out.length > 0 && (
              <section className="mt-2 flex flex-col gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                  {HEADS.invitationsOut}
                  <span className="font-medium tabular-nums text-ink-3">{out.length}</span>
                </h2>
                <RecordTable>
                  {out.map((i) => (
                    <OutInvite
                      key={i.id}
                      invite={i}
                      projects={projects}
                      onRevoke={async () => {
                        setInvites((had) => (had ?? open_).filter((x) => x.id !== i.id))
                        await api(`/invites/${i.id}/revoke`, { method: 'POST' }).catch(() => null)
                        await loadInvites()
                      }}
                      onAgain={loadInvites}
                    />
                  ))}
                </RecordTable>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Who a row is about: the face, the name, and a quiet line under it — on a phone, the facts of the columns it has no room for. */
function Named({
  name,
  under,
  phone,
  children,
}: {
  name: string
  under: string | null | undefined
  phone: string
  children: React.ReactNode
}) {
  return (
    <span className="flex min-w-px items-center gap-3">
      {children}
      <span className="flex min-w-px flex-1 flex-col">
        <span className="truncate text-base font-medium text-ink">{name}</span>
        {under && <span className="truncate text-xs text-ink-3 max-sm:hidden">{under}</span>}
        <span className="truncate text-xs text-ink-3 sm:hidden">{phone}</span>
      </span>
    </span>
  )
}

/**
 * An invitation still out, with what can be done to it: revoked, or sent
 * again. Only its hash is
 * kept, so its link cannot be shown again: a link with no address is
 * copied new, and the screen says the old one stopped.
 */
const told = new Map<string, string>()

function OutInvite({
  invite: i,
  projects,
  onRevoke,
  onAgain,
}: {
  invite: Invitation
  projects: Project[]
  onRevoke: () => Promise<void>
  onAgain: () => Promise<void>
}) {
  /* What was said about the one this replaced: sent again, it is a new
     invitation with a new id, and the row drawn for it is a new row. */
  const [said, setSaid] = useState<string | null>(() => told.get(i.id) ?? null)
  const [busy, setBusy] = useState(false)
  async function again() {
    if (busy) return
    setBusy(true)
    setSaid(null)
    try {
      const r = await api<{ id: string; token: string; mailed: boolean }>(`/invites/${i.id}/resend`, { method: 'POST' })
      if (r.token) await navigator.clipboard?.writeText(linkOf(r.token)).catch(() => undefined)
      const now = r.token ? W.newLinkCopied : r.mailed ? W.sentAgain : W.couldntSendAgain
      told.set(r.id, now)
      setSaid(now)
      await onAgain()
    } catch {
      setSaid(W.couldntSendAgain)
    } finally {
      setBusy(false)
    }
  }
  /* Behind the pointer where there is one; a finger has no hover, so there it stays. */
  const quiet =
    'shrink-0 text-xs transition-opacity group-focus-within:opacity-100 mouse:opacity-0 mouse:on-group-hover:opacity-100 text-ink-3'
  return (
    <div data-invite className="group flex min-h-[52px] w-full items-center gap-3 px-4 py-2">
      <span className="size-[26px] shrink-0 rounded-full border border-dashed border-[var(--ink-3)] opacity-60" />
      <span className="flex min-w-px flex-1 flex-col gap-0.5">
        {/* What can be done on the name's line, so what the invitation
            holds has the whole width under it. */}
        <span className="flex items-center gap-2">
          <span className="min-w-px flex-1 truncate text-base text-ink">{i.email ?? W.anyoneWithTheLink}</span>
          {/* Its link went with the workspace's own domain: the press it
              needs is in sight, not behind the pointer. */}
          <button
            data-testid="resend-invite"
            data-send-again={i.send_again ? '' : undefined}
            title={i.email ? undefined : W.copyNewLinkHint}
            disabled={busy}
            className={i.send_again ? 'shrink-0 text-xs text-accent' : quiet}
            onClick={() => void again()}
          >
            {i.send_again ? W.sendAgain : i.email ? W.resend : W.copyNewLink}
          </button>
          <button data-testid="revoke-invite" className={quiet} onClick={() => void onRevoke()}>
            {W.revoke}
          </button>
        </span>
        <span data-invite-said={said ? '' : undefined} className="truncate text-badge text-ink-3">
          {said ??
            (i.send_again ? W.linkStopped : null) ??
            [
              i.role === 'owner' ? W.owner : W.member,
              i.project_ids.length
                ? i.project_ids
                    .map((id) => projects.find((p) => p.id === id)?.name)
                    .filter(Boolean)
                    .join(', ') || W.nProjects(i.project_ids.length)
                : W.noProjectsYet,
              W.until(shortDay(new Date(i.expires_at))),
            ].join(' · ')}
        </span>
      </span>
    </div>
  )
}
