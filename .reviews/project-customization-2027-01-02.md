# Project properties, shared views and source reconciliation

## Backend and production data

The project customization API and migration 533 are live at
`c8b4d877d8f50258e1a5e6804293eca79cb13523`. CI source, server and image jobs
passed. The deployment job correctly refused an automatic schema change;
the reviewed operator release then applied the additive migration, verified
the attested image, app/worker pair, public assets, worker heartbeat and fresh
encrypted recovery backups. The normal deployment guard remains enabled.

The production image is
`ghcr.io/declancowen/recipe-room-teams@sha256:8de71c9cdf34765c2a58917d1a66e4cc8a888e435a73765f21af5d481fb19d6d`.
The PostgreSQL container was retained. The migration ledger has 462 entries.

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
- The follow-up backend revision includes full-instant custom date sorting
  across keyset pages, plus additive migration 534. That migration exposes a
  generated author alias to existing account cleanup so departed definition
  creators remain retained. Its regression invokes the actual cleanup inside
  a rolled-back transaction. These follow-ups still require deployment.

## Client release boundary

The new client interfaces are owned by Opus. Web/desktop implementation and
native iOS parity still need their final checks and release. The already
published desktop 0.0.3 and TestFlight build 202701021352 do not contain these
new customization interfaces. Backend availability and completed source data
reconciliation do not establish that those interfaces are published.

No Electron application was launched on the owner's Mac for this work.
