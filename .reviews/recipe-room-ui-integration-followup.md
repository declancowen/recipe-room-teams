# Recipe Room UI and agent integration follow-up — 29 December 2026

Target: working diff against `dbc42c4ff23271dae6db9855fd98b21554f248de` on
the user's fork `main`. Risk: medium/high across shared chat layout and
agent credential-origin handling. No dependency, schema or migration changes.

## Intended behavior and preserved boundaries

- Workspace creation and Slack import controls are hidden by web-edition
  presentation flags. Workspace APIs, permissions, signup routes, importers
  and invitation semantics remain available. Existing workspace switching
  remains visible. The closed production signup policy remains authoritative.
- Instance GitHub promotion and inherited release panel are removed;
  diagnostic build/health metadata and security indicators remain intact.
- Optional chart grids split only when both cards exist. Chat messages and
  composers share a centred reading measure inside a full-width room.
  Announcements, project Settings and Activity opt into centred reading
  columns; dense task/report lists retain their existing layout. The
  announcement button fits the fixed 40px project tab row.
- Invite forms remain mounted across tabs, but inactive bodies consume no
  scroll height. The stage/footer retain their original geometry. Advanced
  rights fold without resetting their values; email chips have bounded height.
- Dark accent is `#eeeae3` with `#282622` foreground; light charcoal remains
  unchanged. Email dark buttons/links use the same values. Snapshot changes
  affect HTML hashes only, preserving subjects, words and plain text.
- MCP display/discovery/manual client aliases use Recipe Room. The canonical
  skill URL is Recipe Room's; the old URL remains an identical compatibility
  alias. Protocol/tool IDs, private config paths and runner service IDs remain
  stable. Raw hooks have no implicit upstream destination; prepared bundles
  and saved origins retain their existing credential-origin guards.

## Review and resolved findings

An independent reviewer performed separate correctness, maintainability and
challenger passes on the complete production diff. Its final binary-diff
SHA256 was `4109799bd433dfa2e1c57528057e897deceb20d2594958a627b424a6cd1314de`,
reproduced by root after all production edits were stable. Scope:
`agent-plugin`, `runner/src`, `runner/package.json`, `server/src`, `web/src`.

The review caught a clipping ancestor around the centred composer. That
ancestor was replaced with measured native-track padding at the chat owner;
task/doc, emoji and mention menus share the now unclipped path. A real
mention-menu hit test above the composer passes. The reviewer rechecked this
fix and found no remaining blocking source or structural finding. Its minor
skills-index documentation mismatch was corrected in `docs/api.md`.

Root's initial invite-height fix also collapsed inactive stage/footer layers.
Phone tests exposed a keyboard/step transition regression. The final change
collapses only inactive bodies and preserves stage/footer geometry; both
phone tests then passed without changing their assertions.

## Verification

- Full workspace typecheck and production build pass; final web build was
  rerun after the non-clipping composer fix. Existing large-chunk advisory
  remains. Scoped Biome and whitespace checks pass.
- Web tests: 255 passed. Email rendering/language tests: 47 passed. Runner:
  517 passed. Isolated backend MCP/routine/webhook/runner/schedule/memory tests:
  171 passed. Copied source-setup commands: 3 passed. Prepared plugins: 3 passed.
- Browser progress geometry: 8 cases at 1440/1024/768/390, including empty,
  single and paired cards on Reports, My Tasks and member pages.
- Browser reading/room geometry: 3 cases at 2000/1024/390, including actual
  mention-menu hit testing, 60-message overflow, stable project tabs,
  hidden Slack controls, thread opening/closing and DM side panels. The
  12px reserved track remains matched. Announcement detail was source-reviewed;
  its separate route was not independently browser-tested.
- Invite permission acceptance, sign-in/switcher hiding and GitHub/version
  absence passed in the initial combined browser run (10 passed, 3 failed).
  Two failures were the corrected phone transition above; final phone run:
  2 passed at 390x844 and 390x480.
- A further 5 browser tests pass: preserved workspace API creation with name,
  address, mark and invitations; first-project/sample behavior; invitation
  project rights; and workspace menu geometry. The two old creation-wizard
  tests now use the still-supported API rather than being skipped because
  their entry button is intentionally hidden.

The remaining initial browser failure was a stopped-worker health fixture.
React StrictMode performed two initial reads, consuming its sequential healthy
answer before the Check again action. The fixture now holds its initial state
until that action explicitly advances it. Both affected health tests pass,
preserving all error/state text and exact request-count assertions. No product
health behavior was changed. All three initial failures are resolved.

Root logs are `/private/tmp/recipe-room-followup-{typecheck,build,web-tests}.log`,
`recipe-room-followup-web-build-final.log`, `recipe-room-final-ui-e2e.log`,
`recipe-room-final-phone-e2e.log`, and `recipe-room-preserved-workspaces-e2e.log`.
Author browser passes were observed in tool output; temporary list-reporter
directories retain `.last-run.json`, not detailed geometry attachments.

## Final static inventory

Fallow 4.1.0 was reused from the installed npm cache with unchanged policy.
Full inventory: 4,429 findings, including 722 default error-severity findings;
production dead-code lens: 1,012 findings, including 788 default errors. Both
exit 1 with existing advisory debt, not a clean repository-wide gate.
Changed audit against `dbc42c4` exits 0 with verdict `warn`: zero introduced
dead code, duplication, complexity candidates, styling candidates, suppression
violations or diff-risk findings. Eleven inherited complexity scores worsen.
These map to existing UI presentation guards, optional chart layout, room
reading layout and the larger API fixture; their ownership was reviewed
without moving auth/state rules or introducing a new abstraction.
There is no configured repository Fallow gate to relax. No suppression,
baseline, threshold or analyzer configuration was changed.

Exact-tree reports: `/private/tmp/recipe-room-followup-fallow-{full,production,changed}.json`,
with stderr kept separately. Two initially skipped wizard tests were replaced
with active preserved-API/first-project coverage; no skip-risk finding remains.

## Operational evidence and limits

### Final announcement-button spacing follow-up

After `fc99f870`, the user requested more clearance below New announcement.
The only product delta lifts the existing action wrapper 4px with
`-translate-y-1`; its flow position, 40px row and tab underline are unchanged.
Root reviewed the two-file delta. Two focused browser cases pass at 1024 and
2000, requiring at least 8px lower clearance and identical tab/underline
geometry across Tasks, Announcements, Settings and Activity. Scoped Biome
and whitespace checks pass. Prior runtime and integration proofs remain
applicable; this changes no event, payload, permission or server code.

Recipe Room exists as an unlimited workspace for `declan@reciperoom.io`,
workspace owner and server administrator. Resend confirmed the setup email
delivered, and its password ticket was used. The temporary operator session
was signed out; both its access and refresh tokens were rejected afterward.
Subscription billing is disabled in the self-hosted edition; infrastructure
provider usage is separate.

Private R2 backups are encrypted before upload. A real downloaded snapshot
restored into network-isolated PostgreSQL 17 with matching relation/function,
policy, role and effective-grant metadata. A fresh owner/workspace snapshot
passed roundtrip verification. Daily backups are enabled; cloud deletion and
lifecycle expiration remain disabled. The private decryption identity is held
off the VPS. This is distinct from uploads, which use another private bucket
and credential.

Actual external AI routine execution, installed third-party CLI OAuth and
Google sign-in still require operator/provider credentials. No provider
credentials, setup URLs or live sessions are committed. Physical phone,
signed installer and Windows acceptance are not claimed by browser/source tests.
