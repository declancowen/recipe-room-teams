import { desktopBridge } from '../data/desktopBridge.js'
import { useEffect, useRef, useState } from 'react'
import { BAR, HEADS, MAKE, MORE } from '../data/words.js'
import { TOP_BAR as W } from '../words/topBar.js'
import { INSTANCE } from '../words/instance.js'
import { api, setSession, type Session } from '../data/api.js'
import { knownWorkspaces, refreshWorkspaces, useWorkspaces, waitingElsewhere, type Workspace } from '../data/workspaces.js'
import { instanceReads, sectionReads, warm } from '../data/ahead.js'
import { doorSection } from '../data/settings.js'
import { SETTINGS } from '../words/settings.js'
import { Avatar, Fluid, Over, Popover } from './kit.jsx'
import { Icon, type IconName } from './glyphs.jsx'
import { Glass } from './Glass.jsx'
import { MarkWithDot, type WorkspaceLook } from './WorkspaceMark.jsx'
import { NewWorkspace } from './NewWorkspace.jsx'
import { applyTheme, readTheme, watchSystem } from '../data/theme.js'
import type { Presence } from './kit.jsx'
import { edition } from '../edition.jsx'
import { securityDue, type ServerVersion } from '../data/release.js'
import { Dot } from './Instance.jsx'

/**
 * The bar across the top.
 *
 * Who you are working as, the thing you make most, where you ask a question,
 * and at the far end what is addressed to you, the door into Settings and
 * who you are. All of it is about the window rather than a place in it,
 * which is why none of it is in the column any more.
 */
export function TopBar({
  me,
  title,
  onUnder,
  onMakeSlot,
  waiting,
  tabs,
  view,
  wide,
  onView,
  onMake,
  onDrawer,
  onSignOut,
  onChanged,
  phone = false,
  onBack,
}: {
  me: {
    actor: {
      id: string
      name: string
      avatar_url?: string | null
      presence?: Presence
      chosen?: 'away' | 'busy' | null
    }
    workspace: { id: string; name: string; slug: string; domain_stopped?: boolean | undefined } & Omit<WorkspaceLook, 'id' | 'name'>
    role: string
    can?: string[]
    /** On a workspace's own domain, what teams.reciperoom.io would allow — `doorsAway`. */
    can_off_host?: string[]
    /** Your own server's version, to its owners only. */
    server?: ServerVersion
  }
  /** What a phone's bar is named by: the project, or the screen. */
  title?: React.ReactNode
  /** Where a page puts the line under that name, and the one thing it makes — `BarSlots`. */
  onUnder?: (el: HTMLElement | null) => void
  onMakeSlot?: (el: HTMLElement | null) => void
  /** How much is addressed to this person and unread. */
  waiting: number
  /** The window's tabs, which a wide window's bar begins with — `WindowTabs`. */
  tabs?: React.ReactNode
  view: string
  wide: boolean
  onView: (v: 'search' | 'notifications' | 'settings' | 'admin' | 'instance') => void
  onMake: () => void
  /** The way to the column on a screen that does not have one. */
  onDrawer: () => void
  onSignOut: () => void
  /** Something about this person changed and the shell should read it again. */
  onChanged: () => Promise<void> | void
  /** A phone: the places are tabs along the foot, so neither the menu
      button nor the search glyph is up here. */
  phone?: boolean
  /** The way back out of a screen the tabs step aside for — a room. */
  onBack?: (() => void) | undefined
}) {
  const desktop = Boolean(desktopBridge())
  const strip = wide || desktop
  const security = securityDue(me.server) && Boolean(me.can?.includes('instance'))
  /* The workspace's own domain stopped, to whoever may put it right: the
     red dot on the gear. */
  const stopped = Boolean(me.workspace.domain_stopped && me.can?.includes('workspace.domain'))
  /* While nobody has overruled it, follow the machine — otherwise "Auto"
     means "whatever it was when this tab opened". Applied once on the way in
     as well: the shell set the window's bar from a pair of hexes written
     before the stylesheet arrived, and this is the first moment the real
     token can be read. */
  useEffect(() => {
    applyTheme(readTheme())
    return watchSystem()
  }, [])

  return (
    <div
      data-top-bar
      data-panel
      /* On a wide window it is the strip of tabs too, on the sidebar's ground:
         one row of chrome, and the work is a sheet under it. */
      data-tab-strip={strip ? '' : undefined}
      className={`relative z-30 flex shrink-0 items-center bg-canvas ${strip ? 'h-11 gap-1' : phone ? 'gap-2 px-[var(--edge)] pt-[var(--edge)] pb-[var(--lift)]' : 'h-12 gap-2 px-3'}`}
      /*
        On a phone, in from the glass by what the work below is in from it
        — `--edge`, the shell's lift and the gutter inside it, one token so
        the two cannot drift apart again. At twelve the place's name stood
        four to the left of every line under it. And as far down from the
        top of the window as in from its sides, with the lift under it: the
        sheet starts there, and its own inset is the rest of the step to
        the work.
      */
    >
      {phone && onBack && (
        <button
          data-testid="bar-back"
          data-touch
          aria-label={W.back}
          onClick={onBack}
          data-control
          className="flex size-8 shrink-0 items-center justify-center text-ink-2"
          style={{ borderRadius: 'var(--r-row)' }}
        >
          <Icon name="chevL" size={16} />
        </button>
      )}
      {!strip && !phone && (
        <button
          data-testid="open-drawer"
          data-touch
          aria-label={BAR.openTheNavigation}
          onClick={onDrawer}
          data-control
          className="flex size-8 shrink-0 items-center justify-center text-ink-2"
          style={{ borderRadius: 'var(--r-row)' }}
        >
          <Icon name="list" size={16} />
        </button>
      )}

      {/*
        On a phone the bar is named by where you are — the project, or the
        screen — and the workspace, making a task and the theme are in the
        menu down the side. They were six controls and a search squeezed
        into 390 pixels above a strip that said the project's name again.
        One band now.
      */}
      {strip ? (
        tabs
      ) : (
        <div data-bar-title className="min-w-px flex-1">
          <div
            className="flex min-w-px items-center gap-2 text-lg leading-6 font-semibold text-ink"
            style={{ letterSpacing: 'var(--track-title)' }}
          >
            {title}
          </div>
          <div ref={onUnder} data-bar-under className="truncate text-sm leading-4 text-ink-2 empty:hidden" />
        </div>
      )}
      {!strip && !phone && <div ref={onMakeSlot} className="mr-1 flex shrink-0 items-center gap-2 empty:hidden" />}

      {/*
        Search, a glyph like the ones after it: pressing it opens the
        palette, which is the only search in the product.
      */}
      {!phone && (
        <button
          data-control
          data-testid="nav-search"
          data-touch
          aria-label={BAR.search}
          title={MORE.searchTip}
          onClick={() => onView('search')}
          className="flex size-8 shrink-0 items-center justify-center text-ink-2 transition-colors hover:text-ink"
          style={{ borderRadius: 'var(--r-row)', background: view === 'search' ? 'var(--hover)' : undefined }}
        >
          <Icon name="search" size={14} />
        </button>
      )}

      {/* Offline is said by the band across the top of the window —
          `OfflineBand`, `docs/specs/offline.md` — and only there. */}
      {/* Making a task, from wherever you are. The word is on the page's own
          button, `New task` at the head of a list of them. */}
      {/* Whatever the edition says at the head of the right-hand glyphs —
          on the service, the way up a plan for whoever pays. */}
      {wide && edition.BarUpgrade && <edition.BarUpgrade me={me} />}
      {wide && (
        <button
          data-control
          data-testid="new-anything"
          data-touch
          aria-label={MAKE.newTask}
          title={MORE.newTaskTip}
          onClick={onMake}
          className="flex size-8 shrink-0 items-center justify-center text-ink-2 transition-colors hover:text-ink"
          style={{ borderRadius: 'var(--r-row)' }}
        >
          <Icon name="compose" size={16} />
        </button>
      )}

      {/* Everything from here is about the person rather than about the
          work, in the order of how often it is reached for. */}
      <button
        data-control
        data-testid="nav-notifications"
        data-touch
        aria-label={waiting > 0 ? W.unread(waiting) : W.notifications}
        title={HEADS.notifications}
        onClick={() => onView('notifications')}
        className="relative flex size-8 shrink-0 items-center justify-center text-ink-2 transition-colors hover:text-ink"
        style={{
          borderRadius: 'var(--r-row)',
          background: view === 'notifications' ? 'var(--hover)' : undefined,
        }}
      >
        <Icon name="bell" size={16} />
        {waiting > 0 && (
          /* The count rides the bell rather than standing beside it: a
             number in its own cell would move the two controls after it
             every time something arrived. Held by its left edge, so more
             digits grow away from the bell and not over it. */
          <span
            data-testid="inbox-count"
            className="absolute flex items-center justify-center text-badge font-medium tabular-nums bg-accent"
            style={{
              /* On the bell's shoulder, clear of the window's own edge. */
              top: 0,
              left: 17,
              minWidth: 16,
              height: 16,
              paddingInline: 4,
              borderRadius: 8,
              color: 'var(--on-accent)',
              boxShadow: '0 0 0 2px var(--canvas)',
            }}
          >
            {waiting > 99 ? '99+' : waiting}
          </span>
        )}
      </button>

      {/*
        Settings, where the theme's glyph was — by decision of
        11 December 2026, and the only door to it on the bar. It was two:
        your account behind your face, the workspace's behind its name, into
        what became one screen of sections. A gear is where every app keeps
        that door, and the theme it replaced is a line in Preferences now.
        It opens the section the screen's own address does, or General with
        the red dot when the workspace's own domain stopped — the dot that
        stood on the workspace's mark, whose menu no longer holds the door.
        On a phone it is More's Settings row instead.
      */}
      {!phone && (
        <button
          data-control
          data-testid="nav-settings"
          data-touch
          aria-label={stopped ? `${SETTINGS.title} · ${W.domainStopped}` : SETTINGS.title}
          aria-current={view === 'settings' ? 'page' : undefined}
          title={SETTINGS.title}
          onPointerEnter={() => warm(sectionReads(doorSection(me.can ?? [], me.workspace), me.can ?? []))}
          onClick={() => onView('settings')}
          className="relative flex size-8 shrink-0 items-center justify-center text-ink-2 transition-colors hover:text-ink"
          style={{
            borderRadius: 'var(--r-row)',
            background: view === 'settings' ? 'var(--hover)' : undefined,
          }}
        >
          <Icon name="gear" size={16} />
          {stopped && (
            <span
              data-testid="domain-stopped-dot"
              aria-hidden
              className="absolute size-2 rounded-full bg-danger"
              style={{ top: 4, right: 4, boxShadow: '0 0 0 2px var(--canvas)' }}
            />
          )}
        </button>
      )}

      {/*
        You, and what used to be the sidebar's foot: your name, your role,
        how you are showing, and the way out — `docs/specs/presence.md`.
      */}
      <Popover
        shape="bare"
        width={220}
        align="right"
        testId="my-presence"
        said={W.yourAccount}
        label={
          <span className="relative flex size-8 items-center justify-center">
            {/* Yours from what you chose, and "work it out" is here: the
                person this dot is drawn for is looking at it. It read the
                server's answer, which `/me` gives before this window's
                socket has said "still here" — so a first sign-in, or a
                return after five minutes away, showed you away to
                yourself until something read `/me` again. */}
            <Avatar name={me.actor.name} id={me.actor.id} url={me.actor.avatar_url} size={24} presence={me.actor.chosen ?? 'here'} />
            {/* A security release this server does not run yet, for its
                owner — gone once it does. */}
            {security && (
              <Dot
                label={INSTANCE.updateAvailable}
                style={{ position: 'absolute', top: 4, right: 4, boxShadow: '0 0 0 2px var(--canvas)' }}
              />
            )}
          </span>
        }
      >
        {(close) => (
          <div data-menu className="py-1">
            <div className="flex items-center gap-3 px-3 pt-1 pb-2">
              <Avatar name={me.actor.name} id={me.actor.id} url={me.actor.avatar_url} size={28} />
              <span className="flex min-w-px flex-col">
                <span className="truncate text-base text-ink">{me.actor.name}</span>
                <span className="truncate text-sm text-ink-3">
                  {me.workspace.name}
                  {me.role !== 'member' && ` · ${W.role(me.role)}`}
                </span>
              </span>
            </div>
            <div className="my-1 h-px bg-line" />
            {(
              [
                [null, W.active, 'here'],
                ['away', W.away, 'away'],
                ['busy', W.busy, 'busy'],
              ] as const
            ).map(([what, said, shows]) => (
              <button
                key={said}
                data-row
                data-presence-pick={what ?? 'auto'}
                onClick={() => {
                  close()
                  void api('/me/presence', {
                    method: 'POST',
                    body: JSON.stringify({ presence: what }),
                  })
                    .then(() => onChanged())
                    .catch(() => {})
                }}
                className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                style={{ height: 'var(--row-h)' }}
              >
                <Avatar name={me.actor.name} id={me.actor.id} url={me.actor.avatar_url} size={16} presence={shows} />
                <span className="min-w-px flex-1 truncate">{said}</span>
                {(me.actor.chosen ?? null) === what && <Icon name="check" size={14} className="shrink-0 text-accent" />}
              </button>
            ))}
            <div className="my-1 h-px bg-line" />
            {/* The screen of whoever runs the product, where the edition has
                one — about the product rather than this workspace, so here
                with the rest of what is about you, not in the column. */}
            {edition.admin && edition.admin.may(me.can ?? []) && (
              <button
                data-row
                data-testid="nav-admin"
                onClick={() => {
                  close()
                  onView('admin')
                }}
                className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                style={{ height: 'var(--row-h)' }}
              >
                <Icon name="globe" size={14} className="text-ink-3" />
                <span className="min-w-px flex-1 truncate">{edition.admin.label}</span>
              </button>
            )}
            {/* Your own server's settings, for whoever owns it — about the
                machine rather than this workspace, so here, behind your own
                face. */}
            {me.can?.includes('instance') && (
              <button
                data-row
                data-testid="nav-instance"
                onPointerEnter={() => warm(instanceReads)}
                onClick={() => {
                  close()
                  onView('instance')
                }}
                className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                style={{ height: 'var(--row-h)' }}
              >
                <Icon name="sliders" size={14} className="text-ink-3" />
                <span className="min-w-px flex-1 truncate">{INSTANCE.title}</span>
                {security && <Dot label={INSTANCE.updateAvailable} />}
              </button>
            )}
            {/* Help opens beside the app, so whatever was in hand stays.
                Where the edition has it. */}
            {edition.help && (
              <a
                data-row
                data-testid="nav-help"
                href="/help"
                target="_blank"
                rel="noreferrer"
                onClick={() => close()}
                className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
                style={{ height: 'var(--row-h)' }}
              >
                <Icon name="doc" size={14} className="text-ink-3" />
                <span className="min-w-px flex-1 truncate">{W.help}</span>
              </a>
            )}
            <button
              data-row
              data-testid="sign-out"
              onClick={() => {
                close()
                onSignOut()
              }}
              className="flex w-full items-center gap-3 px-3 text-left text-base text-ink"
              style={{ height: 'var(--row-h)' }}
            >
              <Icon name="chevR" size={14} className="text-ink-3" />
              <span className="min-w-px flex-1 truncate">{HEADS.signOut}</span>
            </button>
            <Fluid />
          </div>
        )}
      </Popover>
    </div>
  )
}

/**
 * Switching workspace is a new session, not a setting.
 *
 * One consultant works for three agencies. Signing out to reach the second
 * one is the kind of friction that gets a product replaced — and the token
 * carries which workspace it is for, so switching means asking for another
 * token rather than telling the server a different number.
 */
export function WorkspaceMenu({
  id,
  name,
  shut,
  moving = false,
  look,
  ground = 'var(--canvas)',
  mayMake = true,
}: {
  id: string
  name: string
  /** Whether this person may make a workspace — `workspace.create`, which a
      server of one's own with sign-up closed keeps to its owners. */
  mayMake?: boolean
  /** Its mark. */
  look?: Omit<WorkspaceLook, 'id' | 'name'> | undefined
  /** Whether the column it heads is narrowed to its glyphs, and this to its
      mark — `docs/specs/collapsed-sidebar.md`. */
  shut: boolean
  /** On its way between the two: the name is still drawn, going or coming. */
  moving?: boolean
  /** What the switcher stands on, for the ring round the dot on its mark. */
  ground?: string
}) {
  const [open, setOpen] = useState(false)
  /* The list as it was last seen, so the menu opens on it rather than on
     "Loading" — and asked again once the bar is up, so the copy is fresh by
     the time anybody opens it. */
  /* One list for every switcher on the screen, asked again a moment after
     the bar is drawn, on coming back to the window and every two minutes —
     `data/workspaces.ts`. */
  const all = useWorkspaces()
  const refresh = refreshWorkspaces
  /* What this machine kept may have come back after the bar was drawn. */
  const shown = all.length ? all : knownWorkspaces()
  /* Every workspace's picture fetched and decoded as soon as the list is
     known, so the menu opens with its marks drawn rather than each one
     arriving a moment after the press. A list read again carries
     the pictures' addresses again, and they are fetched again then. */
  const pictures = shown.map((w) => w.icon_url ?? '').join(' ')
  useEffect(() => {
    for (const src of pictures.split(' ')) {
      if (!src) continue
      const img = new Image()
      img.src = src
      void img.decode().catch(() => {})
    }
  }, [pictures])
  /* Something waiting for this person in another workspace: the dot on
     the mark. */
  const elsewhere = waitingElsewhere(all, id)
  /*
   * Opened whole.
   *
   * It opened on the one workspace this is and grew the others under the
   * pointer when the list came, a row arriving above the one being aimed
   * at. The shelf is read again here, because what this machine kept may
   * have come back after the bar was drawn; and with nothing known at all,
   * the list is waited for — up to the moment past which a press with no
   * answer reads as not taken — rather than drawn in two goes.
   */
  async function toggle() {
    if (open) return setOpen(false)
    if (!shown.length) {
      await Promise.race([refresh(), new Promise((r) => setTimeout(r, 400))])
    }
    setOpen(true)
  }
  /* The window a workspace is made in. */
  const [making, setMaking] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    refresh()
    /* And Escape shuts it, as it shuts every other menu. It never did: the
       press outside was the only way out, and that press was also a press on
       whatever it landed on. */
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])

  async function enter(w: Workspace) {
    const s = await api<Session>(`/workspaces/${w.id}/enter`, { method: 'POST' })
    setSession(s)
    /*
     * To the other workspace's address, not a reload of this one.
     *
     * A reload was the whole bug. The address names the workspace and the app
     * asks for a session for whatever it names — so taking a session for
     * Studio and then reloading `/ours` asked for ours again and landed back
     * where it started. Two `enter` calls, one screen, and a switcher that
     * looked as though it did not take the press at all.
     *
     * Its root rather than the screen being left: a project id means nothing
     * in another workspace, and a link that does mean something there is
     * answered by the same code getting a session for it.
     *
     * Still a full page load, which was the right half of the old answer:
     * everything on the screen belongs to the workspace being left, and
     * threading a change of that size through the tree is how a stale project
     * list ends up drawn under a new name.
     */
    location.assign(`/${w.slug}`)
  }

  return (
    <div ref={box} className="relative min-w-px">
      <button
        data-control
        data-testid="workspace-menu"
        /* Asked for under the pointer, so the press finds it there. */
        onPointerEnter={() => !all.length && void refresh()}
        onClick={() => void toggle()}
        /*
         * Thirty-two and an eight-pixel corner, which is every other control
         * in this column: the search button, the rows under it, all of them.
         *
         * It was thirty-six in a forty-pixel band, so the ring a keyboard
         * draws round it had two pixels above and two below — it touched the
         * top of the column and all but touched the search button beneath.
         * The band is the right height; a control filling it is not. What is
         * focused has to sit inside something, and the something here is the
         * air around it.
         */
        /* Capped rather than stretched: a workspace with a long name would
           otherwise push search out of the middle of the window. */
        /* A row of the column it heads, its mark in the line of glyphs below;
           shut to those glyphs, the mark alone, on the same square. */
        title={shut ? name : undefined}
        className="side-row flex h-8 w-full items-center gap-2 text-left"
        style={{ borderRadius: 'var(--r-row)' }}
      >
        {/*
          The workspace's own mark, not the product's.
          
          It was the product's mark in the accent, on every screen of every
          workspace — a logo in the one place a person needs to know which
          company's work this is. A letter in a tinted square from the name
          and the id is the mark a person and a project already get, and a
          picture instead of it is an upload.
        */}
        {/* With a dot when another workspace has something for this
            person. Over the mark's corner, so
            the name beside it never moves for it. */}
        <span className="side-glyph shrink-0" style={{ ['--glyph-shut' as string]: 22 }}>
          <MarkWithDot look={{ id, name, ...look }} size={shut ? 22 : 18} waiting={elsewhere} ground={ground} />
        </span>
        {elsewhere && <span className="sr-only">{W.newElsewhere}</span>}
        {/* The chevron belongs to the name — four from it, where the mark
            keeps twelve. Twelve on both sides left it adrift between the
            name and nothing. */}
        <span className={shut && !moving ? 'sr-only' : 'side-word'}>
          <span className="flex items-center gap-1">
            <span className="min-w-px truncate text-base font-semibold text-ink" style={{ letterSpacing: 'var(--track-body)' }}>
              {name}
            </span>
            <svg className="shrink-0 text-ink-3" width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </span>
        </span>
      </button>

      {/* The screen is the menu's while it is open — `Over`. Before the
          panel, so the panel is the one thing above it, and the press that
          closes it is not also a press on whatever it was covering. */}
      {open && <Over onClose={() => setOpen(false)} />}
      {open && (
        <Glass
          data-over
          data-menu
          radius={10}
          className="absolute top-full left-0 z-40 mt-1 w-[240px] overflow-hidden py-1"
          style={{ ['--r-item' as string]: '6px' }}
        >
          {/* Its own highlight, because these are its own rows — `Fluid`.
              Without one the column's light reached in and took them, and a
              row measured against the panel it sits in drawn from the
              scroller's corner is the light landing nowhere near the hand. */}
          <Fluid />
          {/* Never "Loading": until the list is known, the one workspace that
              certainly is in it — this one — stands for it. */}
          {(shown.length ? shown : [{ id, name, slug: '', role: '' }]).map((w: Workspace) => (
            <button
              key={w.id}
              data-row
              data-testid="workspace-option"
              /* Which one this window is in, for a reader that cannot see
                 the mark beside the name. */
              aria-current={w.id === id ? 'true' : undefined}
              onClick={() => void enter(w)}
              className="flex w-full items-center gap-2 px-2 text-left text-sm"
              style={{ height: 'var(--row-h)' }}
            >
              {/* By id, like the button above it. Seeded from the name the
                  menu gave one workspace a different colour from the one
                  the switcher was showing for it — the same thing in two
                  colours, a line apart. */}
              {/* The dot on the mark, for a workspace this window is not
                  in — this one's bell already says it. */}
              <MarkWithDot
                look={w}
                size={16}
                waiting={w.id !== id && w.unread === true}
                ground="var(--chrome)"
                testId="workspace-option-waiting"
              />
              <span className="truncate">{w.name}</span>
              {w.id !== id && w.unread === true && <span className="sr-only">{W.newThere}</span>}
              {/* What the edition says it is on, where this person owns it —
                  the thing an owner of three wants to know about each — and
                  their role otherwise. */}
              <span className="ml-auto shrink-0 text-badge text-ink-3">{edition.planOf?.(w) ?? W.role(w.role)}</span>
            </button>
          ))}
          {/* Its settings are not here any more: the gear on the bar is the
              one door into Settings, the workspace's sections with the rest.
              The plan each is on is
              still said beside it, above. */}
          {/* Below the ones there are, past a line: these are places to go,
              and this is a thing to do. */}
          {edition.showWorkspaceCreation && mayMake && <div className="my-1 bg-line" style={{ height: 1 }} />}
          {/* A window, not a field in the menu: a name, an address and a
              mark are more than one word. */}
          {edition.showWorkspaceCreation && mayMake && (
            <button
              data-row
              data-testid="workspace-new"
              onClick={() => {
                setOpen(false)
                setMaking(true)
              }}
              className="flex w-full items-center gap-2 px-2 text-left text-sm text-ink-2"
              style={{ height: 'var(--row-h)' }}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                <Icon name="plusThin" size={14} />
              </span>
              <span className="truncate">{HEADS.newWorkspace}</span>
            </button>
          )}
        </Glass>
      )}
      {making && <NewWorkspace onClose={() => setMaking(false)} />}
    </div>
  )
}

/**
 * A menu row that leaves for teams.reciperoom.io: a door a workspace's own domain
 * keeps shut, opened there in a new tab.
 * The arrow says it leaves.
 */
export function AwayRow({
  href,
  label,
  icon,
  testId,
  onGo,
}: {
  href: string
  label: string
  icon: IconName
  testId: string
  onGo?: () => void
}) {
  const where = new URL(href).host
  return (
    <a
      data-row
      data-testid={testId}
      href={href}
      target="_blank"
      rel="noreferrer"
      title={W.opensAt(where)}
      onClick={onGo}
      className="flex w-full items-center gap-2 px-2 text-left text-sm text-ink"
      style={{ height: 'var(--row-h)' }}
    >
      <span className="flex size-4 shrink-0 items-center justify-center text-ink-3">
        <Icon name={icon} size={14} />
      </span>
      <span className="truncate">{label}</span>
      <span className="sr-only">{W.opensAt(where)}</span>
      <span className="ml-auto flex shrink-0 items-center text-ink-3">
        <Icon name="away" size={12} />
      </span>
    </a>
  )
}
