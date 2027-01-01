# Review of the web production pipeline

## Project context and scope

Public fork `declancowen/recipe-room-teams` on `t3/recipe-room-web-deploy-pipeline`.
The current review base is `a5d6c72b7bf319b82f35c68d1fea9aba317bdfd5`.
Turns 1–3 originally compared against `9d5c96865490544b1672bc8ee4c281a6809fe219`.
The existing CI, release comment, obsolete webhook deletion, image, trial
Compose and installer, deploy scripts, tests and operator notes are the
17 implementation paths. The remaining two records preserve local review
history and council evidence. No difference from the current base in server
source or tests, migrations, production Compose, desktop or iOS.

Critical operational risk. Hotspots are trust in release provenance, branch
selection, compatibility of rendered pages, package names, startup health,
actual file access, backup identity and partial rollback.

## Review status

Nine review turns on 1 January 2027. Fifteen findings resolved, no open
code findings. Reviewed implementation `319f0736a88f66d8d185ff875849a0cc64c874b6`.
The restricted login is installed. Hosted checks and production acceptance
remain separate steps.

## Turn 9 — Independent review of the merged 0.0.1 pipeline

**Clean follow-up.** Critical risk. Reviewed the 19 paths against
`a5d6c72b`, including the installed command, permissions, backup and
recovery sequence, public checks, trial image and approval boundary.
The implementation diff excluding review records has fingerprint
`d81fe971cf72510c2720842b2a2566a8d53822fc` using Git hash-object.

* **WEB-14 resolved.** The existing host CLI lacks attestation support.
  Pin a private verifier inside the managed installation. Verify the
  archive before extraction and call it by absolute path. Checked its
  mode, owner and version and compared the shared CLI byte for byte.
* **WEB-15 resolved.** The publication job relied on manual package
  visibility checks. Check the repository owner's package before push
  and require private visibility after the authenticated pull. Exercised
  private, public, internal, missing, forbidden, offline and error cases
  at both boundaries.
* **Validation.** All 12 installer, 14 deployment, three plugin and one
  inventory tests passed, plus actionlint, ShellCheck and shell syntax.
  Verified the staged bundle and existing host key. Real SSH rejected
  shell access, commands, missing or malformed input, extra arguments
  and forwarding. No release started. The checkout, environment, backup
  receipt, live containers and SSH service were unchanged.
* **Limits.** The hosted push, attestation, runner connectivity and
  actual switch and recovery still need their respective release checks.
  The owner controls approval. No production release in this turn.

## Turn 8 — 19:57–20:01 UTC

**Clean local pass.** Critical risk. Both passes and a challenger across
all 19 paths against `033db528`. The eight-path credential change since
`5b9491d7` has binary diff fingerprint `05b94fd37a417f549f7ecad2716cd320737c8656`.
The complete implementation excluding the two review records has fingerprint
`95faba756fe17b72ee8e9dac10cfe3ee8fbca2a4` using Git hash-object.

* **Correctness and safety.** WEB-13 resolved. The shell returns 64 for
  an unexpected invocation. Only the release parser returns 2 for a
  malformed request. A shell fixture checked the fixed no-argument sudo
  command, exact bytes, overflow and refusal paths. The first token
  boundary test intercepted checkout access one operation too late.
  Intercepting the first path resolution now exercises valid lower,
  upper and intermediate lengths without a server directory.
* **Structure and challenger.** Rechecked the production-only SSH step,
  the three read permissions, token lifetime through backup and private
  pull, login cleanup and rollback with no registry access. A lost SSH
  connection cannot authorize a different request. Fresh, private tmpfs
  and a temporary directory bound the credential lifetime without a
  persistent server login or a polling service. Explicitly retain main
  workflow review and trusted host administration as prerequisites.
* **Validation.** All 13 Python groups, local inventory regression,
  actionlint 1.7.12, ShellCheck 0.12.0, 25 workflow shell blocks, guide
  shell blocks, fake SSH success and failure, and a local visudo parse
  passed. Disposable installer simulation passed install twice, removal
  twice, denied requests, busy unit, unmanaged files and unsuitable
  sshd policy. Git whitespace checks passed. Fallow 4.1.0 reported
  zero findings on the follow-up and on both full-branch changed audits.
  Repository-wide inventories show the same debt detailed in the packet.
* **Limits.** No push, further merge, real installation, credential
  generation, SSH access, GitHub writes or production test in this turn.
  Verify distribution-specific sudo, systemd, sshd, private GHCR access,
  the hosted build and the approval boundary during the engineer rollout.
  High confidence in local behavior. Live acceptance is pending.

## Turn 7 — 19:45–19:57 UTC

**Fix required.** Critical risk. Reviewed `5b9491d7..ac8404be` and the
whole branch against `033db528`. Follow-up fingerprint
`4a61f2cce4c8e8f13424f2a41563700aedc6e6ed`.

* **Correctness and safety.** Traced untrusted SSH command input through
  the login shell, sudo, systemd and the privileged parser. Checked that
  invalid input fails before state access and expired access fails before
  checkout or replacement. Injected SIGTERM in both authenticated operations.
  The login directory disappeared and no plain or encoded token appeared
  in output, release receipts or remaining files.
* **WEB-13, medium, high confidence.** Both shell invocation failure and
  privileged input rejection returned 2. The installer's expected status
  could therefore pass without exercising the privileged parser. Give the
  shell its own failure status and test the actual handoff and length limits.
* **Structure and challenger.** Separate the root-only setup operation
  from deployment. Root owns the forced command, account home, sudo rule
  and installed scripts. The release job only supplies a SHA, digest and
  ephemeral read credential. Keep a single fixed program as the account's
  shell and sudo entry. Reject incompatible host policy without restarting
  SSH. Avoid personal tokens, persistent registry login and owner key tasks.
* **Validation.** Eleven Python groups, syntax, actionlint, ShellCheck,
  credential flow, simulated install and removal and both branch Fallow
  audits passed before WEB-13. No operational changes.

## Turn 6 — 19:37–19:39 UTC

**Clean local pass.** Critical risk. Deployment, renamed configuration,
trust boundaries and recovery. Rechecked all 17 paths against `033db528`,
including the deleted upstream action and the prior records. Staged delta
`957272da6ee54c8f23752e7d2a82e6a370553586`. High confidence in local
results, subject to the hosted and production limits below.

* **Correctness and safety.** WEB-12 is resolved. Compose 2.40.3 succeeded
  with new build and no-pull settings, both naming schemes present, an
  older saved trial and two different projects with neither image key.
  Projects without either key use their own shared tag. The actual installer
  with a Docker shim and real Compose config selected one trial image for
  both processes and switched from build to never-pull. No daemon was used.
* **Structure and challenger.** Retain one Compose expression with the
  canonical name first and a project-scoped fallback. Avoid writing two
  trial names or changing stored legacy project and volume identities.
  Rechecked both old and new approval paths, image identity, migration
  refusal and rollback. The live process checks remain independent of
  whether a log contains a particular phrase. No new service or dependency.
* **Validation.** All nine Python test groups, 12 installer tests, six
  trial-page cases, 11 fake GitHub cases, 25 shell blocks, trial Bash syntax,
  all-workflow actionlint and Git whitespace checks passed. Both changed
  Fallow audits against the merged base passed with zero findings. The
  wider dead-code gates still fail. See the council packet for counts.
* **Remaining proof.** Start with publication only. Check the hosted build,
  registry, attestation, approval, SSH controls and recovery before relying
  on automated deployment. No remote changes or native lane changes.

## Turn 5 — 19:34–19:37 UTC

**Changes required.** Critical risk. Cumulative review after the parser and
owner-guide changes, staged delta `9f1cff026f4c206acd16379331d09675a278f60b`.
Medium confidence until a Compose naming problem could be resolved.

* **Safety pass.** A second disposable database and compiled app passed
  all 14 public-body probes over loopback. The workflow parser accepted
  the real unclaimed trial page and rejected five altered versions.
  The scope and secret names match the linked owner instructions. The
  final startup fault matrix exercised exit and restart of either service,
  structured error and fatal levels, two uncaught exception forms and a
  harmless handled error. Both changed Fallow audits passed.
* **WEB-12, configuration drift.** Real Compose 2.40.3 failed the current
  trial despite the new image key being present. The required fallback
  for the legacy key was evaluated eagerly. The installer fake had only
  checked command arguments and environment. A canonical-only and a
  legacy-only config run exposed this difference. Production Compose has
  no matching nested requirement.
* **Structure pass.** Keep compatibility in the trial file, where both
  saved trial files and programmatic runs are interpreted. Recheck the
  installer through real Compose interpolation as well as the fake.

## Turn 4 — 19:28–19:34 UTC

**External findings confirmed and corrected.** Critical risk. Staged
delta `881ff5c04fc204616a830e74b64be89027e6df42`. Reviewed both passes
across the release branch after merging the requested main commit into
it at `8c219556`. The only conflict was the host inventory test. Main
already had the fork corrections and the current host descriptions,
so its file won unchanged. No changes were made to main.

* **WEB-09, page contract.** Compared the server emitters, trial settings
  and public checker. Updated provider, optional OIDC, closed registration,
  mail and setup metadata. The earlier fixtures agreed with each other
  while the live rename had moved ahead. CI now tests the actual trial HTML
  with the same parser as production before publication. A fresh local
  instance and the OIDC fixture supplied both metadata variants.
* **WEB-10, false rollback.** The worker logs handled delivery failures.
  The old keyword rule also matched informational messages. Narrowed this
  check to top-level structured log severity and Node uncaught exceptions.
  Docker process state and restart count independently catch exits.
* **WEB-11, repository identity.** Reconciled all CI guards, image name,
  OCI source links, Git fetch URL, provenance verification, tag workflow
  description, fixtures and owner instructions. A test uses independent
  expected image and Git references. The owner guide separates three
  production secrets from the server's package token and GitHub's own
  credentials. No redirect is needed in this pipeline.
* **Validation and design.** Typecheck and build, web, installer, plugin,
  host inventory, runtime file simulation, actionlint and both changed
  Fallow audits passed. Reused the public parser, current workflows and
  command boundary. Confidence was limited by the lack of real Compose
  interpolation at this stage. Carry the configuration check to Turn 5.

## Earlier implementation

Turns 1–3 cover the original web pipeline at `9c8c7b3db25e7ed74ee8810424eeb2d2fe13eb3b`
and its records at `991f235a`. Results below predate the merged rename.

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
