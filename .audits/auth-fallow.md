# Auth analyzer evidence — 2026-12-29

Fallow 4.1.0 from the existing local npm cache, against the final auth implementation tree based on `33986f57`. No dependency install for the analyzer, config, threshold, baseline, suppression or CI policy was changed. The repository has no configured Fallow gate. The CLI's default error gate continues to fail; this is advisory evidence, not an all-clean analyzer claim.

Commands: `fallow --format json --quiet --explain`, `fallow dead-code --format json --quiet --explain`, `fallow dead-code --production --format json --quiet --explain`, `fallow duplication --format json --quiet --explain`, and `fallow health --format json --quiet --explain`.

| Lens | Final result |
| --- | --- |
| Full inventory | 4,443 findings; 725 default error-severity findings; exit 1 |
| Full dead-code | 876 findings; exit 1 |
| Production dead-code | 1,015 findings; exit 1 |
| Duplication | 434 groups; 15,281 duplicated lines; about 4.62%; exit 0 |
| Health | Static estimated coverage; 671 cognitive, 401 cyclomatic and 2,014 CRAP-score advisory candidates; exit 0 |
| Module cycles | 47 existing candidates; no added cycle |

The tracked pre-task reference in `fallow.md` has 4,431 full findings, 725 default errors, 876 dead-code findings and 434 duplication groups. The 12 net full-inventory additions are health advisories from added auth paths and tests; dead-code, default errors and duplication remain unchanged. Health does not consume measured runtime coverage here, so its CRAP scores do not contradict the concrete regression/runtime tests.

The production-only lens excludes tests and reports four new class-member candidates (`DesktopSignIn.link`, `wait`, `receive`, `code`). Their actual consumers are fixed IPC and application event callbacks in `desktop/src/main.js`; the main/preload Electron runtime smoke and actual server/native fixture exercise them. They are not removed or suppressed to satisfy a static reachability limitation. The display-code helper was kept private after review; no test-only production export was retained.

Existing unresolved-import candidates are the deliberate nonexistent worker fixture and a benchmark import; the existing unlisted Postgres E2E dependency and `pg_dump` binary remain outside this auth task. No unrelated cleanup was attempted.

Raw evidence: `/private/tmp/tuff-auth-audit/fallow-{full,dead,production,dupes,health}.json`, matching `.err` files, and `fallow-status.log`. Review interpretation is in `.reviews/authentication.md`; functional evidence is in `auth-flows.md`.

## Independent-review follow-up

The same five Fallow 4.1.0 lenses were refreshed after the invitation/cancellation corrections. Full inventory is **4,445**, default error severity **725**, full dead-code **876**, production dead-code **1,015**, duplication **434 groups**. The two added full findings are advisory health candidates from the expanded lifecycle/provider proof; cycles/default errors/dead-code/duplication are unchanged. Health uses static estimates and now reports 671 cognitive, 402 cyclomatic and 2,015 CRAP-score candidates. Full/dead/production continue to exit 1 under existing default debt; duplication/health exit 0. No configuration, suppression or threshold changed. Exact follow-up artifacts: `/private/tmp/rr-auth-followup/fallow-{full,dead,production,dupes,health}.json` and `fallow-status.log`.
