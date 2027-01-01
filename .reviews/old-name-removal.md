# Old product name removal

## Turn 4 — combined release review

Reviewed the merge at `8b9ff624` against `9ed57dc5` and checked the corrections
below. The earlier turns cover the rename branch alone. The later removal of
compatibility names and the separate CI changes are outside this release.

- **Low, fixed.** Older sign-ins lost their app label in the audit log.
  The existing device formatter now recognizes the legacy user agent. A
  browser test signs in using that agent and checks its entry.
- **Test coverage, fixed.** Aligned mail and issue fixtures with the displayed
  name and the simulated bot with its registered app slug. Removed two stale
  host allowances and followed the agent detail page back to the list before
  checking the matching row. The stale allowances and the old side-by-side
  assumptions also failed on the base build.
- **Recheck.** No open release finding. Traced browser state, cached pages,
  the native bridge, signed hooks, imports and backups, agent payloads,
  OAuth scope, both credential locations, masking and the generated hook.
  Checked translated placeholders and the signature header. The 461 migration
  files are unchanged.

Checks passed for workspace types, Biome, the web build, 270 web tests,
523 runner tests, 113 schema tests, 3 plugin tests, hook regeneration and
12 installer tests. All 249 server test files ran in 25 disposable-database
batches. Final results after affected batches were rerun were 2,284 passes,
zero failures and one real-bucket skip without credentials.

All 43 selected browser cases passed across the final runs. The provider
and setup mocks require the preview page, and archive preparation needs the
server's storage directory. The same misconfigured runs failed on the base.
Separate checks carried a signed-in profile, theme, fold and draft across the
two builds, exercised the old Mac bridge and sign-out, and claimed a fresh
server with the legacy setup key. Both token names cleared after the claim.

Fallow 4.1.0 remains advisory. Full and production scans exited 1 with 714 and
788 default errors. The changed audit also exited 1. Its six dead-code and
ten complexity attributions follow renamed symbols and import modules. The
two worsened measures concern the existing agent-listing compatibility branch.
No suppression, baseline or analyzer setting changed.

## Original branch scope

Scope: complete branch against `9d5c96865490544b1672bc8ee4c281a6809fe219`; desktop, iOS and CI are owned separately. No deployment, push or pull request is authorized here.

## Turn 3 — full branch review and rollback closure

Tested implementation: `bf2df163de9117d42dcb7dba81d3e85de689952f`; final follow-up changes evidence only.

Outcome: no open Critical/High implementation findings; ready for coordinator
integration and council review. Risk remains high by contract breadth, with
bounded local proof and explicit native/integration gaps. Nothing was pushed,
merged or deployed. This is not a claim of a clean repository-wide analyzer gate.

Correctness/safety pass: reconciled the complete changed-file ledger against the
base, including source-module moves, regenerated schema/plugin/golden output,
all compatibility adapters and immutable/excluded surfaces. Traced authorization,
stored source/origin, scope issuance/refresh, header verification, bridge startup,
metadata, session locks, storage removal and rollback paths. The three renamed
modules retain their original owners; old routes mount the exact same handlers.

Maintainability/architecture pass: three small browser boundary adapters replace
scattered name checks. Server compatibility stays in the existing archive,
webhook, OAuth and route owners. No new store, framework, dependency, migration,
provider or policy was added. The one agent-listing name translation increases a
local branch metric; extracting a helper just to relocate it was rejected. New
helpers have real production callers. Existing large import/agent controllers
and inherited analyzer debt remain outside this rename's refactor scope.

Challenger/branch-interaction pass: checked stale old HTML, disabled/quota-limited
storage, clearing both storage names, old/new simultaneous bridge exposure,
legacy MACs, hostile archives, original OAuth refresh chains, immutable sealed
labels, source-origin deduplication, saved Docker identity and rollback with new
data. The actual original composer draft rendered on the new build and again on
the original build; signed-in state, theme, worker, tokens and imported content
survived. Baseline startup twice reported `schema already current` on the same
database. No original migration changed and no migration was added.

Final validation: typecheck and build pass; web 269/269, focused adapter recheck
12/12, shared schema 113/113, runner 520/520, install/plugin/additional runner
18/18, focused server contracts 96/96, affected auth/snapshot/workspace rerun
50/50 and incoming-hook HTTP suite 44/44. New/old OAuth and webhook shape values,
archive names, MIME values, browser keys and legacy signature headers have
regression coverage. Biome, generator/plugin freshness and diff whitespace were
checked again before the implementation commit.

Fallow 4.1.0: full 4,434 → 4,429 findings, default errors 717 → 714, duplicate
groups unchanged at 431. Full, production and changed audit still exit 1 with
inherited/name-attributed debt; duplication and health commands exit 0. See
`.audits/old-name-fallow.md` for mode-specific counts and dispositions. No
suppression or policy change was used to produce a false pass.

Coverage/gaps: the AST ledger accounts for 312 normalized-equivalent code files,
37 changed adapters/fixtures, six new adapters/tests and generated/docs artifacts;
the three deleted module paths map to their renamed owners. The complete audit
retains 946 matched lines in 202 files, including excluded owners, immutable
history, explicit legacy fixtures, attribution and real external addresses.
Native installer/window buttons, phone installation, real push delivery, actual
Docker recreation and the full server/browser suites remain integration gaps;
none is represented as tested. The local server/database and owned browser tab
were stopped/closed after the proof.

## Turn 2 — implementation and compatibility checks

Status: implementation complete; final review and rollback proof in progress. High-risk contracts stay at their original auth, storage, archive and HTTP owners. New code is limited to three browser adapters and focused regression tests; no database schema, dependency or analyzer policy changed.

Resolved during the implementation review:

- ONR-1: broad text replacement damaged runner fixture identifiers and changed legacy configuration cases. Replaced those edits with syntax-aware internal identifier renames; old fixture values remain explicit compatibility coverage. The full runner suite subsequently passed 520/520.
- ONR-2: upstream contact/attribution text must not become invented Recipe Room contacts. Restored the original security/code-of-conduct contacts and upstream link labels; actual fork/repository addresses remain unchanged.
- ONR-3: tests querying persisted import origins must keep `tuff:`. Restored those query patterns; the workspace round trip passes, including hostile archives and tenant isolation.
- ONR-4: the local serving process turns on the community database switch, which closed sign-up for tests using the same database. Reset the isolated test fixture switch before the auth suite. This is test-environment setup, not a product change.
- ONR-5: sample mail URLs/addresses changed in snapshot inputs. Regenerated the golden output from `sent-snapshot.test.ts` with `SNAPSHOT_WRITE=1`; regenerated the Markdown golden from its corpus and parser. Generated schema/plugin files were produced by their own generators.

Evidence so far: original-browser session and theme remain; its refresh returns 200; its draft remains; new UI mounts with `window.tuffDesktop`, native command listener and chrome callbacks. Original API/OAuth tokens call MCP; the original OAuth client refreshes and its successor calls MCP. A new OAuth client receives `recipe-room`. A baseline-exported archive imports through the new API and worker with matching project content and the legacy persisted source.

Initial broad server run: 263 tests, 249 pass, 14 fail. The environment/fixture failures above were corrected; affected auth/snapshot/workspace files reran 50/50, and the final contract batch passed 96/96. Incoming-hook HTTP tests passed 44/44, including both signature headers. Web tests passed 269/269. Install/plugin/extra runner compatibility checks passed 18/18. These are separate batches, not a claim that the original failing run passed.

## Turn 1 — audit and implementation plan

Status: in progress. Risk: high; archetypes: compatibility, auth, stored state, import/export, generated contracts and rollback. Architecture owner: each existing boundary; no new persistence model or migration is planned.

The baseline inventory is `.reviews/council/old-name-inventory.tsv`. The evidence pack records the audit classes, compatibility lifetimes, rejected options and acceptance proof. Every matched tracked line is inventoried, including immutable history, excluded owners and unrelated substrings such as “stuffed”.

Invariants: existing credentials and sessions remain valid; the installed desktop bridge and sign-in label remain valid; old archives, hook signatures, skill URLs and browser keys remain readable; new public values use Recipe Room; old database functions and opaque cryptographic labels remain unchanged. No historical migration may change. Browser keys that do not contain the old name, IndexedDB identity, worker URL/scope and push credentials stay intact.

Verification is pending. No clean review verdict is claimed.

## Coordinator check

- Fixed: the in-app instructions for signing an incoming webhook named `X-Recipe Room-Signature`, in all 16 languages and the API docs. A header name cannot hold a space, so a sender following them was refused. It came from an earlier rename and was already live. Now `X-Recipe-Room-Signature`, which the server reads in any case, with a test over every language.
- Fixed: a backup failure in the log said `RECIPE_ROOM DIDN'T START`.
- Read and accepted: browser key, page tag, desktop bridge, drag, archive, backup, webhook header, webhook shape and OAuth scope adapters; the retained cookie, key, seal and database names.
- Left for the deploy pipeline branch: `ci.yml` and the public checks still name the old page tags and `TUFF_TRY_*`. They must change when that branch lands on this one.
- Not run here: the server suite and browser tests on the tree combined with the chat previews. That belongs to the release.
