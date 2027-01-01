# Review of the web production pipeline

## Project context and scope

Public fork `declancowen/tuff`, branch `t3/recipe-room-web-deploy-pipeline`.
Base `9d5c96865490544b1672bc8ee4c281a6809fe219`. Local Codex review using
diff-review, architecture-standards and Fallow on 1 January 2027.

Turn 1 covers CI, inherited workflows, Dockerfile, trial/install regressions
and the deploy command with its tests. Turn 2 adds server test corrections,
operator documentation and the private runbook proposal. The final turn
covers the entire branch. No app source, native lane or remote changes.
The hotspots are trust across the publication boundary, approval and stale
runs, migration safety, backup identity, real file access and partial rollback.

## Review status

Critical operational risk. Three local turns, eight resolved findings and no
open code findings. Hosted and production acceptance is still outstanding.
The implementation head is `9c8c7b3db25e7ed74ee8810424eeb2d2fe13eb3b`.
The subsequent commit only records this review and the council brief.

## Turn 3 — 18:20–18:25 UTC

**Clean local pass, conditional on first-run verification.** Critical risk.
Deployment, privilege boundary, recovery, test isolation and operator setup.
Reviewed the entire 15-file implementation against the base, including the
deletion, then checked the committed tree against staged fingerprint
`f622f85b585a8b74d1f2865e1dda965cec7b511d`. Confidence is high in the
tested local behavior. Remote integration remains unverified.

* **Correctness and safety.** Rechecked WEB-01 through WEB-08. A request
  has one fixed-width pair, one approved environment, one restricted
  account, one unit and one writer. The deploy job has no checkout.
  Verified the hosted signer filter, full revision, old and new file
  inventories, unchanged schema and private override, database container,
  app readiness and worker beat. The same rules hold for manual activation,
  except that an attested earlier main ancestor is explicitly allowed.
  Both processes must now have started after the replacement request.
* **Structure.** The existing CI owns all entry points and GitHub permissions.
  The VPS owns the transaction and reads the same inventory program as CI.
  HTTPS comparisons are the only separate Python module. The forced command
  never imports from the release checkout. No polling service, framework,
  new app dependency or production Compose edits. The trial's single build
  also covers repeat starts through the installer fake.
* **Challenger and sibling checks.** Reviewed direct pushes, dispatch, stale
  jobs on both sides of approval, tag releases, fork PR closure, missing
  credentials, legacy and registry predecessors, failed metadata changes,
  worker replacement after a proxy failure, tampered same-size responses,
  simultaneous writers and a failed recovery. A lost SSH response is an
  unknown outcome. Inspect the private receipt before retrying. A server
  crash and an incompatible schema still require the operator.
* **Validation.** Actionlint 1.7.12, Bash syntax, fake GitHub inputs,
  Compose 2.40.3 config with dummy values, the runbook patch dry run,
  seven transaction test groups and `git diff --check` passed. The tests
  now reject stale app and worker starts and database restart. The 257
  web tests and inventory passed again on Node 22.24.0. Node 22 and 25
  produced identical file inventories. Staged and committed Fallow audits
  reported zero findings in both modes. See the council file for all validation counts,
  repository-wide advisory results and the first activation sequence.
* **Recommendation.** Publish first without a key. Require a reviewed
  production deployment, an external observer and a retained predecessor
  before allowing unattended operation. There was no GitHub run, Docker
  daemon, SSH activation, recovery drill or production change in this review.

## Turn 2 — 18:06–18:20 UTC

**Changes required and made.** Critical risk. Cumulative staged fingerprint
`2d5bf02c8b168e35be34dcb4f00000a478d4d145`. Medium confidence pending a
freshness check for repeated deployments. Reviewed both passes across CI,
the image, the trial, server test expectations, deployment logic and the
operator guide. No external findings or delegated reviews.

* **WEB-01, fixture isolation.** Core migrations remove the inherited
  shared-fixture signup failure. A disposable C-locale run then showed
  non-Latin name failures and a provider test counting another file's
  workspace. Use an en_US UTF-8 service and run the global provider test
  alone. All 248 files ran without the developer database sweep.
* **WEB-02, stale fork expectations.** Reconciled the three runner message
  assertions and obsolete destinations in the outbound-host inventory with
  the actual code. The tests still check order, content and newly seen hosts.
* **WEB-03, image identity.** One explicit trial build, no-build start,
  actual running IDs, independent build hash and registry pull by digest.
  Both real local build trees and the installer fake passed. No daemon here.
* **WEB-04, recovery.** A root-owned fixed systemd unit survives a lost
  SSH channel. Best-effort reporting cannot abort rollback. Separate
  metadata failure from a partially completed replacement. Even with a
  failed public probe, attempt to restore the old worker.
* **WEB-05, inventory.** Null-prototype names and separate type, size
  and read checks resolve the Fallow warning while retaining byte checks.
  Both changed audits passed. No suppression or threshold changes.
* **WEB-06, stale revisions and invalid inputs.** Once a new push wins,
  a late image must not displace it. Check main before queueing and after
  approval. Explicit shell failure guards reject malformed SHA or digest
  strings and failed API calls. Fake responses covered both selection paths.
* **WEB-07, false public success.** Require exactly one closed-registration
  metadata block on sign-in and compare HTML and linked assets with the
  inventory. HTTP success with a substituted body fails the transaction.
* **WEB-08, stale process.** The challenger identified a same-digest
  redeploy that could reuse a recent beat if a process failed to restart.
  Require fresh container start times as well as a newer beat. Recheck in
  Turn 3.
* **Validation.** The initial core C-locale run recorded 2,268 passes,
  four failures and one skipped test. With the fixes, the UTF-8 run
  recorded 2,272 passes and just the external S3 skip. Installer, plugin,
  schema, web and runner suites passed, as did typecheck, generation and
  build. The structural review retained separate server and source jobs
  with no publisher access in either job. Full Fallow inventories remained
  outside the scope of this change.

## Turn 1 — 18:02–18:06 UTC

**Critical risk, partial review.** CI, release identity and recovery. Staged delta `5971ed5d528087f6d5162acbdf81afb8eaf1ff76`
against the base. Confidence was limited by the untried inherited CI and
recovery paths. Read the existing review history, release receipts, private
backup contract, Compose definitions and ownership of migrations, public
routes and heartbeat. Prior branding and source-release checks made image
identity and the fork's actual display strings especially important.

* Correctness and safety found that the old migration entry point applies
  community signup restrictions to the shared test database. Reproduced
  repeated signup refusals on a disposable cluster. The runner assertion
  still pinned the old product text. The trial built two services into one
  tag, the same collision as the operator's earlier build. Require core
  migrations in the shared fixture, isolated instance checks, current
  wording and one explicit app build.
* The challenger pass found that the SSH result could interrupt recovery,
  metadata selection failure could restart an unchanged app and a tag lookup
  could break the link between trial runtime and publication. Require a
  fixed service unit, recovery independent of output, separate selection
  and restart, and use the trial containers' actual image ID.
* Structure review kept the installed command independent of checked-out
  code. Only the public response checks need a separate Python module.
  Source build, runtime and VPS share one byte inventory. Fallow 4.1.0
  full and production changed audits warned on static estimated coverage of
  the subprocess inventory traversal. No changed dead code or duplication.
  Replace the special filename exclusion with a null-prototype inventory
  and make file type and length separate assertions.
* Local build and typecheck passed. The initial runtime simulation read 483
  files and 461 migrations. Actionlint passed. The initial fake transaction
  tests passed after correcting their command indexing and stale receipt
  fixture. First Fallow full/production dead-code counts were 867/1,012
  with default exit 1, duplication 431/431 and health 2,101/2,038 functions
  above threshold. No policy change. Carry all findings to recheck.
