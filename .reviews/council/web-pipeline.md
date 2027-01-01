# Review packet for the Recipe Room web deployment

## Decision in front of the council

Can the owner safely start with a publication-only run and then one observed,
approved activation? Judge the implementation separately from acceptance of
the live service. No remote changes, secrets, accounts, keys or production
operations were authorized or performed.

| Scope | Value |
| --- | --- |
| Repository | `declancowen/tuff` |
| Branch | `t3/recipe-room-web-deploy-pipeline` |
| Base | `9d5c96865490544b1672bc8ee4c281a6809fe219` |
| Reviewed implementation head | `9c8c7b3db25e7ed74ee8810424eeb2d2fe13eb3b` |
| Source diff | `git diff 9d5c9686..9c8c7b3d`, 15 files, 1,232 insertions and 188 deletions |
| Review date | 1 January 2027 UTC |
| Follow-up | A records-only commit contains this packet and `.reviews/web-pipeline.md` |

The public app is https://teams.reciperoom.io. The existing VPS runs one app,
one worker and PostgreSQL 17. Caddy runs on the host and serves other sites.
An operator-maintained override keeps the app on loopback, the database
private and the bundled proxy disabled. A separate service encrypts a dump
and recovery material and checks the uploaded ciphertext by round trip.
The off-host decryption identity stays offline. The service uses the
checkout's HEAD in its receipt.

The two manual release receipts at the base explain the primary failure
mode. A restrictive umask left 24 root-only served files including the
manifest and launch screens. HTTP 200 alone missed the bad responses.
The operator rolled back. The corrected release verified 483 served files.
The recorded HTTP interruptions were roughly 11–17 seconds per replacement.
This review used read-only operational evidence. The private runbook and
receipts are deliberately absent from this packet.

## Boundaries and alternatives

* Evolve `.github/workflows/ci.yml` in place. Keep testing in parallel
  source and fresh-database jobs. The README trial supplies the only
  Linux amd64 image build and tests the exact artifact. A second source
  build provides independent expected bytes. Two Compose builds targeting
  the same tag can collide. QEMU and multi-platform packaging belong to the
  existing tag workflow.
* Publish to `ghcr.io/declancowen/tuff`. Retain a unique discovery tag and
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
| Body checks and fresh process | `scripts/web-deploy/public.py` goes through the public TLS origin. Compare health fields, exact unauthorized JSON, page bytes, closed sign-up metadata, linked CSS and JS, launch screens, manifest, icons and worker script. Verify actual container IDs and start times, application health, logs, no restarts and a database heartbeat newer than worker startup and within three minutes. |
| Failed activation and recovery | `scripts/web-deploy/test_deploy.py` runs the transaction with real temporary files and fake Git, backup, provenance, Docker, database and HTTPS calls. Checks strict parsing, both predecessor forms, stale receipt, signature, drift, missing SQL, unreadable image, partial app/worker changes, false 200 bodies, stale process, stale beat, database restart, final backup failure, separate rollback faults, competing writer and failed atomic replacement. Only the one GIT_SHA line changes. Recovery fails the run even when verified. |
| Source and operating notes | Two server test files reconcile fork wording and outgoing destinations. `docs/production-recipe-room.md` links the switch-on guide and private runbook patch. Patch preflight matched a local fixture with the verified original heading. |

An already started transaction finishes. Pending jobs can be superseded.
A newer docs-only push can supersede a waiting web release without starting
another. Publish current main and activate manually in that case. GitHub
path filters have platform limits on very large pushes. Manual `activate`
allows a previously attested main ancestor and still requires compatibility,
backup and image checks. A compromised deploy key could request such an
earlier pair. Revoke it at the server if compromised.

## Observed results

| Check | Result |
| --- | --- |
| Frozen offline install, typecheck, generation and build | Passed with pnpm 9.15.4. Generated files unchanged. Vite emitted annotation and chunk-size warnings. |
| Shared schema, browser unit, plugin, installer and runner suites | 113, 257, 3, 10 and 520 passed respectively. Rechecked the browser suite using Node 22.24.0. |
| Server tests using direct Node against disposable PostgreSQL 16.14 | Migrated 461 files. 248 test files, 2,265 core passes, seven provider passes, zero failures and one unconfigured external S3 skip. CI requests PostgreSQL 17 with en_US UTF-8. |
| Build and runtime inventory simulation | Node 25.9.0 and 22.24.0 produced identical maps for 483 web and 461 migration files. Inventory SHA-256 was `e4baf797b86fa4f600eddb42ed8e9a676870f6947bc8daf382b68c3f4900d4d1`. Local non-root process, no image built. |
| Local release tests | Seven Python groups passed including 18 preflight cases, 27 activation failures and seven explicit failed recovery variants. The public checker also ran against responses constructed from the real local web tree. |
| Configuration | Actionlint 1.7.12 passed all workflows. Bash parsed all 24 run blocks and the trial script. Compose 2.40.3 config verified production, VPS overlay, digest, legacy and trial paths. Git whitespace checks passed. |
| Architecture and Fallow 4.1.0 | Dual-pass review plus challenger. Both changed audits against `9d5c9686` passed with zero findings after resolving one estimated inventory health warning. Fallow does not verify YAML or Python behavior. |
| Full repository Fallow inventories | Full and production dead-code scans returned 1 with 867 and 1,012 total findings, of which 670 and 788 met error severity. Duplication reported 431 groups in each mode. Health counted 2,100 and 2,037 functions above threshold. No gate change, suppression or new analyzer dependency. |

The inherited migration command caused repeated closed-signup failures in
the shared database. Running the core migrator then exposed stale branding,
locale-sensitive project names and global provider fixture interference.
The fixes retain community startup in the trial, use UTF-8 casing, run
the provider suite separately and update assertions. Full local server
results above are from the corrected run. The development database cleanup
command was never run.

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
