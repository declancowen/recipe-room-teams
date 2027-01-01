# Switching on production web releases

This is a proposal for the existing installation. Nothing here installs itself.
The owner controls activation. The public site is https://teams.reciperoom.io.
The backend, browser app, phone web app and worker ship in one Linux amd64
image. Native apps release separately.

## What the owner needs

The owner controls [the GitHub repository](https://github.com/declancowen/recipe-room-teams).
The server operator is the person with administrator access to the VPS.
One person can do both jobs. **The first build needs no new secrets.**
For deployment, the owner adds exactly three secrets to the `production`
environment. The server also needs one read-only GitHub token of its own.

| Name | Who supplies it | Where it goes |
| --- | --- | --- |
| `WEB_HOST` | The operator supplies the existing SSH hostname or IPv4 address, without a port or scheme. | The repository owner adds it on [Settings → Environments](https://github.com/declancowen/recipe-room-teams/settings/environments) → **production** → **Environment secrets**. |
| `WEB_KNOWN_HOSTS` | The operator copies one OpenSSH known_hosts line for that exact host using the server's existing Ed25519 public host key. This lets GitHub recognise the real server. | The repository owner adds it on the same **production** page. |
| `WEB_DEPLOY_KEY` | The owner or operator generates a dedicated SSH key pair on a trusted computer in step 6. The public half goes to the restricted server account. | The repository owner adds the entire private half, including its header and footer, on the same **production** page. |
| Server download token | The owner, or the operator using their own GitHub account with read access to this package, creates an expiring classic token on [Personal access tokens (classic)](https://github.com/settings/tokens). Select only `read:packages`. | The operator stores it privately on the VPS in step 5. Keep it out of Actions. |

GitHub automatically supplies `GITHUB_TOKEN` and the signing identity for
each publication. Leave app passwords, database credentials and backup
keys in their existing locations. Never paste them into GitHub. If an
operator prepares the SSH key for the owner, transfer it privately.

## In order

1. **Owner — protect main and prepare GitHub.** Review and land this branch while
   Actions is off. Protect main from force pushes and unreviewed changes,
   especially workflow, Dockerfile and deploy code. Limit write access to
   trusted maintainers. Keep the Actions default token read-only and fork
   access to write tokens and secrets off. Allow the pinned GitHub and pnpm
   actions on GitHub-hosted Linux runners. The tag-release workflow has
   its own action requirements. Do not create a repository-wide deploy secret.
2. **Owner — set the barrier before the first deployment.** On the repository's
   [Environments page](https://github.com/declancowen/recipe-room-teams/settings/environments),
   choose **New environment** and create `production`. Under **Deployment
   branches and tags**, choose **Selected branches and tags** and add a
   rule for the **branch** `main` only. Leave tags out.
   Enable Required reviewers for the first release. Choose someone able to
   approve it, accounting for the self-review setting. If GitHub requires
   Actions on first, enable it after landing the files, with no keys and no
   new pushes. Keep the key absent until the branch rule is in place.
3. **Owner — prove the build without touching the VPS.** Enable Actions for this fork.
   On [Web CI and production](https://github.com/declancowen/recipe-room-teams/actions/workflows/ci.yml)
   choose **Run workflow**, `main` and
   `publish`, leaving the other fields blank. Require green tests, source
   and runtime inventory agreement, trial startup and signed provenance.
   CI checks the setup page with the same sign-in parser the server uses
   to verify a release. A mismatch stops publication.
   Save the full SHA and digest from the summary. The first publish creates
   `ghcr.io/declancowen/recipe-room-teams`. For an existing package, grant this repository
   write access under Manage Actions access.
4. **Operator — prepare the server privately.** Verify direct
   SSH reachability on port 22 from the hosted runner network. Keep the
   current firewall and host key. If this route is unavailable, stop before
   activation and review a private network or pull-based alternative.
   Verify Docker, Compose v2, Git, Python 3.11+, systemd, the current
   backup service and its last successful receipt, and space for both
   images and backups. Confirm a clean tracked checkout, one full `GIT_SHA`
   in the mode-0600 environment file, the existing VPS override and the
   retained current app/worker image. Avoid concurrent manual changes or the
   daily backup window. Check access to the off-host recovery identity.
   Upgrade the host's old GitHub CLI (2.45 lacks attestations) using the
   official distribution. `gh attestation verify --help` must include every
   flag below. Run these install commands **as root** from a separate,
   reviewed copy of this release, setting `APP` to the existing absolute app
   directory from the private runbook. Never change the live checkout to
   install the tooling.

   ```sh
   test -f "$APP/docker-compose.vps.yml" && test -f "$APP/.env" || exit 1
   install -d -m 0700 /usr/local/lib/recipe-room-web /etc/recipe-room-web /var/lib/recipe-room-web
   install -m 0700 scripts/web-deploy/deploy.py /usr/local/lib/recipe-room-web/
   install -m 0600 scripts/web-deploy/public.py /usr/local/lib/recipe-room-web/
   install -m 0600 scripts/web-deploy/inventory.cjs /etc/recipe-room-web/
   ln -s "$APP" /etc/recipe-room-web/app
   ```

   These three files stay root-owned, outside Git. Review and reinstall
   them separately whenever their contract changes. The app directory's
   existing owner must be trusted to administer Docker and able to fetch
   this public repository over HTTPS.
5. **Give the VPS read access only.** Keep the package private by default.
   The GitHub account holder identified above opens their own **Settings →
   Developer settings → Personal access tokens → Tokens (classic)**. Choose
   **Generate new token → Generate new token (classic)**, set a name and
   expiry, select only `read:packages` and generate the token. Copy it once.
   The operator writes it privately to `/etc/recipe-room-web/github-token` as root, mode
   0600, without putting it in shell history. No app, backup or GitHub
   Actions secret receives this token. In a root subshell use the publishing
   receipt to set `SHA` and `DIGEST`, and set `READER` to the token's account.

   ```sh
   (
     set -eu
     umask 077
     export HOME=/var/lib/recipe-room-web
     unset DOCKER_CONFIG
     docker login ghcr.io --username "$READER" --password-stdin < /etc/recipe-room-web/github-token
     GH_TOKEN=$(cat /etc/recipe-room-web/github-token) gh attestation verify \
       "oci://ghcr.io/declancowen/recipe-room-teams@$DIGEST" --repo declancowen/recipe-room-teams \
       --signer-workflow declancowen/recipe-room-teams/.github/workflows/ci.yml \
       --source-ref refs/heads/main --source-digest "$SHA" --deny-self-hosted-runners
   )
   ```

   Check the attestation before enabling the key. Protect the Docker login
   under the private state directory and rotate both copies before expiry.
   The existing backup service retains its separate credentials.
6. **Create a dedicated SSH identity.** On the operator's trusted workstation
   generate a new Ed25519 key in a private directory with
   `ssh-keygen -t ed25519 -N '' -f rr-web-actions -C rr-web-actions`.
   Use it only for this workflow. On the VPS, root creates the locked-password
   service account with no Docker or administrative group membership.

   ```sh
   useradd --system --no-create-home --home-dir /var/lib/rr-deploy --shell /bin/sh rr-deploy
   install -d -o root -g root -m 0755 /var/lib/rr-deploy /var/lib/rr-deploy/.ssh
   ```

   The login shell lets OpenSSH invoke the fixed command. The account has
   no interactive access. In the root-owned `/var/lib/rr-deploy/.ssh/authorized_keys`
   (0644), place exactly one line, substituting the new **public** key.
   Keep both the directory and file unwritable by this account. Disable all
   other keys, certificates, user environment overrides and password or
   keyboard-interactive authentication for it. Verify effective sshd policy.

   ```text
   restrict,command="printf '%s' \"$SSH_ORIGINAL_COMMAND\" | /usr/bin/sudo -n /usr/bin/systemd-run --unit=recipe-room-web-release --quiet --collect --wait --pipe /usr/local/lib/recipe-room-web/deploy.py" ssh-ed25519 PUBLIC_KEY_DATA rr-web-actions
   ```

   Using `visudo -f /etc/sudoers.d/rr-web` add only this literal command
   (root-owned 0440) and validate with `visudo -c` and `sudo -l -U rr-deploy`.

   ```text
   rr-deploy ALL=(root) NOPASSWD: /usr/bin/systemd-run --unit=recipe-room-web-release --quiet --collect --wait --pipe /usr/local/lib/recipe-room-web/deploy.py
   ```

   No wildcard or caller-supplied sudo argument is needed. The supplied
   command travels as bytes on stdin. The script accepts exactly 40 lower-case
   hex digits, one space, `sha256:` and 64 lower-case hex digits. The unit
   lets the transaction finish if SSH disconnects. Verify that an empty
   command, `id`, extra arguments and a forwarding request all fail. Verify
   that the login has no other sudo grant. Never give it the operator key.
7. **Owner — add the three environment secrets.** Verify the host fingerprint
   with the operator through a trusted admin session. Never learn it on first
   use in CI. Open **Settings → Environments → production**. Confirm that
   only main is allowed. Under **Environment secrets**, choose **Add secret**
   for each of `WEB_HOST`, `WEB_KNOWN_HOSTS` and `WEB_DEPLOY_KEY`. Enter the
   name and value from the table above and save each one. Keep the local
   private key copy securely or destroy it.
8. **First activation.** In a quiet window with the operator present, run
   `activate` on main from the same workflow page. Paste the full commit and
   digest from step 3. Changes to database migrations require a separate
   manual release, even with approval. Review the
   pair before approving. Observe public HTTPS from another network,
   the Actions summary, the unit and the root-only
   `/var/lib/recipe-room-web/releases.log`. Check both backups, commit,
   worker beat, assets, uploads and login. The first predecessor is a
   local image, so keep its ID and the private manual rollback instructions.
   Once satisfied, uncheck Required reviewers to allow automatic deployment
   after qualifying pushes. Leave the branch restriction on. Re-enable
   reviewers anytime to pause activation, or revoke the authorized key.
9. **Update the operator notes.** In the private runbook directory, set
   `PATCH` to the absolute path of the reviewed `docs/README-deployment.patch`.
   Keep a private copy of the original. Run `patch --dry-run -p1 < "$PATCH"`
   and inspect the proposed header before applying `patch -p1 < "$PATCH"`.
   Reconcile any conflicts by hand and keep the historical receipts.

## Release and recovery

The inherited CI workflow tests relevant pushes to main only. Parallel server
and source jobs run the migrations, isolated community tests, type checks,
generated-schema check, permission tests, web, plugin, runner, installer and
deployment tests. The trial builds one image for app and worker and starts both.
A read-only container as `node` reads all web and migration bytes. Its hashes
must match the build stage and the independent runner build before publication.
GitHub attests the tested digest. A unique tag retains the image. Only the
digest crosses SSH. The owner should keep previous versions and monitor
package, VPS and encrypted backup storage.

There are two main-head checks, before joining the deployment queue and after
waiting for approval. A newer push, even to docs, can supersede an unfinished
web build. Use `publish` on current main then `activate` if that happens. An
already active deployment finishes. GitHub can replace a pending job. The
fixed VPS unit and file lock also prevent two writers. A manual `activate`
intentionally permits an earlier attested main ancestor and performs no rebuild.
Never use a PR, tag or a checkout selected by an input for deployment.

The VPS verifies fresh encrypted dump and recovery receipts, including the
backup service's ciphertext round trip. It verifies the digest's source,
workflow, SHA and hosted runner, then compares old and new migrations byte
for byte and with the database ledger. Changed migrations or production
Compose require a human-led release, schema compatibility review and a tested
database recovery plan. There is no override flag. Git HEAD follows the
selected release because the backup service records it. Only `GIT_SHA`
changes in the private environment file. A temporary Compose override pins
both services and disables startup migrations for this known-current schema.
Never run a generic Compose up on this installation. A service restart keeps
the selected image. Re-creation must use the deployment procedure.

The app restarts and must serve the right health body before the worker
restarts. This keeps the worker stop timeout outside the HTTP interruption.
Allow **11–17 seconds** until measured, and another interruption on rollback.
The logged replacement-to-ready duration includes startup and probe time.
Continuous availability would need a second ready app on another port,
proxy cutover and draining, plus compatibility and capacity checks. No proxy,
database or other site is restarted.

Public checks run from the VPS against the public TLS hostname through Caddy.
They verify the unauthorized response, HTML including closed registration,
manifest, versioned launch images and icons, service worker and linked code.
Both image IDs, new start times, a heartbeat after the worker started and
the unchanged database container are checked. A process exit, restart,
uncaught exception or structured log with an error or fatal level fails
the release. A handled delivery failure in plain text can be investigated
separately. A second verified backup completes
the transaction. A failure after replacement restores the prior checkout,
environment line and retained image, then repeats readiness checks. A failed
release stays red after successful recovery. For later manual rollback run
`activate` on main with the **previous** SHA and `sha256:…` in the summary.
Never restore a database automatically. If the unit fails to recover, the
host crashes or the workflow loses contact, stop new approvals, check the
unit and receipt privately and reconcile Git, the environment and both
containers before retrying. Use the private recovery procedure if necessary.

SSH was chosen because the existing operator already uses it and GitHub can
wait for a result and enforce approval. A polling VPS would avoid inbound
access but needs a trusted desired-release record, replay handling, polling
and a reporting path. Revisit if ingress is restricted.

The inherited tag-only `release.yml` remains separate. Its images cannot
pass this workflow's signer and branch checks. `close-prs.yml` retains the
documented policy of closing pull requests without checking out PR code.
It receives no production environment. The upstream-only issue webhook
could never run on this fork and has been removed. Browser E2E and native
releases are separate from these checks.

See GitHub's [environment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[GHCR authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
and [attestation verifier](https://cli.github.com/manual/gh_attestation_verify).
