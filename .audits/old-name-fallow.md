# Old-name branch: Fallow advisory assessment

Base: `9d5c96865490544b1672bc8ee4c281a6809fe219`.
Tested implementation: `bf2df163de9117d42dcb7dba81d3e85de689952f`. Source identity is recorded
per file in `.reviews/council/old-name-diff-coverage.tsv`; the implementation
commit and final evidence commit are reported by this branch.

Fallow 4.1.0 was reused from the existing local cache, with two analyzer threads.
The repository has historical advisory assessments but no adopted Fallow config
or gate. No installation, dependency, config, baseline, suppression or threshold
change was made. This is a review of the rename, not analyzer-policy adoption.

| Lens | Result |
| --- | --- |
| Exact baseline full inventory | 4,434 findings; 717 default error-severity findings; exit 1 |
| Current full inventory | 4,429 findings; 714 default error-severity findings; exit 1 |
| Full dead-code inventory | 867 baseline, 864 current |
| Current production dead code | 1,012 findings; 788 default errors; exit 1 |
| Duplication | 431 groups in both baseline/current; duplication command exit 0 |
| Health | 3,087 findings: 671 cognitive, 405 cyclomatic, 2,011 static-estimated CRAP; command exit 0 |
| Changed-file audit | Exit 1; 8 attributed new dead-code findings, 13 attributed new complexity findings, 2 attributed new duplication groups, 2 worsened complexity records |

Commands, run sequentially with JSON stdout and stderr kept separately:

```sh
fallow --format json --quiet --explain
fallow dead-code --production --format json --quiet --explain
fallow duplication --format json --quiet --explain
fallow health --format json --quiet --explain
fallow audit --changed-since 9d5c9686 --format json --quiet --explain
```

The full default command includes dead code, duplication and health. Production
is a different population; its counts are not compared directly with full-mode
counts. Health uses static estimated coverage, not measured runtime coverage.

The changed audit is **not a passing gate**. Its name-sensitive attribution treats
renamed exports (`recipeRoomServer`, the two runner error constants, import-panel
helpers and translated `IMPORT_RECIPE_ROOM`) and moved import modules as new
identities. `previewOf` still has the same pre-existing duplicate-export peers.
The 13 new complexity records belong to the renamed import panel, worker and
HTTP routes; their bodies retain their original control flow except the small
legacy/new manifest selector. The two duplicate groups are existing HTTP guard
clones whose member paths include the renamed import file; the full duplicate
group count remains 431. No broad guard or import refactor was made to suppress
these existing signals.

The two worsened complexity records describe the same agent-listing mapper:
cyclomatic 25 → 26 and cognitive 25 → 27. The added conditional translates the
legacy persisted webhook shape to the canonical public name. It is owned by the
HTTP adapter and covered by old/new input and serialized-listing tests. Moving
that one conditional into a helper merely to improve the controller's score was
rejected; no new general abstraction is justified.

The new desktop bridge, legacy browser storage and page metadata adapters have
no full-mode dead-code findings. Production consumers own each export; no
production helper was added only to satisfy a test. Existing public-entry,
large-controller and duplication debt remains advisory, owned by its existing
modules; revisit it when those capabilities gain behavior, not during a name
migration. There are no open Critical/High implementation findings from the
branch review, and no claim that the repository's analyzer debt is clean.

Raw local reports are `/tmp/rr-name-fallow-{baseline,full,production,duplication,health,changed}.json`
with matching `.stderr` files. They contain no production credentials and are
not deployment artifacts. The council evidence pack distinguishes executed
checks, inherited debt, attribution changes, untested native delivery and the
coordinator's remaining integration work.
