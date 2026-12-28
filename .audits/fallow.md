# Fallow advisory assessment — 2026-12-28

Warm-neutral palette follow-up after `e4ffa206`: full inventory and every rule count remain unchanged at 4,431 findings, 725 default error-severity findings and 434 duplication groups. Palette tokens, theme-derived interaction colours and two foreground corrections introduce no new analyzer entry points or policy. Report: `/private/tmp/tuff-neutral-accent-fallow.json`; rendered contrast/state evidence is in `.reviews/ui-reskin.md`.

Follow-up after `9e06f2bd`: project-row toggle ownership was moved into Sidebar and the unused `isFolded` accessor was removed. The refreshed full inventory has 4,431 findings, default error-severity count 725, 434 duplicate groups and no new dead-code candidates against the recorded reskin inventory. Only static-estimated CRAP candidates change, 2,006→2,007. Report: `/private/tmp/tuff-project-row-fallow.json`. No configuration or policy changed; focused UI verification is recorded in `.reviews/ui-reskin.md`.

Scope: accumulated UI reskin, task presentation and independent Electron shell on `main`, compared with base `ffae6fa84c1a54cafb82e74fcd73be677a67041f`.

Fallow 4.1.0 was run from the npm cache. No project dependency, analyzer configuration, baseline, suppression policy, threshold or CI job was added or changed. The repository has no configured Fallow gate. This is an advisory inventory, not adoption of the analyzer's default severity policy.

## Final evidence

Commands used, with JSON stdout and stderr kept separately:

- `fallow --format json --quiet --explain`
- `fallow dead-code --production --format json --quiet --explain`
- `fallow duplication --format json --quiet --explain`
- `fallow health --format json --quiet --explain`

`dupes` is a removed CLI alias; the tool-directed `duplication` command completed successfully. The default full and production commands exit 1 with findings; duplication and health exit 0. No tool error is represented as a pass.

| Inventory | Base | Final |
| --- | ---: | ---: |
| Full findings | 4,422 | 4,430 |
| Default error-severity findings | 730 | 725 |
| Duplicate groups | 440 | 434 |
| Unused exports | 494 | 489 |
| Unused types | 188 | 188 |
| Unused component props | 6 | 5 |
| Unused files | 12 | 12 |
| Circular-dependency candidates | 47 | 47 |

Final full dead-code inventory: 876 findings. Final production dead-code inventory: 1,011 findings; its test exclusion makes it a different lens, not a regression count against the full inventory. Final duplication: 434 groups, 15,281 duplicated lines, 4.63%. Health uses static estimated coverage; its 2,006 CRAP-score candidates are advisory, not measured runtime coverage. Cognitive candidates decreased 668→667; cyclomatic candidates changed 399→400.

The only new full dead-code candidate after matching rule, path and symbol is the OS-provided `pg_dump` binary in unchanged `server/src/backup.ts`. Backend code was not changed to silence it. Existing unused/public-entry and complexity candidates remain advisory debt. Their count is not a reason to remove dynamic entry points, alter backend contracts, or add broad exceptions during a reskin.

High-confidence cleanup completed: removed obsolete ViewPanel renderer props/types, unused timeline fields and the unused ViewProps export; exposed the desktop icon generator through its documented package script. Shared control choices and existing task/API owners remain authoritative. No duplicate state or test-only production helper was introduced for the fixes.

Raw local evidence is under `/private/tmp/tuff-fallow-{base,release,release-production,release-dupes,release-health}.json` with matching stderr files. Base was scanned from a `git archive` snapshot, not a separate working branch. These temporary reports are not shipped artifacts. Review interpretation and runtime checks are in `.reviews/ui-reskin.md` and its scoped ledgers.
