# Recipe Room integrated release review — 29 December 2026

Target: cumulative local `ba6d4e0..18fd35d8`, plus the final production checklist,
example-email comment and these ledgers. Risk: high because native auth,
deployment source selection, mail identity and shared shell geometry meet.
Delivery is source on the user's fork `main`; this is not a production or
signed-installer acceptance record.

## Review and invariants

The implementation owners' ledgers cover their individual files and tests.
A fresh independent reviewer examined exact commit
`18fd35d86c67d4a68b6d5729058d9a0882fe8ec8`, with separate correctness,
maintainability and challenger passes. Its bounded source review found no
actionable blocker across native auth web/preload/main/server boundaries,
invitations and cancellation, sidebar/tab-strip/narrow/drag integration, actual
page scroll ownership, fork plugin/runner/session-store guards, deployment
and recovery scripts, release constraints, and email rendering/escaping.
This does not represent exhaustive linguistic or binary-asset review.

The prior dropped invitation, late native-link start after cancellation,
upstream plugin source, worker notification fallback name and renamed native
session-store guard findings remain fixed. Account, workspace and server
validation remain authoritative; display names do not replace persisted
compatibility keys. One `--shut` interpolation carries sidebar width, rows,
labels and tab-strip origin. Outer page entrance is not a scroll owner; each
page retains its real scroller, including overflow and last-row reachability.
The packaged desktop origin now uses the user's chosen HTTPS hostname.

The root reviewed its final 32 locale literal changes, desktop URL/readme,
stale native-SSO residual correction, example comment and production checklist.
No credential or setup link is included. The narrow documentation delta after
the independent review changes no executable behavior or analyzer policy.

## Combined-tree verification

- Full workspace typecheck and production build pass. Existing large bundle
  advisory remains.
- Web 257/257, runner 517/517, desktop 12/12, installer 10/10 and plugin 3/3
  pass. The initial runner pnpm filter matched no project and is not counted;
  the actual runner check is `npm test --prefix runner`.
- Desktop packaging config guard passes for `https://teams.reciperoom.io`.
- Real Electron main/preload IPC smoke passes invited start, macOS open-url,
  second-instance dispatch, cancellation, duplicate/stale return rejection and
  iframe bridge isolation. OS handler registration and provider opening were
  intercepted; this does not establish installed or Windows acceptance.
- Integrated native-scrollbar temporal width suite passes 9/9 at
  1440/1024/768/390, including deliberate negative control, delayed loading,
  actual project tab clicks and final-row scrolling. Initial launch attempts
  failed before testing because default browser revision 1243 was missing;
  the actual run uses existing cached Chromium 1248 via temporary config.
- Six integrated sidebar checks pass: intermediate frames at 1440/1024,
  rapid reversal, continued drag, nonfocusable hidden controls/reload, keyboard
  and reduced motion. A temporary harness reused the owner spec and the width
  fixture, with all API/WebSocket traffic intercepted. Its first incomplete
  fixture enabled Home and lacked channel-create permission; those fixture
  assumptions caused hidden/null-selector failures. Matching the owner's
  existing test scenario required no production or assertion changes. These
  six results span three focused runs; the owner's complete original six-case
  run and wider baseline comparisons remain in `shell-navigation.md`.
- Scoped Biome checks 632 changed source/config files, no errors. Whitespace
  and review preflight pass. Exact-tree Fallow remains advisory as detailed
  in `.audits/fallow.md`; full/production exit 1 is not represented as clean.

Logs: `/private/tmp/recipe-room-final-{typecheck,build,web,runner,desktop,
desktop-config,install,plugins,electron-auth,width,sidebar-probe,sidebar,
sidebar-tail,biome,preflight}.log`. Temporary isolated tests never access the
normal database, provider accounts or user browser session. The normal local
API was restarted against current source and `/health` returns `ok:true`;
the web dev server remains at port 5180.

## External setup and remaining acceptance

Cloudflare MCP created the private Standard R2 bucket and verified public
access disabled. The existing correct-target email CNAME was changed only
from proxied to DNS-only and read back. App DNS still points to its existing
Vercel destination; host, runtime R2 credentials, Resend key and live Google
credentials remain deployment work. See `docs/production-recipe-room.md`.

No live mail/provider login, deployed attachment authorization, database
restore, real foreground Ardia journey, signed/notarized installer or physical
Windows runtime is certified. Native WebKit width evidence and its occlusion
limit remain in `right-edge-width.md`; sidebar motion proof is Chromium.
Resend outage retry/timeout behavior is an existing reliability limitation.
These are explicit release checks, not hidden behind a production-ready claim.
