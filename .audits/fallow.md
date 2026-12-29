# Fallow advisory assessment — 2026-12-28

## Editor commands and native Mac follow-up — 2026-12-29

Compared with `a0b59f3a1946157817ddac2b4cdf4d05106adde6`; installed Fallow
4.1.0, policy unchanged. Full inventory: 4,430 findings (872 dead-code,
431 duplication, 3,080 health) / 722 default error-severity findings, exit 1.
Production dead-code: 1,012 / 788 default errors, exit 1. These inventories
retain existing debt and are not passing repository-wide gates.

Changed audit: exit 0 / `warn`; zero introduced dead code or duplication,
one introduced static-estimated health candidate (`Editor.onBlur`) and nine
worsened health candidates in the existing editor keyboard/focus owner.
Full inventory increases by that one health candidate from the preceding
4,429; full dead-code, duplication and production counts are unchanged.
No suppression, analyzer config, threshold, baseline or dependency changed.
Owner-local state handling and real browser/native behavior were reviewed;
broader editor decomposition remains deferred. Reports with separate stderr:
`/private/tmp/recipe-room-editor-fallow-{full,production,changed}.json`.
Commands: `fallow --format json --quiet --explain`; `fallow dead-code
--production --format json --quiet --explain`; `fallow audit --changed-since
HEAD --format json --quiet --explain` (HEAD was the base SHA above).
Exact production fingerprint, independent review and verification limits:
`.reviews/editor-slash-commands.md`.

## Recipe Room live UI and agent follow-up — 2026-12-29

Compared with `dbc42c4ff23271dae6db9855fd98b21554f248de`; installed Fallow
4.1.0, unchanged policy. Final full inventory: 4,429 findings / 722 default
errors. Production dead-code lens: 1,012 findings / 788 default errors. Both
exit 1 with advisory debt. Changed audit exits 0 / `warn`: zero introduced
dead code, duplication, complexity candidates, styling candidates, suppression
violations or diff-risk findings; 11 inherited complexity scores worsen in
the existing UI guards/layout owners and API fixture. These were reviewed;
no analyzer baseline, suppression, threshold or configuration changed.
Reports: `/private/tmp/recipe-room-followup-fallow-{full,production,changed}.json`
with separate stderr. Scope, resolved findings and runtime evidence are in
`.reviews/recipe-room-ui-integration-followup.md`.

## Combined Recipe Room integration — 2026-12-29

Exact source tree `18fd35d86c67d4a68b6d5729058d9a0882fe8ec8`, compared with
last pushed `ba6d4e0ae762df1d26593b661333fde587ff5310`; Fallow 4.1.0. The
subsequent changes are documentation and one example-email comment. No analyzer
policy, dependency, suppression, baseline or threshold changed.

- Full JSON inventory: 4,434 findings, including 873 dead-code candidates,
  431 duplication groups and 3,083 health findings. The default severity gate
  reports 723 error-severity findings and exits 1; existing advisory debt is
  not a passing repository-wide gate.
- Production dead-code lens: 1,013 findings, exit 1. This excludes test entry
  points and is deliberately separate from the full inventory.
- Changed-since-base audit: `warn`, exit 0; zero introduced dead-code or
  duplication findings, 28 introduced complexity advisories, 31 worsened
  complexity advisories and eight introduced CSS selector-complexity advisories.
  Existing controller complexity, the bounded auth/native/plugin operations,
  the test fixtures and sidebar state selectors were inspected in the
  independent integration review. No new structural blocker was identified;
  the advisories remain visible and were not suppressed.

Commands: `fallow --format json --quiet --explain`; `fallow dead-code
--production --format json --quiet --explain`; `fallow audit --changed-since
ba6d4e0ae762df1d26593b661333fde587ff5310 --format json --quiet --explain`.
JSON, stderr and exits are separate under
`/private/tmp/recipe-room-final-fallow-{full,production,changed}`. These counts
describe this integrated checkout; worktree-specific historical inventories
below are not directly interchangeable. Functional and rendered evidence is
recorded in `.reviews/recipe-room-integration.md`.


## Pane-alignment follow-up — 2026-12-29

Base `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`, current reviewed layout source/test tree on `main`; Fallow 4.1.0. Full inventory, production dead-code and changed-file audit were rerun with JSON stdout and separate stderr/exit files under `/private/tmp/tuff-layout-fallow-{full,production,changed}`. No dependency, analyzer policy, CI gate, baseline, threshold or suppression was added or changed. This repository still has no configured Fallow gate.

- Full inventory: 4,428 findings, down from 4,431; 725 default error-severity findings, unchanged. Duplication: 433 groups, 15,229 lines, 4.62% (previously 434 groups). Cognitive candidates 667→666 and static-estimated CRAP candidates 2,007→2,006. These are advisory inventories, not measured runtime coverage or a clean repo gate.
- Full dead-code candidates remain 876, with zero new rule/path/symbol identities. Production dead-code remains 1,011, a distinct test-excluding lens; its default error-severity count is 791. Both full and production commands exit 1 because existing findings remain.
- `audit --changed-since 33986f577e3f75d00060a0b56a6baf6ceebe5fe9`: exits 0 with verdict `warn`. Attribution reports zero introduced dead-code, complexity, duplication, styling or diff-risk findings; it retains 9 dead-code, 157 complexity, 19 duplication and 252 styling candidates from changed files. Four worsened health warnings come from the small full/side/centre presentation class choices in TaskDetail and its frame renderer. Those choices belong to the existing presentation owner and have mounted variant coverage; broader controller decomposition remains deferred. No suppression was used.
- The former centered Project width owner and chat centering-compensation effect were removed. No production helper/export was added for tests. Existing large TaskDetail/App/agent controllers, public-entry candidates and CSS inventory remain accepted advisory debt for a separately scoped maintenance pass; revisit if those owners acquire new behavior or analyzer policy is adopted.

Commands: `fallow --format json --quiet --explain`; `fallow dead-code --production --format json --quiet --explain`; `fallow audit --changed-since <base> --format json --quiet --explain`. The default full command includes full dead-code, duplication and health results. Layout behavior and exact source identity are recorded in `.reviews/ui-reskin.md`.

Recipe Room escaped-finding follow-up — 2026-12-29, after `94accb68`: refreshed full inventory 4,422 findings (723 default error severity); production dead-code 1,009 (789 default error severity); duplication 433 groups / 15,265 lines / 4.63%; health 667 cognitive, 401 cyclomatic and 2,001 static-estimated CRAP candidates. Full/production exit 1 with findings, duplication/health exit 0. No analyzer configuration, baseline, suppression or threshold changed. Reports `/tmp/rr-followup-fallow-{full,production,duplication,health}.json`; scope, escaped-finding prevention and installed-CLI evidence in `.reviews/recipe-room-branding-deployment.md` Turn 2. Parent owns combined-tree checks.

Recipe Room branding/source-deployment follow-up — 2026-12-29, isolated branch `t3/apply-recipe-room-identity-and-fork`, base `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`: Fallow 4.1.0 full inventory 4,426 findings (723 default error severity); production dead-code 1,008 (789 default error severity); duplication 433 groups/15,265 lines/4.63%; health 666 cognitive, 400 cyclomatic, 2,007 static-estimated CRAP candidates. Full/production exit 1 with findings, duplication/health exit 0. No analyzer configuration, baseline, suppression or CI threshold changed. This is existing advisory inventory, not a clean repo-wide gate. Reports `/tmp/recipe-room-fallow-{full,production,duplication,health}.json`; detailed scope and verification limits in `.reviews/recipe-room-branding-deployment.md`. Parent owns combined-tree validation after integrating the later layout/auth/email changes.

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
