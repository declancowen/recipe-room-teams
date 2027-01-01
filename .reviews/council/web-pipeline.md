# Review packet for the Recipe Room web deployment

## Decision in front of the council

Can the owner safely start with a publication-only run and then one observed,
approved activation? Judge the implementation separately from acceptance of
the live service. No remote changes, secrets, accounts, keys or production
operations were authorized or performed.

| Scope | Value |
| --- | --- |
| Repository | `declancowen/recipe-room-teams` |
| Branch | `t3/recipe-room-web-deploy-pipeline` |
| Base | `033db5284af029acf7a3bbd96115e119eed16700` |
| Reviewed implementation head | `5dcc98aedb3704a7f47e79e1796b1d9ef0d0b279` |
| Source diff | `git diff 033db528..5dcc98ae -- . ':!.reviews/**'`, 15 files, 1,346 insertions and 194 deletions |
| Review date | 1 January 2027 UTC |
| Follow-up | A records-only commit contains this packet and `.reviews/web-pipeline.md` |

The public app is https://teams.reciperoom.io. The existing VPS runs one app,
one worker and PostgreSQL 17. Caddy runs on the host and serves other sites.
An operator-maintained override keeps the app on loopback, the database
private and the bundled proxy disabled. A separate service encrypts a dump
and recovery material and checks the uploaded ciphertext by round trip.
The off-host decryption identity stays offline. The service uses the
checkout's HEAD in its receipt.

The two earlier manual release receipts at `9d5c9686` explain the primary failure
mode. A restrictive umask left 24 root-only served files including the
manifest and launch screens. HTTP 200 alone missed the bad responses.
The operator rolled back. The corrected release verified 483 served files.
The recorded HTTP interruptions were roughly 11–17 seconds per replacement.
This review used read-only operational evidence. The private runbook and
receipts are deliberately absent from this packet.

## What changed after the product rename

The original implementation is `9c8c7b3d`. Main `033db528` was merged
into the local branch at `8c219556`. The repository name is now used
consistently for job guards, both image workflows, Docker labels, Git
fetch, registry access and provenance checks. Production Compose, the
migration files, all server code and tests and both native lanes have no
diff from the new base. The follow-up used local code and fixtures without contacting production.

A trial install writes `RECIPE_ROOM_TRY_IMAGE` and `RECIPE_ROOM_TRY_PULL`.
The installer passes the same image to the build and no-pull start.
Compose 2.40.3 evaluated a required legacy fallback even when the current
key was present. The trial file now reads the current key first, accepts
old saved names and uses a project-specific tag if both names are absent.
The legacy volume and project identities remain intact.

The workflow now parses real setup HTML with the production checker.
The unclaimed trial must have exactly one mail-off and setup-open block.
CI removes only those two trial markers, then checks the provider and
closed-signup tags and the index digest. The optional OIDC tag is covered
by a fixture. Plain-text handled errors no longer cause unnecessary rollback.
Top-level JSON error or fatal severity, Node uncaught exceptions and Docker
process exits or restarts still stop activation.

## Boundaries and alternatives

* Evolve `.github/workflows/ci.yml` in place. Keep testing in parallel
  source and fresh-database jobs. The README trial supplies the only
  Linux amd64 image build and tests the exact artifact. A second source
  build provides independent expected bytes. Two Compose builds targeting
  the same tag can collide. QEMU and multi-platform packaging belong to the
  existing tag workflow.
* Publish to `ghcr.io/declancowen/recipe-room-teams`. Retain a unique discovery tag and
  deploy the attested digest only. A moving tag or Git-only server build
  cannot identify the tested artifact. Action commits are pinned. Source
  jobs only read contents. Only publication may write packages and issue
  signed attestations. The environment job has no checkout or actions.
* Choose a forced SSH command. GitHub can apply approval, wait for the
  result and display the prior pair. A pull service would avoid inbound
  SSH but needs a protected desired-version record, polling, replay rules
  and reporting. If hosted runners cannot reach port 22 safely, revisit
  the choice before installing a key.
* The root-installed Python and inventory files live outside checkout
  control. A restricted account can only pass a fixed SHA and digest over
  stdin to one service unit. Root controls all arguments, the authority
  to run that unit, the lock, the retained receipt and credentials.
  Changing checked-in code never updates the installed command. Protect
  main, review workflow changes and trust the existing checkout operator.
* Identical SQL bytes, matching ledger and unchanged production Compose
  are required. Both processes start with migrations disabled. A schema
  change requires human review and a separate recovery plan. Automatic
  database restoration could discard writes. Normal app rollback leaves
  user data intact and cannot undo application side effects.
* Start app first and wait for the public health body before replacing
  the worker. This moves worker stop time outside HTTP downtime. Budget
  11–17 seconds until measured, and another interruption on rollback.
  Zero downtime needs a second ready app, spare capacity, proxy cutover,
  connection draining and compatibility checks.
* Retain `release.yml` for version tags and `close-prs.yml` for the documented
  PR policy. The latter has only PR write access and never runs PR code.
  Neither can authorize deployment. Delete `issues-to-tuff.yml` because
  its repository guard only allowed the upstream repository. Leave native
  lanes, runtime app code and production Compose untouched.

## Invariants and evidence

| Required behavior | Enforcement and local checks |
| --- | --- |
| Relevant main pushes only | Web, server, schema, runner, plugin, scripts, Dockerfile, Compose, root manifests and CI paths. Temporary path examples covered 14 inclusions and eight exclusions, including docs and native lanes. GitHub filtering was not executed. |
| Fresh approved target | Compare main via GitHub API before joining the queue and after approval. Production concurrency has cancellation off. A fixed unit and file lock reject overlap. Eleven fake shell cases covered current and stale heads, a failed API call, malformed values and a manual earlier pair. |
| Identity and runtime readability | `scripts/try.sh` builds app once, then starts both without a build. `scripts/install.test.mjs` checks the commands and repeat start. Dockerfile saves the build inventory and full revision. CI checks running IDs, full label and GIT_SHA, runtime node user, no image volumes, independent inventory digest, registry digest and pulled ID. `scripts/web-deploy/inventory.test.cjs` checks the tree and rejects bad SHA, unreadable file, same-length corruption, zero length, omission, symlink and extra file. |
| Restricted provenance and backups | `scripts/web-deploy/deploy.py` accepts exactly 40 lowercase hex, one space and `sha256:` with 64 lowercase hex. Check the encrypted service receipt before the pull and after activation, both artifacts, fresh completion, expected commit, nonzero sizes, digest shape and round trips. Require GitHub provenance from this repository, CI workflow, hosted runner, main ref, exact SHA and main ancestry. |
| No database or proxy replacement | Compare tracked production files, both image migration maps and the live schema ledger. Temporary Compose settings select the digest, disable pull and startup migrations. Only `app` then `worker` get `up --no-build --no-deps`. Compare PostgreSQL container ID and start time. Real Compose config merges with dummy values verified both references, ports, volumes and the inactive proxy. |
| Body checks and fresh process | `scripts/web-deploy/public.py` goes through the public TLS origin. Compare health fields, exact unauthorized JSON, page bytes, closed sign-up metadata, linked CSS and JS, launch screens, manifest, icons and worker script. Verify actual container IDs and start times, application health, structured error or fatal levels and uncaught exceptions, no exits or restarts and a database heartbeat newer than worker startup and within three minutes. |
| Failed activation and recovery | `scripts/web-deploy/test_deploy.py` runs the transaction with real temporary files and fake Git, backup, provenance, Docker, database and HTTPS calls. Checks strict parsing, both predecessor forms, stale receipt, signature, drift, missing SQL, unreadable image, partial app/worker changes, false 200 bodies, stale process, stale beat, database restart, final backup failure, separate rollback faults, competing writer and failed atomic replacement. Only the one GIT_SHA line changes. Recovery fails the run even when verified. |
| Source and operating notes | The current base includes the two corrected server tests. This branch leaves them identical to main. `docs/production-recipe-room.md` links the switch-on guide and private runbook patch. Patch preflight matched a local fixture with the verified original heading. |

An already started transaction finishes. Pending jobs can be superseded.
A newer docs-only push can supersede a waiting web release without starting
another. Publish current main and activate manually in that case. GitHub
path filters have platform limits on very large pushes. Manual `activate`
allows a previously attested main ancestor and still requires compatibility,
backup and image checks. A compromised deploy key could request such an
earlier pair. Revoke it at the server if compromised.

## Observed results on the merged branch

| Check | Result |
| --- | --- |
| Typecheck and build | Passed. Vite emitted existing annotation and chunk-size warnings. |
| Web, plugin, installer and outbound-host tests | 270, 3, 12 and 3 passed respectively. |
| Real local responses | A compiled app on disposable PostgreSQL 16.14 emitted the new setup and sign-in tags. All 14 public-body requests and the startup log check passed twice over loopback HTTP. A separate unclaimed trial with mail off produced the exact setup page CI expects. |
| Runtime file simulation | Local non-root inventory and fault checks passed on 483 web files and 461 migration files. Inventory SHA-256 was `fab2122de5e131d4fb0de4d69d9a8c86e65d99c19547fcd60d08c324d8908a4a`. No local image build. |
| Transaction tests | Nine Python groups passed. These include 18 preflight cases, 26 general activation failures, eight startup failure cases, the harmless handled error, OIDC and seven explicit failed recovery variants. |
| Workflow | Actionlint 1.7.12 passed all workflows. Bash parsed all 25 CI run blocks and the trial script. The real trial page passed the workflow check. Corrupted provider, sign-up and setup markers, open sign-up and changed bytes were all rejected. Eleven fake GitHub cases passed. |
| Compose | Compose 2.40.3 config passed new build and no-pull, new-over-old priority, legacy-only and two project defaults. A Docker shim ran the real setup command with actual Compose interpolation for build and no-pull startup. No Docker daemon or VPS changes. |
| Architecture and Fallow 4.1.0 | Dual-pass review plus challenger across 17 paths including the two records. Both changed audits against `033db528` passed with zero findings. Fallow does not verify YAML or Python behavior. Git whitespace checks passed. |
| Full repository Fallow inventories | Full and production dead-code gates returned 1 with 864 and 1,012 total findings, including 667 and 788 error-level findings. Duplication reported 431 groups in each mode. Health counted 2,106 and 2,042 functions above threshold. No gate change, suppression or new analyzer dependency. |

## Prior evidence and limits

The original pre-rename pipeline work at `9c8c7b3d` passed frozen
installation, generation, 113 shared-schema tests, 520 runner tests and
2,272 server tests in 248 files with one external S3 test skipped.
An initial failure exposed shared signup state, locale, stale branding and
global provider fixture interference. The corrected workflow keeps community
startup in the trial, uses en_US UTF-8 and runs the provider test separately.
An earlier Compose config check used the private override and dummy values
for the legacy and registry references. Those full suites and private
override checks were not repeated on the renamed branch. Only the public
trial configuration changed. CI uses PostgreSQL 17. The development database
cleanup command was never run.

## What still needs a real run

1. With no deployment key, allow only protected main in `production` and
   require an approver. Run `publish` on main. Verify the hosted Linux
   build, PostgreSQL 17, registry package permissions, source equivalence,
   Docker trial, OIDC and the published signed digest. A package policy,
   missing workflow permission or different runner/build output must stop
   the run. Investigate any mismatch before enabling activation.
2. Follow `docs/web-deploy.md` in order. Confirm current checkout, retained
   image, backup service and recovery access. Upgrade the VPS GitHub CLI
   from 2.45, install reviewed files, configure a private read-packages
   credential and verify the exact attestation. Establish restricted key
   access and test denials. Only the host, pinned host line and dedicated
   SSH private key enter the production environment.
3. Approve one exact pair during an observed window. Verify both receipts,
   public responses from another network, heartbeat, uploads, login and
   measured downtime. No actual SSH, systemd, Docker, attestation, production
   backup or rollback was exercised here. No browser E2E or external bucket
   test ran. Rehearse recovery on an isolated installation. Keep the legacy
   predecessor locally until a registry rollback has been demonstrated.
4. For later rollback, activate the previous verified SHA and digest on
   main. If contact is lost or recovery fails, freeze approvals, inspect the
   private unit and receipt and reconcile the checkout, environment and
   both processes. Do not force a database restore.

Open decisions for the owner are whether the existing SSH route is safe for
hosted runners, who should approve the first deployment, when to remove that
approval, how many retained images to budget for and whether measured downtime
justifies a second app port. The proposal makes no automatic retention or
firewall changes.
