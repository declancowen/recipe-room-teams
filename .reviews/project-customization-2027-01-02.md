# Project properties, shared views and source reconciliation

## Backend and production data

Final backend revision: `68f80f97c9bf75c362359e19f324faa0385fee5b`.
The completed workflow is green:
https://github.com/declancowen/recipe-room-teams/actions/runs/53315260587
The production image is
`ghcr.io/declancowen/recipe-room-teams@sha256:1e464fa73f35b00218effb73035b62ce0003b8dbeb272648868b5dc3f1f6c577`.
Migration 534 is applied, bringing the ledger to 463 entries. Both app and
worker use that exact image with zero restarts, public health is healthy,
the worker heartbeat is fresh, and PostgreSQL retains its original container
and start time. The operator release and the subsequent normal workflow
activation passed their runtime, public asset, signature and backup checks.
The final encrypted backup was verified at `2027-01-02T15:21:40Z`.

Post-release ordinary-API read-back again finds all 413 source tasks, nine
properties and five shared views, with zero required reconciliation writes.
Both generated creator aliases match their retained creator IDs. Task content
and comment hashes still match the original reconciliation snapshot. The
verification credential was revoked and its private receipt was saved on the
VPS and locally.

The external sampler recorded brief 502 responses during the three runtime
activations (initial schema release, retention release, normal workflow
verification), and three separate three-second request timeouts. Those
timeouts alone do not establish a server restart or its cause. The final
observed response was healthy on `68f80f9`; the sampler was stopped afterward.

### Initial schema release and data reconciliation

The project customization API and migration 533 initially went live at
`c8b4d877d8f50258e1a5e6804293eca79cb13523`. CI source, server and image jobs
passed. The deployment job correctly refused an automatic schema change;
the reviewed operator release then applied the additive migration, verified
the attested image, app/worker pair, public assets, worker heartbeat and fresh
encrypted recovery backups. The normal deployment guard remains enabled.

The initial production image was
`ghcr.io/declancowen/recipe-room-teams@sha256:8de71c9cdf34765c2a58917d1a66e4cc8a888e435a73765f21af5d481fb19d6d`.
The PostgreSQL container was retained. That migration ledger had 462 entries.

All 413 previously imported Product tasks were reconciled with the captured
active Notion Improvements table. Stable source URL/task ID/number mappings
were checked before writes. Nine project properties preserve the separate
Review, Type, Feature, Device, Platform, Build and Release buckets, plus the
original Created (Notion) and Completed on dates. Five shared views reproduce
Fixes, Bugs, Review, Features and a dynamic Assigned list. Dashboard and gallery
are excluded as requested. Existing task IDs, ordinary fields and flat labels
are retained. No Notion records were changed.

The first write pass reached the ordinary write limit. Its temporary credential
was revoked; the paced, checkpointed retry skipped verified tasks and completed
the remaining writes. Final ordinary-API read-back verifies all 413 tasks and
requires zero property, value, status or view updates. Every temporary
reconciliation/verification credential was revoked.

Task-row hashes (apart from expected update/decision clocks) and comment hashes
are unchanged. The file check detected one concurrent owner soft-deletion of a
document. Normalizing only that document's deletion timestamp reproduces the
exact earlier file hash. That separate deletion was preserved; uploaded files
and the other file metadata are unchanged. Private source plans and detailed
receipts remain outside the repository, including a root-owned copy on the VPS.

## Validation and follow-up fixes

- A local rehearsal used the same 413 source mappings and property metadata
  against an isolated real server, with synthetic task text. API read-back and
  a second pass required no further writes; original task content was retained.
- Nine current customization DB regressions pass, covering typed atomic values,
  concurrent key merges, stale writes, used options/types, actor/workspace and
  personal/shared boundaries, filtering before paging, date/time ordering,
  parent/part semantics, archived and moved definitions, MCP parity and creator
  retention. Server type checking and the scoped Biome check pass.
- The earlier targeted integration run passed 74 tests; the subsequent purge
  and MCP receipt checks passed all 11 cases, including the three new tables.
  The source reconciliation CLI has three passing plan/dry-run/idempotence cases.
- The final backend revision includes full-instant custom date sorting
  across keyset pages, plus additive migration 534. That migration exposes a
  generated author alias to existing account cleanup so departed definition
  creators remain retained. Its regression invokes the actual cleanup inside
  a rolled-back transaction. Both fixes are deployed in the final revision.
- Full final CI server run: 2,289 passing cases, one skipped case and no
  failures, plus all seven compatibility cases passing. Source checks, image
  checks and the deployment job also pass.

## Client release boundary

The new client interfaces are owned by Opus. Web/desktop implementation and
native iOS parity still need their final checks and release. The already
published desktop 0.0.3 and TestFlight build 202701021352 do not contain these
new customization interfaces. Backend availability and completed source data
reconciliation do not establish that those interfaces are published.

No Electron application was launched on the owner's Mac for this work.
