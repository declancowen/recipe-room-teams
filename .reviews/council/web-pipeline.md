# Review packet for the Recipe Room web deployment

## Public image audit

[The first publication](https://github.com/declancowen/recipe-room-teams/actions/runs/53195933807)
pushed a public package at commit `7d9ab9cc`. The private visibility check
stopped that run before attestation and deployment. The owner approved
public distribution after the following independent review of
`sha256:4106feebe3cab68d8e0f062f79be09db9845215c5e8f9b94c8bfa6af296a6b6b`.

- Downloaded the exact image anonymously. Verified all 17 compressed
  digests and uncompressed layer IDs. Reviewed the configuration, build
  history, environment, labels and deleted files, including eight whiteouts.
  The first four layers matched the official Node base.
- Compared 5,077 dependency files to 103 lockfile-pinned packages. A clean
  rebuild matched 460 server and 63 schema files. All 461 migrations matched
  Git. All 483 web files matched the running predecessor.
- No credentials, private hostnames, personal data or deployment files were
  found. The removed npm configuration was empty. Future builds must keep
  deployment data out of the build context and image history.

Require public visibility before and after publishing. Keep digest checks,
signed provenance and the protected production approval. The unsigned
first image is excluded from activation. The packet below records the
original proposal. This audit supersedes its private visibility assumption.

## Decision in front of the council

Can the reviewed branch publish on merge and then activate safely with
the owner's approval and a single job credential? Judge implementation
separately from live acceptance. The engineer reports that Actions and
the main-only production approval rule already exist. This review did
not independently verify those settings or modify any remote resources.

| Scope | Value |
| --- | --- |
| Repository | `declancowen/recipe-room-teams` |
| Branch | `t3/recipe-room-web-deploy-pipeline` |
| Base | `033db5284af029acf7a3bbd96115e119eed16700` |
| Reviewed implementation head | `eacd98944b6059c3f055ecf7e1b106042a2c839a` |
| Source diff | `git diff 033db528..eacd9894 -- . ':!.reviews/**'`, 17 files, 1,690 insertions and 194 deletions |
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

## Approved job credential and installation

The credential follow-up starts at `5b9491d7`. The engineer uses
`scripts/web-deploy/install.sh` to install the reviewed bundle outside the checkout
and creates the three production secrets. The owner only approves. No
personal access token or persistent registry login is required. A static
server token would outlive the job and require rotation and storage.

Only `deploy` can use the SSH key and host configuration. The job requires
the production environment and reads contents, packages and attestations.
The image job must finish on a current main push before production review.
Manual activation of an earlier main pair uses the same review boundary.
Neither source jobs nor publication use the SSH connection. The engineer
must verify the private package grants this repository Actions access.

`request.sh` is both the forced login program and the only sudo command,
which accepts no arguments. SSH sends the pair as its command and the job
credential as stdin. The forced program adds a NUL delimiter and forwards
bounded input to one fixed unit. A full match, EOF and a 15-second deadline
reject missing, extra or malformed input before state access. The token
starts with `ghs_` and is 40 to 2,048 bytes. The unit disables core dumps
and swap and provides a private non-swappable memory mount. The verifier
alone receives GH_TOKEN. It and Docker use mode-0600 login data in a fresh
mode-0700 temporary directory. The directory is removed before checkout
on success, on exceptions and on handled signals. The mount ends with
the unit. Budget ten minutes for the backup, 90 seconds for verification
and five minutes for the pull in a 45-minute approved job. Lost access
before either operation finishes leaves the running pair intact.
Activation and automatic recovery use retained local images only.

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
  control. A restricted account can only pass the fixed request above to
  one service unit. Root controls all arguments, the authority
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
| Restricted provenance and backups | `scripts/web-deploy/deploy.py` accepts exactly 40 lowercase hex, one space and `sha256:` with 64 lowercase hex, a NUL separator and one bounded job-token line. Check the encrypted service receipt before the pull and after activation, both artifacts, fresh completion, expected commit, nonzero sizes, digest shape and round trips. Require GitHub provenance from this repository, CI workflow, hosted runner, main ref, exact SHA and main ancestry. |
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

The rename pass established the source build, loopback, Compose and
application results below. The credential follow-up reran the deployment
tests, inventory fault checks, workflow lint, shell checks and branch
review. It added simulated credential transport and installation checks.
No second application build was needed for the credential-only changes.

| Check | Result |
| --- | --- |
| Typecheck and build | Passed. Vite emitted existing annotation and chunk-size warnings. |
| Web, plugin, installer and outbound-host tests | 270, 3, 12 and 3 passed respectively. |
| Real local responses | A compiled app on disposable PostgreSQL 16.14 emitted the new setup and sign-in tags. All 14 public-body requests and the startup log check passed twice over loopback HTTP. A separate unclaimed trial with mail off produced the exact setup page CI expects. |
| Runtime file simulation | Local non-root inventory and fault checks passed on 483 web files and 461 migration files. Inventory SHA-256 was `fab2122de5e131d4fb0de4d69d9a8c86e65d99c19547fcd60d08c324d8908a4a`. No local image build. |
| Transaction tests | Thirteen Python groups passed. These include ten invalid commands, 19 invalid credential frames, valid length boundaries, a bounded shell handoff, 21 preflight cases including both expired-token paths, 26 general activation failures, eight startup failure cases, the harmless handled error, OIDC and seven explicit failed recovery variants. |
| Credential handling | Synthetic SSH success and failure preserved the exact command and used stdin only. No credential reached SSH argv, inherited SSH variables, output, summary, receipt or surviving files. SIGTERM during mock verification and pull removed the temporary login. Fakes checked the encoded login too. |
| Installation | ShellCheck 0.12.0 and a local visudo syntax check passed. In a redirected filesystem with fake system tools, the installer installed twice, refused unsafe policy, existing unmanaged paths and an active unit, checked denied requests and removed twice. The real root boundary was never invoked. The shell and parser now give distinct failure statuses. |
| Workflow | Actionlint 1.7.12 passed all workflows. Bash parsed all 25 CI run blocks and the trial script. The real trial page passed the workflow check. Corrupted provider, sign-up and setup markers, open sign-up and changed bytes were all rejected. Eleven fake GitHub cases passed. |
| Compose | Compose 2.40.3 config passed new build and no-pull, new-over-old priority, legacy-only and two project defaults. A Docker shim ran the real setup command with actual Compose interpolation for build and no-pull startup. No Docker daemon or VPS changes. |
| Architecture and Fallow 4.1.0 | Dual-pass review plus challenger across 19 paths including the two records. The eight-path follow-up audit and both changed audits against `033db528` passed with zero findings. Fallow does not verify YAML or Python behavior. Git whitespace checks passed. |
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

1. Let the current web release finish. Verify the running pair, backups,
   database compatibility and retained legacy image. Rehearse recovery on
   an isolated installation.
2. Bring the latest main into the pipeline branch, repeat review and
   tests and freeze the reviewed bundle. This follow-up did no new merge.
3. Follow `docs/web-deploy.md` before merging the pipeline. The release
   engineer checks the existing SSH route and host key, upgrades GitHub
   CLI, installs the restricted command and exercises its rejection paths.
   The engineer creates the dedicated key and sets only `WEB_HOST`,
   `WEB_KNOWN_HOSTS` and `WEB_DEPLOY_KEY` under production. Confirm the
   main-only branch policy and required owner review. Check private package
   access and keep GitHub's default token permissions read-only.
4. Merge the reviewed branch into main. Observe the hosted build, PostgreSQL
   17 tests, image equivalence, trial, OIDC signature and private package.
   Review the exact SHA and published digest at the waiting approval.
   A failed build or publication cannot request SSH. The approved job must
   recheck that a push is still current.
5. The owner approves the waiting production job. Verify SSH, the transient
   unit, private package pull, both backup receipts, public bodies from
   another network, heartbeat, uploads, login and actual interruption.
   None of these live boundaries were exercised here. No browser E2E,
   external bucket or production rollback test ran.

For a later rollback, activate the prior verified pair on main. Retain
the legacy local image for the first transition. If contact is lost or
recovery fails, freeze approvals, inspect the private unit and receipt and
reconcile the checkout, environment and processes. Do not restore the
database automatically.

Outstanding operational questions include reachability from hosted runners,
version support for the temporary mount, private registry permission,
retention capacity and whether measured downtime merits a second port.
Keep approvals intact unless a later decision changes that policy.
